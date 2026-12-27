import { lerp, smooth } from "../util";

export type V = [number, number, number];

export interface Pose {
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

export const JOINTS = [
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

export const base = (): Pose => ({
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

export const whip = (
  k: number,
  a: number,
  b: number,
  from: number,
  to: number,
) =>
  k < a
    ? lerp(0, from, smooth(0, a, k))
    : lerp(from, to, 1 - (1 - smooth(a, b, k)) ** 2);

export const lunge = (p: Pose, k = 1) => {
  p.lL = [-0.75 * k, 0, 0];
  p.lR = [0.7 * k, 0, 0];
  p.y = -0.08 * k;
};

export interface Steps {
  x: number;
  z: number;
  turn: number;
  look: number;
}

export const AHEAD: Steps = { x: 0, z: 1, turn: 0, look: 0 };

export const GAITS: Record<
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

export function stride(p: Pose, c: number, n: number, { x, z }: Steps) {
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

export function bash(p: Pose, k: number, lean: number) {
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
