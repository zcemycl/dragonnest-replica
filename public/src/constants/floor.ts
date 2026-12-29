import type { FloorDef, FloorPoint, ZoneEffect, ZoneLook } from "@/types";

const arc = (r: number, from: number, to: number, n: number): FloorPoint[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [r * Math.sin(a), r * Math.cos(a)];
  });
const lane = (w: number, near: number, far: number): FloorPoint[] => [
  [-w / 2, near],
  [-w / 2, far],
  [w / 2, far],
  [w / 2, near],
];
export const floorCircle = (r: number, ahead = 0): FloorDef => ({
  kind: "floor",
  points: arc(r, 0, Math.PI * 2, 32)
    .slice(1)
    .map(([x, z]) => [x, z + ahead]),
});
/** A wedge ahead of him, half radians to each side. */
export const floorFan = (r: number, half: number): FloorDef => ({
  kind: "floor",
  points: [[0, 0], ...arc(r, -half, half, 12)],
});
/** Where he can aim between two distances. */
export const reachBand = (near: number, far: number): FloorDef => ({
  kind: "floor",
  points: [
    ...arc(far, -Math.PI / 5, Math.PI / 5, 16),
    ...arc(Math.max(0.1, near), Math.PI / 5, -Math.PI / 5, 16),
  ],
});
/** Outlines to start from. */
export const FLOOR_PRESETS: readonly (readonly [
  string,
  readonly FloorPoint[],
])[] = [
  ["Circle", floorCircle(2).points],
  ["Square", lane(4, -2, 2)],
  ["Fan", [[0, 0], ...arc(4, -Math.PI / 4, Math.PI / 4, 10)]],
  ["Lane", lane(1.6, 0, 6)],
];

/** How many corners an outline can have; one drawn by hand is smoothed to within slack (m). */
export const FLOOR_CORNERS = { min: 3, max: 40, slack: 0.06 };
/** Feet this far off the ground (m) are still in a floor area. */
export const FLOOR_REACH = 0.6;
/** The drawing pad: metres across at each zoom, and the share of it behind him. */
export const FLOOR_PAD = { spans: [6, 12, 24, 40], behind: 0.35 };
/** Width and length of an outline (m). */
export const FLOOR_SIZE = { min: 0.2, max: 24, step: 0.1 };
/** A new floor area strikes this often (s) for this long. */
export const NEW_TICK = { every: 0.5, secs: 3 };

/** How fast a foe walks and attacks under each effect, and how strongly it is drawn in. */
export const ZONE_PACE: Record<ZoneEffect, number> = {
  slow: 0.4,
  freeze: 0,
  pull: 1,
};
export const ZONE_PULL = 5;
export const ZONE_EFFECTS: readonly (readonly [string, ZoneEffect | null])[] = [
  ["Nothing", null],
  ["Slow", "slow"],
  ["Freeze", "freeze"],
  ["Pull in", "pull"],
];
export const ZONE_LOOKS: readonly (readonly [string, ZoneLook | null])[] = [
  ["Light", "light"],
  ["Lightning", "lightning"],
  ["Fire", "fire"],
  ["Hidden", null],
];
