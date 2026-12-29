import type * as THREE from "three";
import { ARENA_RADIUS } from "./helpers-1";

/** Where feet may go: everything within `r` of the line a-b (a circle where a is b). */
interface Shape {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  r: number;
}

export interface Zone {
  x: number;
  z: number;
  r: number;
}

const circle = ({ x, z, r }: Zone): Shape => ({
  ax: x,
  az: z,
  bx: x,
  bz: z,
  r,
});

/** The Mistwood's clearings, in the order you reach them. The last is the boss's. */
export const ZONES: Zone[] = [
  { x: 0, z: 34, r: 13 },
  { x: 12, z: 80, r: 13 },
  { x: -10, z: 128, r: 14 },
  { x: 6, z: 176, r: 14 },
  { x: 0, z: 232, r: 23 },
];

export const START: Zone = { x: 0, z: 0, r: 8 };

/** The middle of the trail, from the start to the boss. */
export const TRAIL: [number, number][] = [
  [0, 0],
  [0, 14],
  [0, 34],
  [10, 56],
  [12, 80],
  [2, 104],
  [-10, 128],
  [-6, 153],
  [6, 176],
  [3, 202],
  [0, 232],
];

const TRAIL_WIDTH = 6.5;

const ARENA = [circle({ x: 0, z: 0, r: ARENA_RADIUS })];

const FOREST = [
  circle(START),
  ...ZONES.map(circle),
  ...TRAIL.slice(1).map(([bx, bz], i) => ({
    ax: TRAIL[i][0],
    az: TRAIL[i][1],
    bx,
    bz,
    r: TRAIL_WIDTH,
  })),
];

/** The ground of the arena now built. `gate` is how far up the trail the mist lets you. */
export const BOUNDS = { shapes: ARENA, gate: Infinity };

export function setBounds(trail: boolean) {
  BOUNDS.shapes = trail ? FOREST : ARENA;
  BOUNDS.gate = Infinity;
}

const near = { x: 0, z: 0, out: 0, r: 0 };

/** The nearest walkable shape: its closest point of the line, and how far outside (x, z) is. */
function nearest(shapes: Shape[], x: number, z: number) {
  near.out = Infinity;
  for (const s of shapes) {
    const dx = s.bx - s.ax,
      dz = s.bz - s.az,
      len = dx * dx + dz * dz,
      k = len
        ? Math.min(1, Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / len))
        : 0,
      cx = s.ax + dx * k,
      cz = s.az + dz * k,
      out = Math.hypot(x - cx, z - cz) - s.r;
    if (out < near.out) Object.assign(near, { x: cx, z: cz, out, r: s.r });
  }
  return near;
}

/** Metres outside the Mistwood's walkable ground (negative: inside), whatever is built. */
export const outOfTrail = (x: number, z: number) => nearest(FOREST, x, z).out;

export const outside = (x: number, z: number) =>
  nearest(BOUNDS.shapes, x, z).out > 0;

/** Puts a body `pad` metres inside the edge. True if it had to be moved. */
export function confine(p: THREE.Vector3, pad: number) {
  let moved = false;
  if (p.z > BOUNDS.gate - pad) {
    p.z = BOUNDS.gate - pad;
    moved = true;
  }
  const n = nearest(BOUNDS.shapes, p.x, p.z);
  if (n.out <= -pad) return moved;
  const k = (n.r - pad) / Math.max(1e-4, Math.hypot(p.x - n.x, p.z - n.z));
  p.x = n.x + (p.x - n.x) * k;
  p.z = n.z + (p.z - n.z) * k;
  return true;
}

/** Metres from the middle of the trail. */
export function offTrail(x: number, z: number) {
  const n = nearest(FOREST.slice(ZONES.length + 1), x, z);
  return n.out + n.r;
}
