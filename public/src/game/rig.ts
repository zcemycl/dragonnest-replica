import * as THREE from "three";
import type { Tempo } from "@/types";
import type { RigSpec } from "./models";
import { SkinDriver } from "./skin";
import { clamp, damp, lerp, smooth } from "./util";

type V = [number, number, number];
/** Joint angles; `lift` raises the left and right foot. */
interface Pose {
  y: number;
  hips: V;
  torso: V;
  head: V;
  aL: V;
  aR: V;
  lL: V;
  lR: V;
  w: V;
  o: V;
  lift: V;
}
const JOINTS = [
  "hips",
  "torso",
  "head",
  "aL",
  "aR",
  "lL",
  "lR",
  "w",
  "o",
  "lift",
] as const;

const base = (): Pose => ({
  y: 0,
  hips: [0, 0, 0],
  torso: [0, 0, 0],
  head: [0, 0, 0],
  aL: [0.1, 0, 0.28],
  aR: [-0.15, 0, -0.28],
  lL: [0, 0, 0],
  lR: [0, 0, 0],
  w: [0.2, 0, 0],
  o: [0.2, 0, 0],
  lift: [0, 0, 0],
});
/** Wind up until `a`, then whip through to the end by `b`. */
const whip = (k: number, a: number, b: number, from: number, to: number) =>
  k < a
    ? lerp(0, from, smooth(0, a, k))
    : lerp(from, to, 1 - (1 - smooth(a, b, k)) ** 2);
const lunge = (p: Pose, k = 1) => {
  p.lL = [-0.75 * k, 0, 0];
  p.lR = [0.7 * k, 0, 0];
  p.y = -0.08 * k;
};

/** How a character is stepping, in its own terms: x to its left, z ahead. `turn` is rad/s on the spot, `look` is where the head points. */
export interface Steps {
  x: number;
  z: number;
  turn: number;
  look: number;
}
const AHEAD: Steps = { x: 0, z: 1, turn: 0, look: 0 };

/**
 * One cycle per direction. c swings -1..1 with the stride and n is how fast it goes, 0..1.
 * Sideways, the hips turn toward the step while the chest stays on target; `rev` is the same step taken backwards.
 */
const GAITS: Record<
  "ahead" | "back" | "left" | "right",
  (p: Pose, c: number, n: number, rev: boolean) => void
> = {
  // Full run: leaning in, arms pumping, weapon trailing.
  ahead: (p, c, n) => {
    p.lL[0] = -c * 1.05 * n;
    p.lR[0] = c * 1.05 * n;
    p.aL = [c * 1.1 * n, 0, 0.35];
    p.aR = [-0.35 - c * 0.5 * n, 0, -0.45];
    p.hips = [0.24 * n, c * 0.12, 0];
    p.w = [-0.55, 0, 0];
    p.head = [-0.15 * n, -c * 0.1, 0];
  },
  // Backpedal: weight back, short quick steps, weapon up between hero and enemy.
  back: (p, c, n) => {
    p.lL = [-c * 0.62 * n - 0.1, 0, 0.1];
    p.lR = [c * 0.62 * n - 0.1, 0, -0.1];
    p.aL = [-0.75 - c * 0.15, 0, 0.75];
    p.aR = [-1.15 + c * 0.12, 0.25, -0.2];
    p.hips = [-0.2 * n, c * 0.08, 0];
    p.torso = [0.16 * n, 0.12, 0];
    p.w = [0.45, 0, 0];
    p.o = [0.5, 0, 0];
    p.head = [0.06, -0.12, 0];
  },
  // Left: the free arm reaches out ahead of the step, the weapon drags behind.
  left: (p, c, n, rev) => {
    const a = rev ? -1.05 : 1.05;
    p.lL = [-c * 0.85 * n, 0, 0.12];
    p.lR = [c * 0.85 * n, 0, -0.12];
    p.aL = [-0.35 - c * 0.2, 0, 1.15];
    p.aR = [0.25 + c * 0.3, 0, -0.3];
    p.hips = [rev ? -0.2 * n : 0.2 * n, a, 0];
    p.torso = [0.06, 0.18 - a, 0];
    p.w = [-0.35, 0, 0.2];
    p.head = [0, -0.12, -0.06];
  },
  // Right: the weapon leads across the body, the free arm trails for balance.
  right: (p, c, n, rev) => {
    const a = rev ? 1.05 : -1.05;
    p.lL = [-c * 0.85 * n, 0, 0.12];
    p.lR = [c * 0.85 * n, 0, -0.12];
    p.aR = [-0.95 + c * 0.15, -0.35, -0.75];
    p.aL = [0.45 - c * 0.35, 0, 0.45];
    p.hips = [rev ? -0.2 * n : 0.2 * n, a, 0];
    p.torso = [0.06, -0.3 - a, 0];
    p.w = [0.75, 0, -0.2];
    p.head = [0, 0.24, 0.06];
  },
};
/** Mixes the cycles for the direction of travel, so diagonals fall halfway between two of them. */
function stride(p: Pose, c: number, n: number, { x, z }: Steps) {
  const total = Math.abs(x) + Math.abs(z) || 1,
    rev = z < -0.1;
  for (const key of JOINTS) p[key] = [0, 0, 0];
  for (const [g, w] of [
    ["ahead", z],
    ["back", -z],
    ["left", x],
    ["right", -x],
  ] as const) {
    if (w <= 0.01) continue;
    const q = base();
    GAITS[g](q, c, n, rev);
    for (const key of JOINTS)
      for (let i = 0; i < 3; i++) p[key][i] += (q[key][i] * w) / total;
  }
}

export type Action =
  | "swingA"
  | "swingB"
  | "over"
  | "spin"
  | "dash"
  | "leap"
  | "raise"
  | "channel"
  | "burst"
  | "bashA"
  | "bashB"
  | "bashC"
  | "finish"
  | "blow"
  | "skill"
  | "shootA"
  | "shootB"
  | "roll"
  | "dodge"
  | "salto"
  | "hurt"
  | "air"
  | "down"
  | "rise"
  | "cheer"
  | "windup"
  | "smash"
  | "throw"
  | "roar"
  | "charge";

/** u runs 1 (wound up, weapon high behind) to 0 (struck through, weapon ahead and low); `lean` alternates the hips between hits. */
function bash(p: Pose, k: number, lean: number) {
  const u = (whip(k, 0.3, 0.55, 1, -1) + 1) / 2;
  p.aR = [lerp(-1.05, -2.75, u), 0.12, -0.15];
  p.w = [lerp(1.45, 0.15, u), 0, 0];
  p.torso = [lerp(0.3, -0.2, u), lerp(0.35, -0.2, u), 0];
  p.hips = [0, lerp(0.15, -0.1, u) * lean, 0];
  p.aL = [-0.7, lerp(0.75, 0.15, u), 0.45];
  p.o = [0.45, lerp(0.5, 0, u), 0];
  p.head = [lerp(0.1, -0.12, u), lerp(-0.3, 0.15, u), 0];
  lunge(p);
}

/** Poses by name; k runs 0..1 over the action. Arms: -x swings forward and up, y sweeps sideways. */
const ACTIONS: Record<Action, (p: Pose, k: number) => void> = {
  swingA: (p, k) => {
    const s = whip(k, 0.22, 0.5, -1, 1);
    p.torso = [0.15, s * 0.95, 0];
    p.hips = [0, s * 0.35, 0];
    p.aR = [-1.5, s * 1.1, 0];
    p.w = [1.25, 0, 0];
    p.aL = [0.4, 0, 0.9];
    p.head = [0, -s * 0.6, 0];
    lunge(p);
  },
  // One-handed weapon brought from high behind down to the front; the shield arm swings out to the left to make room.
  bashA: (p, k) => bash(p, k, 1),
  finish: (p, k) => ACTIONS.over(p, k),
  dodge: (p, k) => {
    lunge(p, Math.sin(k * Math.PI));
  },
  salto: (p, k) => ACTIONS.dodge(p, k),
  bashB: (p, k) => bash(p, k, -1),
  // Shield push: draw it in, then drive it forward with a step.
  blow: (p, k) => ACTIONS.bashC(p, k),
  skill: (p, k) => ACTIONS.raise(p, k),
  bashC: (p, k) => {
    const s = whip(k, 0.3, 0.5, -0.4, 1);
    p.aL = [-1.45 * Math.max(0, s), 0, 0.3];
    p.o = [1.5, 0, 0];
    p.torso = [0.2 * s, 0.35 * s, 0];
    p.aR = [0.3, 0, -0.3];
    lunge(p);
  },
  swingB: (p, k) => {
    const s = whip(k, 0.22, 0.5, 1, -1.05);
    p.torso = [0.15, s * 0.95, 0];
    p.hips = [0, s * 0.35, 0];
    p.aR = [-1.45, s * 1.2, 0];
    p.w = [1.25, 0, 0];
    p.aL = [-0.9, 0.3 * s, 0.5];
    p.head = [0, -s * 0.6, 0];
    lunge(p);
  },
  over: (p, k) => {
    const s = whip(k, 0.35, 0.55, 1, -1);
    p.torso = [-s * 0.5, 0, 0];
    p.aR = [-1.7 - s * 1.25, 0.2, 0];
    p.aL = [-1.7 - s * 1.2, -0.3, 0];
    p.w = [0.9 - s * 0.5, 0, 0];
    lunge(p);
  },
  spin: (p, k) => {
    p.hips = [0, k * Math.PI * 2 * 3, 0];
    p.aR = [-1.5, -0.9, 0];
    p.aL = [-1.4, 0.9, 0];
    p.w = [1.5, 0, 0];
    p.o = [1.5, 0, 0];
    p.torso = [0.2, 0, 0];
    p.lL = [-0.35, 0, 0.35];
    p.lR = [0.35, 0, -0.35];
    p.y = -0.06;
  },
  dash: (p) => {
    p.hips = [0.75, 0, 0];
    p.head = [-0.6, 0, 0];
    p.aR = [-1.2, 0.1, 0];
    p.w = [1.5, 0, 0];
    p.aL = [1.2, 0, 0.5];
    p.lL = [0.9, 0, 0];
    p.lR = [0.3, 0, 0];
    p.y = -0.06;
  },
  leap: (p, k) => {
    const s = smooth(0.45, 0.72, k);
    p.hips = [lerp(-0.35, 0.5, s), 0, 0];
    p.aR = [lerp(-3, -0.8, s), 0.2, 0];
    p.aL = [lerp(-3, -0.8, s), -0.2, 0];
    p.w = [lerp(0.1, 1.3, s), 0, 0];
    p.lL = [lerp(-1.1, -0.8, s), 0, 0];
    p.lR = [lerp(0.5, 0.6, s), 0, 0];
    p.y = k > 0.72 ? -0.14 : 0;
  },
  raise: (p, k) => {
    const s = smooth(0, 0.25, k);
    p.aR = [-2.9 * s, 0, -0.2];
    p.w = [0.1, 0, 0];
    p.aL = [-0.5, 0, 0.9];
    p.torso = [-0.18 * s, 0, 0];
    p.head = [-0.3 * s, 0, 0];
    p.lL = [-0.2, 0, 0.12];
    p.lR = [0.25, 0, -0.12];
  },
  channel: (p) => {
    p.aR = [-1.55, 0.15, 0];
    p.aL = [-1.5, -0.3, 0];
    p.w = [1.5, 0, 0];
    p.torso = [0.1, -0.1, 0];
    lunge(p, 0.8);
    p.y = -0.07 + Math.sin(performance.now() * 0.05) * 0.008;
  },
  burst: (p, k) => {
    const s = smooth(0.15, 0.35, k);
    p.aR = [lerp(-1.2, -0.6, s), 0, lerp(0.5, -1.5, s)];
    p.aL = [lerp(-1.2, -0.6, s), 0, lerp(-0.5, 1.5, s)];
    p.torso = [lerp(0.6, -0.35, s), 0, 0];
    p.head = [lerp(0.4, -0.4, s), 0, 0];
    p.y = lerp(-0.16, 0.08, s);
    p.lL = [-0.3, 0, 0.2];
    p.lR = [0.3, 0, -0.2];
  },
  shootA: (p, k) => {
    const s = Math.exp(-k * 7);
    p.aR = [-1.55 + s * 0.35, 0.1, 0];
    p.aL = [-1.5, -0.35, 0];
    p.w = [1.5 - s * 0.4, 0, 0];
    p.torso = [-s * 0.2, 0.35, 0];
    p.head = [0, -0.3, 0];
    lunge(p, 0.7);
  },
  shootB: (p, k) => {
    const s = whip(k, 0.3, 0.5, 1, -0.6);
    p.aR = [-1.6 - s * 0.9, 0.2, 0];
    p.aL = [-1.2, -0.4, 0];
    p.w = [1.3, 0, 0];
    p.torso = [-s * 0.3, -0.3, 0];
    lunge(p);
  },
  roll: (p, k) => {
    p.y = -0.12 + 0.33 * (1 - Math.cos(k * Math.PI * 2));
    p.aL = [-1.3, 0, 0];
    p.aR = [-1.3, 0, 0];
    p.lL = [-1.5, 0, 0];
    p.lR = [-1.5, 0, 0];
    p.head = [0.5, 0, 0];
  },
  hurt: (p, k) => {
    const s = Math.exp(-k * 3);
    p.torso = [-0.6 * s, 0.4 * s, 0];
    p.head = [-0.5 * s, 0, 0];
    p.aL = [-0.6 * s, 0, 1];
    p.aR = [-0.6 * s, 0, -1];
    p.lL = [-0.5 * s, 0, 0];
    p.lR = [0.3 * s, 0, 0];
  },
  air: (p, k) => {
    p.hips = [-1.2 - k * 2.2, 0, Math.sin(k * 6) * 0.4];
    p.aL = [-2.4, 0, 0.9];
    p.aR = [-2.2, 0, -0.9];
    p.lL = [-0.6 + Math.sin(k * 14) * 0.4, 0, 0.2];
    p.lR = [-0.3 - Math.sin(k * 14) * 0.4, 0, -0.2];
    p.torso = [-0.4, 0, 0];
  },
  down: (p) => {
    p.hips = [-1.5, 0, 0];
    p.y = -0.24;
    p.aL = [-0.4, 0, 1.4];
    p.aR = [-0.4, 0, -1.4];
    p.lL = [-0.2, 0, 0.3];
    p.lR = [0, 0, -0.3];
  },
  rise: (p, k) => {
    const s = 1 - smooth(0, 0.8, k);
    p.hips = [-1.4 * s, 0, 0];
    p.y = -0.24 * s;
    p.lL = [-1.2 * s, 0, 0];
  },
  cheer: (p, k) => {
    p.aR = [-2.9, 0, -0.35];
    p.w = [0, 0, 0];
    p.aL = [0.2, 0, 0.9];
    p.y = Math.abs(Math.sin(k * 9)) * 0.04;
    p.head = [-0.2, 0.2, 0.1];
    p.torso = [-0.1, -0.15, 0];
  },
  windup: (p, k) => {
    const s = smooth(0, 0.6, k);
    p.aR = [-2.9 * s, 0, -0.25];
    p.w = [0.2 - s * 0.6, 0, 0];
    p.torso = [-0.4 * s, -0.3 * s, 0];
    p.aL = [-0.8 * s, 0, 0.5];
    p.lR = [0.4 * s, 0, 0];
  },
  smash: (p, k) => {
    const s = smooth(0, 0.25, k);
    p.aR = [lerp(-2.9, -0.5, s), 0.1, 0];
    p.w = [lerp(-0.4, 1.4, s), 0, 0];
    p.torso = [lerp(-0.4, 0.65, s), 0, 0];
    p.aL = [0.4, 0, 0.8];
    p.lL = [-0.6, 0, 0];
    p.lR = [0.5, 0, 0];
    p.y = -0.06;
  },
  throw: (p, k) => {
    const s = whip(k, 0.5, 0.65, 1, -1);
    p.aR = [-1.9 - s * 1.1, 0, 0];
    p.torso = [-s * 0.35, -s * 0.4, 0];
    p.aL = [-1.2, 0, 0.4];
  },
  roar: (p, k) => {
    const s = smooth(0, 0.25, k) * (1 - smooth(0.85, 1, k));
    p.torso = [-0.5 * s, 0, Math.sin(k * 60) * 0.03 * s];
    p.head = [-0.6 * s, 0, 0];
    p.aL = [-0.5 * s, 0, 1.4 * s];
    p.aR = [-0.5 * s, 0, -1.4 * s];
    p.y = -0.05 * s;
  },
  charge: (p, k) => {
    const c = Math.sin(k * 40);
    p.hips = [0.7, 0, 0];
    p.head = [-0.2, 0, 0];
    p.lL = [c, 0, 0];
    p.lR = [-c, 0, 0];
    p.aL = [0.8, 0, 0.5];
    p.aR = [0.8, 0, -0.5];
  },
};

const gradient = (() => {
  const t = new THREE.DataTexture(
    new Uint8Array([105, 168, 228, 255]),
    4,
    1,
    THREE.RedFormat,
  );
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

export interface RigGlow {
  uRim: { value: THREE.Color };
  uFlash: { value: number };
}

/** Toon shading plus a coloured rim and a white hit-flash, shared by every character. */
function skinMaterial(glow: RigGlow, src?: THREE.Material) {
  const m = new THREE.MeshToonMaterial({
    vertexColors: !src,
    gradientMap: gradient,
    side: THREE.DoubleSide,
  });
  if (src instanceof THREE.MeshStandardMaterial) {
    m.map = src.map;
    m.color.copy(src.color);
    m.side = src.side;
    m.name = src.name;
    m.transparent = src.transparent;
    m.alphaTest = src.alphaTest;
    m.depthWrite = src.depthWrite;
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, glow);
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uRim; uniform float uFlash;",
      )
      .replace(
        "#include <opaque_fragment>",
        "float rimF=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.6);\noutgoingLight+=uRim*rimF;\noutgoingLight=mix(outgoingLight,vec3(1.6),uFlash);\n#include <opaque_fragment>",
      );
  };
  m.customProgramCacheKey = () => "rig-skin";
  return m;
}
const outlineMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  vertexShader:
    "void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); mv.xyz+=n*(.006+.0016*-mv.z); gl_Position=projectionMatrix*mv; }",
  fragmentShader: "void main(){ gl_FragColor=vec4(.035,.025,.05,1.); }",
});
const shadowTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!,
    r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, "rgba(0,0,0,.55)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const blobMat = new THREE.MeshBasicMaterial({
  map: shadowTex,
  transparent: true,
  depthWrite: false,
  fog: false,
});

/** A jointed character: hips, torso, head, arms, legs, weapon. Poses blend, so actions never pop. */
export class Rig {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly glow: RigGlow = {
    uRim: { value: new THREE.Color(0.12, 0.12, 0.14) },
    uFlash: { value: 0 },
  };
  readonly weapon = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly aL = new THREE.Group();
  private readonly aR = new THREE.Group();
  private readonly lL = new THREE.Group();
  private readonly lR = new THREE.Group();
  private readonly off = new THREE.Group();
  private readonly blob: THREE.Mesh;
  private readonly mat: THREE.Material;
  private faceMat?: THREE.Material;
  private skin?: SkinDriver;
  private readonly skinMats: THREE.Material[] = [];
  private readonly cur = base();
  private action: Action | null = null;
  private t = 0;
  private dur = 1;
  private hold = false;
  private phase = Math.random() * 9;
  private heading = 0;
  private readonly axis = new THREE.Vector3();

  constructor(readonly spec: RigSpec) {
    const { dims: d } = spec;
    this.mat = skinMaterial(this.glow);
    const add = (to: THREE.Group, g?: THREE.BufferGeometry) => {
      if (!g) return;
      const m = new THREE.Mesh(g, this.mat);
      m.castShadow = true;
      m.receiveShadow = true;
      to.add(m);
      if (spec.outline) {
        const o = new THREE.Mesh(g, outlineMaterial);
        o.userData.noGhost = true;
        to.add(o);
      }
    };
    if (!spec.model) {
      add(this.torso, spec.torso);
      add(this.head, spec.head);
      add(this.aL, spec.armL);
      add(this.aR, spec.armR);
      add(this.lL, spec.legL);
      add(this.lR, spec.legR);
      add(this.weapon, spec.weapon);
      add(this.off, spec.offhand);
    }
    if (spec.face && !spec.model) {
      this.faceMat = new THREE.MeshBasicMaterial({
        map: spec.face,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(
          0.353,
          20,
          16,
          Math.PI / 2 - 0.72,
          1.44,
          1.02,
          1.12,
        ),
        this.faceMat,
      );
      f.position.y = 0.3;
      f.scale.set(1, 0.95, 0.97);
      f.userData.noGhost = true;
      this.head.add(f);
    }
    this.hips.position.y = d.hip;
    this.head.position.y = d.torso;
    this.aL.position.set(d.shoulder, d.torso * 0.84, 0);
    this.aR.position.set(-d.shoulder, d.torso * 0.84, 0);
    this.lL.position.x = d.legGap;
    this.lR.position.x = -d.legGap;
    for (const a of [this.aL, this.aR, this.hips, this.torso])
      a.rotation.order = "YXZ";
    // Weapons point up in their own space; the extra turn makes them point forward from a hanging hand.
    for (const [g, a] of [
      [this.weapon, this.aR],
      [this.off, this.aL],
    ] as const) {
      const h = new THREE.Group();
      h.rotation.x = Math.PI / 2;
      h.position.y = -d.arm;
      h.add(g);
      a.add(h);
    }
    this.torso.add(this.head, this.aL, this.aR);
    this.hips.add(this.torso, this.lL, this.lR);
    this.body.add(this.hips);
    this.body.scale.setScalar(spec.scale);
    this.blob = new THREE.Mesh(blobGeo, blobMat);
    this.blob.scale.setScalar((d.shoulder * 2 + 0.6) * spec.scale);
    this.blob.userData.noGhost = true;
    this.blob.renderOrder = 1;
    this.root.add(this.body, this.blob);
    if (spec.model) {
      this.skin = new SkinDriver(
        spec.model,
        this.body,
        (src) => {
          const m = skinMaterial(this.glow, src);
          this.skinMats.push(m);
          return m;
        },
        spec.skin,
      );
    }
  }

  /** heading only matters to a roll: the way it travels, measured from straight ahead. */
  play(a: Action, dur: number, hold = false, heading = 0) {
    if (this.action === "skill" && this.t < this.dur) return; // a skill's own clip runs to the end
    this.action = a;
    if (a !== "skill") this.key = this.clipOf(a);
    this.dur = dur;
    this.t = 0;
    this.hold = hold;
    this.heading = heading;
  }
  /**
   * Play a named clip of the skinned model for `dur` seconds; other poses wait until it ends.
   * key names its timing when the clip is shared.
   */
  skill(clip: string, dur: number, key = clip) {
    this.action = null;
    this.key = key;
    this.play("skill", dur);
    this.clip = clip;
  }
  private clip: string | null = null;
  /** Hold a skill clip at k (0-1) of its length: for skills the game paces itself, such as a held channel. k = 1 ends it. */
  scrub(k: number) {
    if (this.action !== "skill") return;
    this.t = clamp(k) * this.dur;
    if (k >= 1) this.action = null;
  }
  stop() {
    this.action = null;
  }
  get playing() {
    return this.action;
  }
  /** The skill clip playing, or null. */
  get clipName() {
    return this.action === "skill" ? this.clip : null;
  }
  /** The move playing, by its timing key, or null. */
  get moveKey() {
    return this.action && this.key ? this.key : null;
  }
  /** The shield guard skill is up: the skin swaps the idle and walks for the guard stance and guarded steps. */
  guard = false;
  /** A clip to stand in, in place of the idle; null: the idle. */
  stance: string | null = null;
  /** The mace is on the hip (Tab): the skin keeps it there and plays the unarmed idle and run. */
  sheathed = false;
  /** Re-times every move, as set in debug mode; null plays them as made. */
  tempo: Tempo | null = null;
  /** The bow arm's shot (clip ArmsShot), 0-1, laid over whatever the legs play; null: the arms go with the rest. */
  arms: number | null = null;
  private key = "";
  tintBow(color: number, k: number) {
    this.skin?.tintBow(color, k);
  }
  clipOf(a: Action) {
    return this.skin?.clipOf(a) ?? "";
  }
  /** Seconds until the playing move's clip gets to frac (0-1) at its speed now; null when none plays. */
  secondsTo(frac: number) {
    if (!this.action) return null;
    const at = this.t / this.dur;
    return ((frac - at) * this.dur) / (this.tempo?.rate(this.key, at) ?? 1);
  }
  get clipNames() {
    return this.skin?.clipNames ?? [];
  }
  get clipLengths() {
    return this.skin?.clipLengths ?? {};
  }
  /** The clip playing and how far through it is (0-1); a move just started counts at once, before the next update. */
  get currentClip() {
    if (this.action === "skill") return this.clip ?? "";
    return (
      (this.action && this.clipOf(this.action)) || this.skin?.current || ""
    );
  }
  get currentAt() {
    return this.action ? clamp(this.t / this.dur) : (this.skin?.at ?? 0);
  }
  /** Whether the skinned model has a clip of this name. */
  hasClip(name: string) {
    return this.skin?.has(name) ?? false;
  }
  /** World position of the weapon's head on the skinned model, or null without one. */
  weaponTip(out: THREE.Vector3) {
    return this.skin?.weaponTip(out) ?? null;
  }
  /** World position of a named node of the skinned model (such as the goblin's Rock bone), or null. */
  nodeWorld(name: string, out: THREE.Vector3) {
    return this.skin?.nodeWorld(name, out) ?? null;
  }
  /** A hand's weapon in the world (position and turn), or false without a skinned one. */
  weaponFrame(hand: "right" | "left", pos: THREE.Vector3, q: THREE.Quaternion) {
    return this.skin?.weaponFrame(hand, pos, q) ?? false;
  }
  /** The shield's face in the world (n: its facing), or null without a skinned shield. */
  shieldFace(out: THREE.Vector3, n?: THREE.Vector3) {
    return this.skin?.shieldFace(out, n) ?? null;
  }

  /** speed is ground speed in m/s; y is height above the floor; moveDt: the time for the playing move, when not dt. */
  update(dt: number, speed: number, y = 0, steps = AHEAD, moveDt = dt) {
    const p = base(),
      run = clamp(speed / 5),
      turning = run > 0.05 ? 0 : clamp(Math.abs(steps.turn) / 3);
    // Going backwards plays the stride in reverse, so the lifted foot is always the one travelling.
    this.phase +=
      dt *
      (speed > 0.3
        ? (5 + speed * 1.15) * (steps.z < -0.1 ? -1 : 1)
        : lerp(2.2, 11, turning));
    const c = Math.sin(this.phase),
      d = Math.cos(this.phase),
      b = Math.cos(this.phase * 2);
    if (run > 0.05) {
      stride(p, c, run, steps);
      p.y = Math.abs(b) * 0.05 * run;
      p.lift = [Math.max(0, d) * 0.07 * run, Math.max(0, -d) * 0.07 * run, 0];
    } else {
      p.torso[0] = c * 0.03;
      p.y = c * 0.008;
      p.aL[2] += c * 0.04;
      p.aR = [-0.62, -0.1, -0.3 - c * 0.03];
      p.w = [-0.75, 0, 0.12];
      p.o = [-0.3, 0, 0];
      p.lL = [-0.12, 0, 0.1];
      p.lR = [0.14, 0, -0.1];
      p.head[1] = steps.look * 0.7;
      p.torso[1] = steps.look * 0.25;
      if (turning > 0.1) {
        const a = Math.sign(steps.turn) * turning;
        p.lL = [-c * 0.35 * turning, a * 0.3 * c, 0.12];
        p.lR = [c * 0.35 * turning, -a * 0.3 * c, -0.12];
        p.lift = [
          Math.max(0, d) * 0.08 * turning,
          Math.max(0, -d) * 0.08 * turning,
          0,
        ];
      }
    }
    let rate = 16;
    if (this.action) {
      this.t = this.tempo
        ? this.tempo.after(this.key, this.t / this.dur, moveDt / this.dur) *
          this.dur
        : this.t + moveDt;
      const k = clamp(this.t / this.dur);
      ACTIONS[this.action](p, k);
      rate = 34;
      if (this.t >= this.dur && !this.hold) {
        if (this.action === "spin" || this.action === "roll") {
          this.cur.hips = [0, 0, 0];
        }
        this.action = null;
      }
    }
    const m = this.cur;
    m.y = damp(m.y, p.y, rate, dt);
    for (const key of JOINTS)
      for (let i = 0; i < 3; i++)
        m[key][i] = damp(m[key][i], p[key][i], rate, dt);
    if (this.action === "spin" || this.action === "roll") {
      m.hips = p.hips;
      m.y = p.y;
    }
    const set = (g: THREE.Group, v: V) => g.rotation.set(v[0], v[1], v[2]);
    set(this.hips, m.hips);
    set(this.torso, m.torso);
    set(this.head, m.head);
    set(this.aL, m.aL);
    set(this.aR, m.aR);
    set(this.lL, m.lL);
    set(this.lR, m.lR);
    set(this.weapon, [m.w[0], m.w[1], m.w[2]]);
    set(this.off, [m.o[0], m.o[1], m.o[2]]);
    // A roll tumbles toward where it is going while the body keeps its facing.
    if (this.action === "roll")
      this.hips.quaternion.setFromAxisAngle(
        this.axis.set(Math.cos(this.heading), 0, -Math.sin(this.heading)),
        clamp(this.t / this.dur) * Math.PI * 2,
      );
    this.lL.position.y = m.lift[0];
    this.lR.position.y = m.lift[1];
    this.hips.position.y = this.spec.dims.hip + m.y;
    this.skin?.update(dt, {
      action: this.action,
      clip: this.clip,
      k: clamp(this.t / this.dur),
      speed,
      x: steps.x,
      z: steps.z,
      heading: this.heading,
      guard: this.guard,
      sheathed: this.sheathed,
      stance: this.stance,
      tempo: this.tempo,
      arms: this.arms,
    });
    this.glow.uFlash.value = damp(this.glow.uFlash.value, 0, 14, dt);
    this.blob.position.y = 0.04 - y;
    (this.blob as THREE.Mesh).visible = y < 6;
  }

  dispose() {
    this.mat.dispose();
    this.faceMat?.dispose();
    this.skinMats.forEach((m) => m.dispose());
  }
}
