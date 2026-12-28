import * as THREE from "three";
import { LOBBY } from "@/constants";
import { TAU, canvasTexture, seeded } from "./util";
import { GLSL_WIND, wind } from "./wind";

/** The crown, from the foot of the tree: rounds of leaves [x, y, z, radius]. It slopes off to the right, where the sun is. */
export const CROWN: readonly (readonly [number, number, number, number])[] = [
  [-0.15, 3.95, 0, 1.15],
  [-1.45, 3.6, -0.1, 1.1],
  [-2.45, 2.95, 0.2, 0.92],
  [1.1, 3.35, -0.1, 0.98],
  [2.2, 2.7, 0.15, 0.78],
  [0.35, 3, 1.15, 0.95],
  [-1, 2.85, 1.2, 0.92],
  [1.45, 2.55, 1.15, 0.72],
  [-2, 2.45, 1, 0.72],
  [0.1, 3.2, -1.3, 1.05],
  [2.85, 2.3, 0.5, 0.5],
  [-0.35, 2.6, 0.8, 0.72],
  [0.95, 2.8, 1.85, 0.8], // over his head
  [-0.1, 2.85, 1.8, 0.7],
  [-3, 2.45, 0.5, 0.52],
];
/** Leaf cards on the whole crown. */
const LEAVES = 2666;

/** A sprig of leaves, white on clear: the shader colours it. */
const sprig = () =>
  canvasTexture(
    128,
    (g, s) => {
      const r = seeded(5);
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4,
          d = i ? s * (0.1 + 0.24 * Math.sqrt(i / 15)) : 0,
          v = 195 + r() * 60;
        g.save();
        g.translate(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d);
        g.rotate(a + (r() - 0.5) * 1.4);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.beginPath();
        g.moveTo(-s * 0.1, 0);
        g.quadraticCurveTo(0, -s * 0.075, s * 0.13, 0);
        g.quadraticCurveTo(0, s * 0.075, -s * 0.1, 0);
        g.fill();
        g.restore();
      }
    },
    false,
  );

/** Each card turns to the viewer (or, for the shadow, to the sun) and rocks in the wind. */
const CARD = /* glsl */ `
vec4 at=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float id=hash(at.xy+at.z), g=gust(at.xz);
at.xz+=WIND*(g*.1+sin(uTime*1.3+at.x)*.03); at.y+=sin(uTime*2.1+id*9.)*.015;
float turn=id*6.28+sin(uTime*(2.+id*2.)+id*20.)*(.08+g*.16), size=length(instanceMatrix[0].xyz);
vec2 c=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*position.xy*size;
vec4 mvPosition=viewMatrix*at; mvPosition.xy+=c; gl_Position=projectionMatrix*mvPosition;`;

export function leaves() {
  const n = LEAVES,
    map = sprig(),
    tones = Object.fromEntries(
      LOBBY.leaves.map((c, i) => [`u${i}`, { value: new THREE.Color(c) }]),
    ),
    mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...wind,
        ...tones,
        uMap: { value: map },
        uSun: { value: new THREE.Vector3(...LOBBY.sun.at).normalize() },
        uGlow: { value: new THREE.Vector3(...LOBBY.sky.sunDir).normalize() },
      },
      vertexShader: `${GLSL_WIND}\nattribute vec3 aN; uniform vec3 uSun; varying vec2 vUv; varying vec3 vL,vW; void main(){ ${CARD}
        vUv=uv; vW=at.xyz; vL=vec3(dot(aN,uSun*vec3(1.,1.,.35))*.5+.5,id,g); }`,
      fragmentShader: /* glsl */ `uniform sampler2D uMap; uniform vec3 u0,u1,u2,u3,uGlow; varying vec2 vUv; varying vec3 vL,vW;
        void main(){
          vec4 t=texture2D(uMap,vUv); if(t.a<.5) discard;
          float l=vL.x+(vL.y-.5)*.22+(t.r-.88)*.9+vL.z*.06;
          vec3 c=mix(u0,u1,smoothstep(.22,.5,l)); c=mix(c,u2,smoothstep(.52,.78,l)); c=mix(c,u3,smoothstep(.84,1.05,l)*.7);
          float back=pow(max(0.,dot(normalize(vW-cameraPosition),uGlow)),40.); c+=u3*back*.35; // sun through the leaves
          gl_FragColor=vec4(c*1.12,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
    im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, n),
    normals = new Float32Array(n * 3),
    r = seeded(3),
    d = new THREE.Vector3(),
    m = new THREE.Matrix4();
  CROWN.forEach(([x, y, z, rad], b) => {
    const start = Math.floor((b * n) / CROWN.length),
      end = Math.floor(((b + 1) * n) / CROWN.length);
    for (let i = start; i < end; i++) {
      const up = 1 - 2 * r(),
        a = r() * TAU,
        flat = Math.sqrt(1 - up * up);
      d.set(Math.cos(a) * flat, up, Math.sin(a) * flat);
      const out = rad * (0.62 + 0.42 * Math.sqrt(r())),
        size = 0.4 + r() * 0.26;
      im.setMatrixAt(
        i,
        m
          .makeScale(size, size, size)
          .setPosition(x + d.x * out, y + d.y * out * 0.78, z + d.z * out),
      );
      d.multiplyScalar(1.1 * (out / rad))
        .add(new THREE.Vector3(x * 0.08, (y - 3.3) * 0.3, z * 0.08))
        .toArray(normals, i * 3);
    }
  });
  im.geometry.setAttribute(
    "aN",
    new THREE.InstancedBufferAttribute(normals, 3),
  );
  im.frustumCulled = false;
  im.castShadow = true;
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
  });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${GLSL_WIND}`)
      .replace(
        "#include <project_vertex>",
        CARD.replace("*size;", "*size*.55;"),
      );
  };
  im.customDepthMaterial = depth;
  return im;
}
