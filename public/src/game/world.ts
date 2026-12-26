import * as THREE from "three";
import type { ArenaDef } from "./types";
import { join, part } from "./models";
import { Particles, Shape } from "./particles";
import {
  GLSL_NOISE,
  TAU,
  canvasTexture,
  clamp,
  fbm2,
  noise2,
  rand,
  seeded,
  smooth,
} from "./util";

/** Fighters stay inside this radius; scenery starts outside it. */
export const ARENA_RADIUS = 25;

export const skyMaterial = (
  a: Pick<ArenaDef, "sky" | "sun" | "sunDir" | "floor">,
) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uA: { value: new THREE.Color(a.sky[0]) },
      uB: { value: new THREE.Color(a.sky[1]) },
      uC: { value: new THREE.Color(a.sky[2]) },
      uSun: { value: new THREE.Color(a.sun) },
      uDir: { value: new THREE.Vector3(...a.sunDir).normalize() },
      uTime: { value: 0 },
      uDim: { value: 1 },
      uStars: { value: a.floor === "tiles" || a.floor === "lava" ? 1 : 0 },
    },
    vertexShader:
      "varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }",
    fragmentShader: /* glsl */ `varying vec3 vD; uniform vec3 uA,uB,uC,uSun,uDir; uniform float uTime,uDim,uStars; ${GLSL_NOISE}
    void main(){
      vec3 d=normalize(vD); float h=d.y;
      vec3 c=mix(uC,uB,smoothstep(-.02,.22,h)); c=mix(c,uA,smoothstep(.15,.75,h));
      vec2 p=d.xz/(abs(h)+.18); float n=fbm(p*1.1+uTime*.012)+.35*fbm(p*3.+uTime*.02);
      float cl=smoothstep(.62,.95,n)*smoothstep(.02,.25,h);
      c=mix(c,mix(uB,vec3(1.),.45)*(uStars>.5?.75:1.05),cl*.75);
      float s=max(0.,dot(d,uDir)); c+=uSun*(pow(s,260.)*2.2+pow(s,14.)*.2);
      vec2 g=d.xz/(h+.4)*70.; float st=step(.988,hash(floor(g)))*smoothstep(.5,.1,length(fract(g)-.5));
      c+=st*uStars*(1.-cl)*smoothstep(.1,.4,h);
      gl_FragColor=vec4(c*uDim,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });

/** Grey noise used to break up flat ground colour. */
const groundDetail = () => {
  const t = canvasTexture(512, (g, s) => {
    const im = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        // Blend with wrapped copies so the tile has no seam.
        const u = x / s,
          v = y / s,
          f = (a: number, b: number) => fbm2(a * 14, b * 14);
        const n =
          (f(u, v) * (1 - u) + f(u - 1, v) * u) * (1 - v) +
          (f(u, v - 1) * (1 - u) + f(u - 1, v - 1) * u) * v;
        const c = clamp(0.5 + (n - 0.5) * 1.5 + rand(-0.06, 0.06)) * 95 + 165,
          i = (y * s + x) * 4;
        im.data[i] = im.data[i + 1] = im.data[i + 2] = c;
        im.data[i + 3] = 255;
      }
    g.putImageData(im, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(22, 22);
  return t;
};

/** Checkered flagstones with a carved medallion in the middle. */
const tileTexture = () =>
  canvasTexture(1024, (g, s) => {
    const n = 12,
      c = s / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = rand(-9, 9),
          dark = (x + y) % 2;
        g.fillStyle = dark
          ? `rgb(${50 + v},${46 + v},${86 + v})`
          : `rgb(${150 + v},${146 + v},${186 + v})`;
        g.fillRect(x * c, y * c, c, c);
        g.strokeStyle = "rgba(14,10,34,.7)";
        g.lineWidth = 4;
        g.strokeRect(x * c, y * c, c, c);
        g.strokeStyle = "rgba(255,255,255,.13)";
        g.lineWidth = 2;
        g.strokeRect(x * c + 5, y * c + 5, c - 10, c - 10);
        if (Math.random() < 0.35) {
          g.strokeStyle = "rgba(10,6,28,.5)";
          g.beginPath();
          let a = x * c + rand(c),
            b = y * c;
          g.moveTo(a, b);
          while (b < y * c + c) {
            a += rand(-14, 14);
            b += 14;
            g.lineTo(a, b);
          }
          g.stroke();
        }
      }
    g.translate(s / 2, s / 2);
    g.fillStyle = "#3a3468";
    g.beginPath();
    g.arc(0, 0, c * 2, 0, TAU);
    g.fill();
    g.strokeStyle = "#a79ce0";
    for (const [r, w] of [
      [2, 7],
      [1.75, 3],
      [1, 5],
    ]) {
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, c * r, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, c);
      g.lineTo(c * 0.2, c * 1.4);
      g.lineTo(0, c * 1.75);
      g.lineTo(-c * 0.2, c * 1.4);
      g.closePath();
      g.stroke();
    }
  });

/** Glowing veins for the lava floor; black everywhere else. */
const veinTexture = () =>
  canvasTexture(1024, (g, s) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, s, s);
    g.lineCap = "round";
    const vein = (x: number, y: number, a: number, w: number) => {
      for (let i = 0; i < 26 && w > 0.8; i++) {
        a += rand(-0.6, 0.6);
        const nx = x + Math.cos(a) * 22,
          ny = y + Math.sin(a) * 22;
        for (const [k, col] of [
          [4, "rgba(120,14,0,.35)"],
          [2, "rgba(230,60,6,.7)"],
          [0.8, "rgba(255,190,80,1)"],
        ] as const) {
          g.strokeStyle = col;
          g.lineWidth = w * k;
          for (const ox of [-s, 0, s])
            for (const oy of [-s, 0, s]) {
              g.beginPath();
              g.moveTo(x + ox, y + oy);
              g.lineTo(nx + ox, ny + oy);
              g.stroke();
            }
        }
        x = nx;
        y = ny;
        w *= 0.95;
        if (Math.random() < 0.16)
          vein(x, y, a + (Math.random() < 0.5 ? 1 : -1), w * 0.7);
      }
    };
    for (let i = 0; i < 20; i++) vein(rand(s), rand(s), rand(TAU), rand(2, 5));
  });

function rockGeometry(
  seed: number,
  detail: number,
  light: number,
  dark: number,
  moss?: number,
) {
  const g = new THREE.IcosahedronGeometry(1, detail),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  const a = new THREE.Color(dark),
    b = new THREE.Color(light),
    m = new THREE.Color(moss ?? light),
    t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k =
      0.72 + fbm2(x * 1.6 + seed + z * 0.7, y * 1.6 - z * 1.3 + seed) * 0.62;
    p.setXYZ(i, x * k, y * k, z * k);
    t.copy(a).lerp(
      b,
      clamp(y * 0.4 + 0.5 + (noise2(x * 5 + seed, z * 5 + y * 4) - 0.5) * 0.7),
    );
    if (moss !== undefined)
      t.lerp(m, smooth(0.45, 0.8, y + noise2(x * 4, z * 4) * 0.3 - 0.1) * 0.8);
    t.toArray(c, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

function treeGeometry(
  kind: ArenaDef["tree"],
  seed: number,
): THREE.BufferGeometry {
  const r = seeded(seed),
    P: THREE.BufferGeometry[] = [],
    R = (a: number, b: number) => a + (b - a) * r();
  const bark =
    kind === "dead" ? 0x3a3040 : kind === "pine" ? 0x4a3c38 : 0x5c4632;
  const limb = (
    x: number,
    y: number,
    z: number,
    ax: number,
    az: number,
    len: number,
    w: number,
    depth: number,
  ) => {
    const dir = new THREE.Vector3(0, 1, 0).applyEuler(
      new THREE.Euler(ax, 0, az),
    );
    P.push(
      part(new THREE.CylinderGeometry(w * 0.6, w, len, 6), bark, {
        p: [
          x + dir.x * len * 0.5,
          y + dir.y * len * 0.5,
          z + dir.z * len * 0.5,
        ],
        r: [ax, 0, az],
      }),
    );
    const e = [
      x + dir.x * len * 0.95,
      y + dir.y * len * 0.95,
      z + dir.z * len * 0.95,
    ] as const;
    if (depth > 0)
      for (let i = 0; i < 3; i++)
        limb(
          e[0],
          e[1],
          e[2],
          ax + R(-0.9, 0.9),
          az + R(-0.9, 0.9),
          len * 0.68,
          w * 0.58,
          depth - 1,
        );
    return e;
  };
  if (kind === "dead")
    limb(0, 0, 0, R(-0.15, 0.15), R(-0.15, 0.15), 2.3, 0.3, 3);
  else if (kind === "pine") {
    P.push(
      part(new THREE.CylinderGeometry(0.14, 0.26, 2, 7), bark, {
        p: [0, 1, 0],
      }),
    );
    for (let i = 0; i < 5; i++) {
      const s = 1.75 - i * 0.31;
      P.push(
        part(new THREE.ConeGeometry(s, 1.7, 9), 0x2f5348, {
          p: [0, 1.9 + i * 1.02, 0],
          r: [0, i, 0],
        }),
        part(new THREE.ConeGeometry(s * 0.86, 1.1, 9), 0xe4eef4, {
          p: [0, 2.27 + i * 1.02, 0],
          r: [0, i, 0],
        }),
      );
    }
  } else {
    const tones =
      kind === "oak"
        ? [0x4c7a26, 0x64942e, 0x86b43c]
        : [0xc8641c, 0xe8902a, 0xf6b83c];
    const e = limb(0, 0, 0, R(-0.12, 0.12), R(-0.12, 0.12), 2.5, 0.34, 0);
    for (let i = 0; i < 4; i++)
      limb(e[0], e[1] - 0.3, e[2], R(-1, 1), R(-1, 1), 1.4, 0.15, 0);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        d = i < 2 ? 0 : R(0.8, 1.9),
        y = 3.1 + R(0, 1.8) - d * 0.25,
        s = R(0.75, 1.3);
      const b = new THREE.IcosahedronGeometry(1, 2),
        bp = b.attributes.position;
      for (let j = 0; j < bp.count; j++) {
        const k =
          0.78 +
          noise2(bp.getX(j) * 3 + i * 7, bp.getY(j) * 3 + bp.getZ(j) * 2) *
            0.45;
        bp.setXYZ(j, bp.getX(j) * k, bp.getY(j) * k, bp.getZ(j) * k);
      }
      P.push(
        part(
          b,
          tones[clamp(Math.floor((y - 2.6) / 0.8 + R(-0.4, 0.4)), 0, 2)],
          { p: [Math.sin(a) * d, y, Math.cos(a) * d], s: [s, s * 0.8, s] },
        ),
      );
    }
  }
  return join(P);
}

function grassGeometry() {
  const pos: number[] = [],
    uv: number[] = [],
    nor: number[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      d = 0.04 + (i % 4) * 0.1,
      x = Math.sin(a) * d,
      z = Math.cos(a) * d,
      w = 0.032,
      px = Math.cos(a * 2.3) * w,
      pz = Math.sin(a * 2.3) * w,
      h = 0.7 + ((i * 37) % 10) * 0.05;
    const lx = Math.sin(a) * 0.12,
      lz = Math.cos(a) * 0.12;
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, x + lx, h, z + lz);
    uv.push(0, 0, 1, 0, 0.5, 1);
    for (let j = 0; j < 3; j++) nor.push(0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

const propParts = {
  cage: () =>
    join([
      part(new THREE.CylinderGeometry(1, 1, 0.12, 14), 0x4a3a2a, {
        p: [0, 0.06, 0],
      }),
      ...Array.from({ length: 12 }, (_, i) =>
        part(new THREE.CylinderGeometry(0.035, 0.045, 1.7, 5), 0x3a2e24, {
          p: [
            Math.sin((i / 12) * TAU) * 0.95,
            0.9,
            Math.cos((i / 12) * TAU) * 0.95,
          ],
        }),
      ),
      part(new THREE.TorusGeometry(0.97, 0.05, 5, 18), 0x5a4630, {
        p: [0, 1.7, 0],
        r: [Math.PI / 2, 0, 0],
      }),
      ...Array.from({ length: 6 }, (_, i) =>
        part(new THREE.TorusGeometry(0.97, 0.04, 5, 10, Math.PI), 0x4a3a2a, {
          p: [0, 1.7, 0],
          r: [0, (i / 6) * Math.PI, 0],
          s: [1, 0.7, 1],
        }),
      ),
    ]),
  tent: () =>
    join([
      part(new THREE.ConeGeometry(1.9, 2.4, 6, 1, true), 0x8a6c48, {
        p: [0, 1.2, 0],
      }),
      ...Array.from({ length: 6 }, (_, i) =>
        part(new THREE.CylinderGeometry(0.04, 0.05, 3.1, 5), 0x4a3626, {
          p: [
            Math.sin((i / 6) * TAU) * 0.85,
            1.4,
            Math.cos((i / 6) * TAU) * 0.85,
          ],
          r: [
            -Math.cos((i / 6) * TAU) * 0.66,
            0,
            Math.sin((i / 6) * TAU) * 0.66,
          ],
        }),
      ),
      part(new THREE.BoxGeometry(0.9, 1.1, 0.1), 0x2a1c16, {
        p: [0, 0.5, 1.4],
        r: [-0.65, 0, 0],
      }),
    ]),
  crates: () =>
    join([
      part(new THREE.BoxGeometry(0.9, 0.9, 0.9), 0x7a5a38, {
        p: [0, 0.45, 0],
        r: [0, 0.2, 0],
      }),
      part(new THREE.BoxGeometry(0.96, 0.12, 0.96), 0x4e3824, {
        p: [0, 0.45, 0],
        r: [0, 0.2, 0],
      }),
      part(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 12), 0x6a4a30, {
        p: [0.95, 0.48, 0.3],
      }),
      part(new THREE.TorusGeometry(0.37, 0.03, 5, 14), 0x8a8a90, {
        p: [0.95, 0.7, 0.3],
        r: [Math.PI / 2, 0, 0],
      }),
      part(new THREE.CapsuleGeometry(0.28, 0.5, 4, 8), 0xb8a480, {
        p: [0.2, 0.28, 0.95],
        r: [0, 0, Math.PI / 2],
      }),
    ]),
  banner: () =>
    join([
      part(new THREE.CylinderGeometry(0.05, 0.07, 4, 6), 0x4a3626, {
        p: [0, 2, 0],
      }),
      part(new THREE.BoxGeometry(1, 0.07, 0.07), 0x4a3626, { p: [0, 3.7, 0] }),
      part(new THREE.BoxGeometry(0.85, 1.6, 0.03), 0xffffff, {
        p: [0, 2.85, 0.03],
      }),
      part(new THREE.SphereGeometry(0.18, 10, 8), 0xe6dcc0, {
        p: [0, 4.05, 0],
      }),
      part(new THREE.ConeGeometry(0.2, 0.4, 4), 0xffffff, {
        p: [0, 1.9, 0.03],
        r: [Math.PI, 0, 0],
        s: [2, 1, 0.1],
      }),
    ]),
  fire: () =>
    join([
      ...Array.from({ length: 9 }, (_, i) =>
        part(new THREE.DodecahedronGeometry(0.2), 0x6a6660, {
          p: [
            Math.sin((i / 9) * TAU) * 0.75,
            0.1,
            Math.cos((i / 9) * TAU) * 0.75,
          ],
        }),
      ),
      ...[0, 1, 2, 3].map((i) =>
        part(new THREE.CylinderGeometry(0.07, 0.09, 1, 6), 0x3a2418, {
          p: [0, 0.22, 0],
          r: [1.2, i * 0.8, 0],
        }),
      ),
    ]),
  column: () =>
    join([
      part(new THREE.BoxGeometry(1.7, 0.4, 1.7), 0x8880b0, { p: [0, 0.2, 0] }),
      part(new THREE.CylinderGeometry(0.55, 0.62, 5, 12), 0x9c94c4, {
        p: [0, 2.9, 0],
      }),
      part(new THREE.TorusGeometry(0.6, 0.1, 6, 16), 0x7870a4, {
        p: [0, 0.5, 0],
        r: [Math.PI / 2, 0, 0],
      }),
      part(new THREE.BoxGeometry(1.5, 0.4, 1.5), 0x8880b0, { p: [0, 5.5, 0] }),
    ]),
  crystal: () =>
    join(
      [0, 1, 2, 3, 4].map((i) =>
        part(
          new THREE.ConeGeometry(0.34 - i * 0.03, 2.8 - i * 0.4, 5),
          i % 2 ? 0xffffff : 0xd8d8ff,
          {
            p: [
              Math.sin(i * 1.9) * 0.42 * Math.min(1, i),
              1 - i * 0.12,
              Math.cos(i * 1.9) * 0.42 * Math.min(1, i),
            ],
            r: [Math.cos(i * 1.9) * 0.3, 0, -Math.sin(i * 1.9) * 0.3],
          },
        ),
      ),
    ),
};

export class World {
  readonly scene = new THREE.Scene();
  readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly motes: Particles;
  private readonly leaves: Particles;
  private readonly wind = {
    uTime: { value: 0 },
    uHero: { value: new THREE.Vector3() },
  };
  private readonly fogBase: THREE.Color;
  private readonly fires: THREE.Vector3[] = [];
  private readonly lava?: THREE.MeshStandardMaterial;
  private readonly tmp = new THREE.Color();
  private dim = 0;

  constructor(readonly def: ArenaDef) {
    const rng = seeded(
        [...def.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7),
      ),
      R = (a: number, b: number) => a + (b - a) * rng();
    this.fogBase = new THREE.Color(def.fog[0]);
    this.scene.fog = new THREE.Fog(def.fog[0], def.fog[1], def.fog[2]);
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 20),
      skyMaterial(def),
    );
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    this.hemi = new THREE.HemisphereLight(...def.hemi);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(def.sun, def.sunPower);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.035;
    Object.assign(this.sun.shadow.camera, {
      left: -20,
      right: 20,
      top: 20,
      bottom: -20,
      near: 1,
      far: 90,
    });
    this.scene.add(this.sun, this.sun.target);

    // Ground: flat where you fight, rising into banks behind.
    const g = new THREE.PlaneGeometry(190, 190, 130, 130).rotateX(-Math.PI / 2),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3);
    const [a, b, c] = def.ground.map((h) => new THREE.Color(h)),
      t = this.tmp;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        r = Math.hypot(x, z);
      p.setY(i, this.height(x, z));
      t.copy(a).lerp(b, clamp((fbm2(x * 0.13 + 40, z * 0.13 + 40) - 0.28) * 2));
      const worn =
        def.floor === "path"
          ? smooth(
              3.4,
              1.2,
              Math.abs(x + Math.sin(z * 0.17) * 3.4) + noise2(x, z) * 1.6,
            ) +
            smooth(0.6, 0.75, fbm2(x * 0.2, z * 0.2 + 9)) * 0.7
          : smooth(0.55, 0.72, fbm2(x * 0.18 + 3, z * 0.18));
      t.lerp(c, clamp(worn) * 0.75 * smooth(40, 24, r));
      t.toArray(col, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const gm = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: groundDetail(),
      roughness: def.floor === "ice" ? 0.6 : 0.95,
    });
    if (def.floor === "lava") {
      gm.emissive.set(0xffffff);
      gm.emissiveMap = veinTexture();
      gm.emissiveMap.wrapS = gm.emissiveMap.wrapT = THREE.RepeatWrapping;
      gm.emissiveMap.repeat.set(8, 8);
      gm.emissiveIntensity = 1.6;
      this.lava = gm;
    }
    const ground = new THREE.Mesh(g, gm);
    ground.receiveShadow = true;
    this.scene.add(ground);
    if (def.floor === "tiles") {
      const tm = new THREE.MeshStandardMaterial({
        map: tileTexture(),
        roughness: 0.55,
      });
      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(22, 22.4, 0.1, 64),
        [gm, tm, gm],
      );
      floor.position.y = -0.03;
      floor.receiveShadow = true;
      this.scene.add(floor);
    }

    const lit = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      flatShading: true,
    });
    const m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      v = new THREE.Vector3(),
      s = new THREE.Vector3();
    const scatter = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      n: number,
      place: (
        i: number,
      ) => [number, number, number, number, number, number] | null,
      shadow = true,
    ) => {
      const im = new THREE.InstancedMesh(geo, mat, n);
      let k = 0;
      for (let i = 0; i < n; i++) {
        const o = place(i);
        if (!o) continue;
        const [x, z, yaw, sx, sy, sink] = o;
        m4.compose(
          v.set(x, this.height(x, z) - sink, z),
          q.setFromEuler(e.set(0, yaw, 0)),
          s.set(sx, sy, sx),
        );
        im.setMatrixAt(k++, m4);
      }
      im.count = k;
      im.castShadow = shadow;
      im.receiveShadow = true;
      im.frustumCulled = false;
      this.scene.add(im);
      return im;
    };

    // Cliff walls: two rings of big displaced boulders.
    const moss =
      def.floor === "path"
        ? def.ground[1]
        : def.floor === "ice"
          ? 0xeef4fa
          : undefined;
    for (let k = 0; k < 3; k++) {
      scatter(
        rockGeometry(k * 11 + 3, 5, def.rock[0], def.rock[1], moss),
        lit,
        12,
        (i) => {
          const an = ((i * 3 + k) / 36) * TAU + R(-0.05, 0.05),
            d = R(42, 50),
            w = R(6.5, 9.5);
          return [
            Math.sin(an) * d,
            Math.cos(an) * d,
            R(0, TAU),
            w,
            w * R(1, 2),
            3,
          ];
        },
        false,
      );
      scatter(
        rockGeometry(k * 7 + 50, 3, def.rock[0], def.rock[1], moss),
        lit,
        16,
        () => {
          const an = R(0, TAU),
            d = R(27, 36),
            w = R(0.5, 2.1);
          return [
            Math.sin(an) * d,
            Math.cos(an) * d,
            R(0, TAU),
            w,
            w * R(0.6, 1.1),
            w * 0.25,
          ];
        },
      );
      scatter(
        treeGeometry(def.tree, k * 5 + 2),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
        12,
        () => {
          const an = R(0, TAU),
            d = R(28.5, 40),
            w = R(0.9, 1.55);
          return [
            Math.sin(an) * d,
            Math.cos(an) * d,
            R(0, TAU),
            w,
            w * R(0.9, 1.15),
            0.1,
          ];
        },
      );
    }
    const prop = (
      kind: keyof typeof propParts,
      an: number,
      d: number,
      k = 1,
      mat: THREE.Material = lit,
    ) => {
      const o = new THREE.Mesh(propParts[kind](), mat);
      o.position.set(Math.sin(an) * d, 0, Math.cos(an) * d);
      o.position.y = this.height(o.position.x, o.position.z);
      o.rotation.y = an + Math.PI + R(-0.4, 0.4);
      o.scale.setScalar(k);
      o.castShadow = o.receiveShadow = true;
      this.scene.add(o);
      return o;
    };
    if (def.floor === "tiles")
      for (let i = 0; i < 12; i++) {
        const c = prop("column", (i / 12) * TAU + 0.13, 25.5, 1);
        if (i % 4 === 1) {
          c.scale.y = 0.45;
        }
        if (i % 4 === 3) c.scale.y = 0.75;
      }
    else {
      for (const [k, an] of [
        ["tent", 2.7],
        ["tent", 3.6],
        ["cage", 3.15],
        ["cage", 0.9],
        ["crates", 2.2],
        ["crates", 4.1],
        ["crates", 5.4],
      ] as const)
        prop(k, an, 27 + R(0, 1.6), R(1.15, 1.5));
      for (const an of [0.4, 1.9, 2.95, 3.35, 4.7])
        prop("fire", an, 25.8, 1.1).getWorldPosition(
          this.fires[this.fires.push(new THREE.Vector3()) - 1],
        );
    }
    for (let i = 0; i < 6; i++)
      prop(
        "banner",
        (i / 6) * TAU + 0.5,
        26.6,
        1.15,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          color: new THREE.Color(def.foe.cloth).lerp(
            new THREE.Color(0xffffff),
            0.25,
          ),
          roughness: 0.9,
        }),
      );
    if (def.floor === "lava" || def.floor === "ice" || def.floor === "tiles") {
      const tone =
        def.floor === "lava"
          ? 0xff5a1a
          : def.floor === "ice"
            ? 0x5cc0ff
            : 0xa05cff;
      const cm = new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: tone,
        emissive: tone,
        emissiveIntensity: 0.75,
        roughness: 0.25,
        flatShading: true,
      });
      for (let i = 0; i < 11; i++)
        prop(
          "crystal",
          (i / 11) * TAU + R(-0.2, 0.2),
          R(27, 33),
          R(0.7, 1.7),
          cm,
        );
    }
    if (def.grass) this.addGrass(def, R);

    this.motes = new Particles(260, true);
    this.leaves = new Particles(260, false);
    this.scene.add(this.motes.mesh, this.leaves.mesh);
  }

  height(x: number, z: number) {
    const r = Math.hypot(x, z);
    return smooth(27, 52, r) * (5 + fbm2(x * 0.07 + 9, z * 0.07 + 9) * 12);
  }

  private addGrass(def: ArenaDef, R: (a: number, b: number) => number) {
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.wind, {
        uLow: { value: new THREE.Color(def.grass![0]) },
        uHigh: { value: new THREE.Color(def.grass![1]) },
      });
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uTime; uniform vec3 uHero; varying float vH; varying float vTone;",
        )
        .replace(
          "#include <project_vertex>",
          /* glsl */ `
          vH=uv.y; vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.); vTone=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5);
          float bend=sin(uTime*1.9+wp.x*.35+wp.z*.28)*.13+sin(uTime*4.1+wp.x*1.3)*.04; wp.x+=bend*vH; wp.z+=bend*.6*vH;
          vec2 away=wp.xz-uHero.xz; float near=max(0.,1.-length(away)/1.2); wp.xz+=normalize(away+1e-4)*near*.45*vH; wp.y-=near*.25*vH;
          vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 uLow,uHigh; varying float vH; varying float vTone;",
        )
        .replace(
          "#include <color_fragment>",
          "diffuseColor.rgb=mix(uLow,uHigh,vH*(.65+vTone*.5));",
        )
        .replace(
          "#include <normal_fragment_begin>",
          "#include <normal_fragment_begin>\nnormal=normalize(vNormal);",
        );
    };
    const im = new THREE.InstancedMesh(grassGeometry(), mat, def.grassCount),
      m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      v = new THREE.Vector3(),
      s = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < def.grassCount; i++) {
      const an = R(0, TAU),
        d = Math.sqrt(R(0, 1)) * 41,
        x = Math.sin(an) * d,
        z = Math.cos(an) * d;
      if (def.floor === "tiles" && d < 22.6) continue;
      if (
        def.floor === "path" &&
        Math.abs(x + Math.sin(z * 0.17) * 3.4) + noise2(x, z) * 1.6 < 2.5 &&
        d < 30
      )
        continue;
      if (fbm2(x * 0.2 + 5, z * 0.2) < 0.36) continue;
      const h = def.grassHeight * R(0.6, 1.5);
      im.setMatrixAt(
        k++,
        m.compose(
          v.set(x, this.height(x, z), z),
          q.setFromAxisAngle(up, R(0, TAU)),
          s.set(R(0.9, 1.5), h, R(0.9, 1.5)),
        ),
      );
    }
    im.count = k;
    im.receiveShadow = true;
    im.frustumCulled = false;
    this.scene.add(im);
  }

  /** 0 is normal daylight, 1 is the darkness that falls when an awakening is cast. */
  setDim(v: number) {
    this.dim = v;
  }

  update(dt: number, focus: THREE.Vector3, camera: THREE.Vector3) {
    this.wind.uTime.value += dt;
    this.wind.uHero.value.copy(focus);
    const k = 1 - this.dim * 0.8,
      d = this.def;
    this.sun.intensity = d.sunPower * k;
    this.hemi.intensity = d.hemi[2] * (1 - this.dim * 0.6);
    (this.scene.fog as THREE.Fog).color.copy(this.fogBase).multiplyScalar(k);
    const u = this.sky.material.uniforms;
    u.uTime.value += dt;
    u.uDim.value = k;
    this.sky.position.copy(camera);
    this.sun.target.position.copy(focus);
    this.sun.position
      .set(...d.sunDir)
      .normalize()
      .multiplyScalar(42)
      .add(focus);
    if (this.lava)
      this.lava.emissiveIntensity =
        1.5 + Math.sin(this.wind.uTime.value * 1.4) * 0.4;
    this.ambient(dt, focus);
    this.motes.update(dt);
    this.leaves.update(dt);
  }

  private ambient(dt: number, f: THREE.Vector3) {
    const c = this.tmp,
      x = f.x + rand(-15, 15),
      z = f.z + rand(-15, 15);
    const often = (rate: number) => Math.random() < rate * dt;
    switch (this.def.ambient) {
      case "pollen":
        if (often(16))
          this.motes.emit({
            x,
            y: rand(0.3, 4),
            z,
            vx: 0.5,
            vy: rand(-0.1, 0.3),
            vz: 0.3,
            life: 5,
            size: 0.07,
            sizeEnd: 0.05,
            color: c.set(0xfff2a0),
            gain: 1.6,
          });
        break;
      case "leaves":
        if (often(22))
          this.leaves.emit({
            x,
            y: rand(3, 9),
            z,
            vx: rand(0.6, 1.8),
            vy: rand(-1.4, -0.7),
            vz: rand(-0.6, 0.6),
            life: 6,
            size: 0.2,
            sizeEnd: 0.18,
            color: c.set(
              [0xe8781c, 0xf4b030, 0xc84018][(Math.random() * 3) | 0],
            ),
            spin: rand(-4, 4),
            shape: Shape.Leaf,
          });
        break;
      case "fireflies":
        if (often(14))
          this.motes.emit({
            x,
            y: rand(0.3, 3),
            z,
            vx: rand(-0.4, 0.4),
            vy: rand(-0.1, 0.4),
            vz: rand(-0.4, 0.4),
            life: 4,
            size: 0.13,
            sizeEnd: 0.06,
            color: c.set(Math.random() < 0.5 ? 0xb07aff : 0x6ad8ff),
            gain: 3,
          });
        break;
      case "embers":
        if (often(45))
          this.motes.emit({
            x,
            y: 0.1,
            z,
            vx: rand(-0.4, 0.9),
            vy: rand(0.8, 2.4),
            vz: rand(-0.4, 0.4),
            life: 3.5,
            size: 0.09,
            sizeEnd: 0.02,
            color: c.set(0xff6a1e),
            gain: 4,
          });
        break;
      case "snow":
        if (often(75))
          this.leaves.emit({
            x,
            y: rand(5, 9),
            z,
            vx: rand(0.3, 1.4),
            vy: rand(-2, -1.2),
            vz: rand(-0.4, 0.4),
            life: 4.5,
            size: 0.1,
            sizeEnd: 0.09,
            color: c.set(0xffffff),
            shape: Shape.Glow,
            alpha: 0.95,
          });
        break;
    }
    for (const p of this.fires)
      if (often(26))
        this.motes.emit({
          x: p.x + rand(-0.3, 0.3),
          y: 0.3,
          z: p.z + rand(-0.3, 0.3),
          vy: rand(1.4, 2.6),
          life: rand(0.4, 0.9),
          size: rand(0.5, 0.9),
          sizeEnd: 0.1,
          color: c.set(Math.random() < 0.4 ? 0xffc040 : 0xff5a14),
          gain: 1.2,
          shape: Shape.Smoke,
          alpha: 0.8,
        });
  }

  dispose() {
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.userData.shared) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as THREE.Material[]) {
        for (const v of Object.values(m))
          if (v instanceof THREE.Texture) v.dispose();
        m.dispose();
      }
    });
    this.sun.shadow.map?.dispose();
  }
}
