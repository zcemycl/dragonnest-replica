import * as THREE from "three";
import { LOBBY } from "@/constants";
import { clamp, fbm2, seeded, smooth } from "./util";
import { GLSL_WIND, wind } from "./wind";
import { cellMeshes } from "./world/chunks";

/** Three grassy rises behind the tree, each higher than the one before: [z, height, width]. */
const RISES = [
  [-13, 1.9, 4],
  [-27, 4.6, 7],
  [-50, 10.5, 13],
] as const;

/** Flat where he stands, then hill behind hill. */
export function meadowHeight(x: number, z: number) {
  let y =
    (fbm2(x * 0.3, z * 0.3) - 0.5) * 0.35 * smooth(8, 12, Math.hypot(x, z));
  RISES.forEach(([at, h, w], i) => {
    const d = (z - at - Math.sin(x * 0.09 + i * 2) * 2.5) / w,
      k = 0.72 + 0.28 * Math.sin(x * (0.13 - i * 0.03) + i * 2.1 + 0.6);
    y += h * k * Math.exp(-d * d);
  });
  return y;
}

/** One tuft: bent, tapering blades, each cut at these heights (0-1) so it curves in the wind. */
function tuft(levels: number[]) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let b = 0; b < 6; b++) {
    const a = b * 2.4,
      r = 0.03 + (b % 4) * 0.075,
      h = 0.62 + ((b * 37) % 10) * 0.045,
      wx = Math.cos(a * 1.7) * 0.021,
      wz = Math.sin(a * 1.7) * 0.021,
      at = pos.length / 3;
    levels.forEach((k, i) => {
      const lean = k * k * 0.16,
        x = Math.sin(a) * (r + lean),
        z = Math.cos(a) * (r + lean),
        w = k === 1 ? 0 : 1 - k * 0.45;
      pos.push(x - wx * w, k * h, z - wz * w, x + wx * w, k * h, z + wz * w);
      uv.push(0, k, 1, k);
      if (i) {
        const o = at + (i - 1) * 2;
        idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const colors = {
  uLow: { value: new THREE.Color(LOBBY.grass.low) },
  uHigh: { value: new THREE.Color(LOBBY.grass.high) },
  uCrest: { value: new THREE.Color(LOBBY.grass.crest) },
};
/** Lambert with the wind's shader code and the grass colours added. */
function grassy(vertex: [string, string][], color: string) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind, colors);
    s.vertexShader = [
      [
        "#include <common>",
        `#include <common>\n${GLSL_WIND}\nvarying vec3 vG; varying vec2 vP;`,
      ] as const,
      ...vertex,
    ].reduce((v, [a, b]) => v.replace(a, b), s.vertexShader);
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${GLSL_WIND}\nuniform vec3 uLow,uHigh,uCrest; varying vec3 vG; varying vec2 vP;`,
      )
      .replace("#include <color_fragment>", color)
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal=normalize(vNormal);",
      );
  };
  m.customProgramCacheKey = () => color;
  return m;
}

function ground() {
  const g = new THREE.PlaneGeometry(170, 100, 130, 110)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, -34),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(i, meadowHeight(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(
    g,
    grassy(
      [
        [
          "#include <project_vertex>",
          "vP=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>",
        ],
      ],
      /* glsl */ `float far=smoothstep(8.,30.,-vP.y), tone=fbm(vP*.35);
      float blade=noise(vP*vec2(9.,3.5))*.5+noise(vP*vec2(23.,8.))*.5;
      diffuseColor.rgb=mix(uLow*(.62+.38*far),uHigh,(.12+.5*far)*(.55+tone*.6+blade*.35));
      float g=gust(vP); diffuseColor.rgb=mix(diffuseColor.rgb*(.8+.25*g),uCrest,g*.36*far);`,
    ),
  );
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/** The meadow's grass is drawn in cells this wide. */
const CELL = 14;

/** n tufts between these depths (z), thick near the camera, thinner and larger toward the hills. */
function blades(n: number, from: number, to: number, levels: number[]) {
  const r = seeded(n),
    geometry = tuft(levels),
    material = grassy(
      [
        [
          "#include <project_vertex>",
          /* glsl */ `
            vec4 root=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.), wp=modelMatrix*instanceMatrix*vec4(transformed,1.);
            float k=uv.y, g=gust(root.xz), h=length(instanceMatrix[1].xyz), id=hash(root.xz);
            float bend=(.1+g*.95+sin(uTime*(3.+id*2.5)+id*40.)*(.05+g*.08))*h*k*k;
            wp.xz+=WIND*bend; wp.y-=bend*bend*.42/max(h,.05);
            vG=vec3(k,g,id*.3+fbm(root.xz*.35)*.4);
            vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`,
        ],
      ],
      /* glsl */ `diffuseColor.rgb=mix(uLow*.62,uHigh,vG.x*(.5+vG.z));
        diffuseColor.rgb=mix(diffuseColor.rgb*(.74+.3*vG.y),uCrest,vG.y*vG.y*vG.x*.6);`,
    ),
    places: THREE.Matrix4[] = [],
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    // the strip widens as the view does
    const z = from - Math.pow(r(), 1.35) * (from - to),
      edge = LOBBY.grass.front,
      x = (r() - 0.5) * 2 * (3.4 + (edge - z) * 0.95),
      near = clamp(Math.hypot(x, z) / 1.5),
      far = clamp((edge - z) / 40),
      h =
        (0.3 + r() * 0.26) *
        (0.34 + near * 0.66) *
        (1 + far * 1.7) *
        (0.7 + fbm2(x * 0.4 + 3, z * 0.4) * 0.8),
      w = (0.85 + r() * 0.5) * (1 + far * 2.6);
    // nothing grows on the camp's cobbles, where it would cross the characters
    if (Math.hypot(x, (z - 2) * 0.7) < 3.2) continue;
    places.push(
      new THREE.Matrix4().compose(
        v.set(x, meadowHeight(x, z) - 0.02, z),
        q.setFromAxisAngle(up, r() * 6.28),
        s.set(w, h, w),
      ),
    );
  }
  const cells = cellMeshes(geometry, material, places, CELL).map((c) => c.im);
  // a gust lays the tufts over, past where they stand
  for (const im of cells) im.boundingSphere!.radius += 1.5;
  return new THREE.Group().add(...cells);
}

/** The ground and the grass on it. */
export const meadow = () =>
  new THREE.Group().add(
    ground(),
    blades(LOBBY.grass.near, LOBBY.grass.front, -8, [0, 0.4, 0.75, 1]),
    blades(LOBBY.grass.far, -5, -36, [0, 0.6, 1]),
  );
