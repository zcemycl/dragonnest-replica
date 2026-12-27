import { FLOOR_CORNERS } from "@/constants";
import type { FloorPoint } from "@/types";
import { near } from "./floor";

/** A line drawn by hand, down to the corners that matter (Ramer-Douglas-Peucker). */
function trim(path: readonly FloorPoint[], slack: number): FloorPoint[] {
  if (path.length < 3) return [...path];
  const a = path[0],
    b = path[path.length - 1],
    off = path.map((p) => near(p, a, b)),
    far = Math.max(...off),
    i = off.indexOf(far);
  if (far <= slack) return [a, b];
  return [
    ...trim(path.slice(0, i + 1), slack).slice(0, -1),
    ...trim(path.slice(i), slack),
  ];
}
export function smoothOutline(path: readonly FloorPoint[]) {
  let slack = FLOOR_CORNERS.slack,
    out = trim(path, slack);
  while (out.length > FLOOR_CORNERS.max) out = trim(path, (slack *= 1.5));
  return out;
}

/** An outline's middle and size. */
export function outlineBox(points: readonly FloorPoint[]) {
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1]),
    lo = [Math.min(...xs), Math.min(...zs)],
    hi = [Math.max(...xs), Math.max(...zs)];
  return {
    c: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2],
    w: hi[0] - lo[0],
    len: hi[1] - lo[1],
  };
}
/** The outline made this wide and long about its middle. */
export function stretch(
  points: readonly FloorPoint[],
  w: number,
  len: number,
): FloorPoint[] {
  const b = outlineBox(points),
    kx = b.w ? w / b.w : 1,
    kz = b.len ? len / b.len : 1;
  return points.map(([x, z]) => [
    b.c[0] + (x - b.c[0]) * kx,
    b.c[1] + (z - b.c[1]) * kz,
  ]);
}
