import type { Steps, Warp } from "@/types";

const FLAT: Steps = [[0, 1, 1]];
const MIN_SPEED = 0.05;

/** The clip a move key plays: "clip@Skill name" lets two skills sharing a clip be timed apart. */
export const baseClip = (key: string) => key.split("@")[0];
export const skillKey = (clip: string, skill: string) => `${clip}@${skill}`;

export function curveAt(points: Warp["points"] | undefined, f: number) {
  if (!points?.length) return 1;
  if (f <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [f1, s1] = points[i];
    if (f <= f1) {
      const [f0, s0] = points[i - 1];
      return f1 === f0 ? s1 : s0 + ((s1 - s0) * (f - f0)) / (f1 - f0);
    }
  }
  return points[points.length - 1][1];
}

// curves are immutable store values, so their steps are cached by identity
const cache = new WeakMap<Warp, Map<number, Steps>>();

/** The curve as one constant-speed step per frame. */
export function steps(w: Warp | undefined, frames: number): Steps {
  if (!w || w.points.length < 2) return FLAT;
  let byFrames = cache.get(w);
  if (!byFrames) cache.set(w, (byFrames = new Map()));
  let s = byFrames.get(frames);
  if (!s) {
    s = Array.from({ length: frames }, (_, i) => {
      const v = (curveAt(w.points, i) + curveAt(w.points, i + 1)) / 2;
      return [i / frames, (i + 1) / frames, Math.max(MIN_SPEED, v)] as const;
    });
    byFrames.set(frames, s);
  }
  return s;
}

/** Played length as a share of the made length. */
export const stepsLength = (s: Steps) =>
  s.reduce((t, [a, b, v]) => t + (b - a) / v, 0);

/** Playing progress (0-1) to the point in the clip (0-1). */
export function stepsK(s: Steps, k: number) {
  let left = Math.min(1, Math.max(0, k)) * stepsLength(s);
  for (const [a, b, v] of s) {
    const d = (b - a) / v;
    if (left <= d) return a + left * v;
    left -= d;
  }
  return 1;
}

/** The point in the clip (0-1) to playing progress (0-1). */
export function stepsInv(s: Steps, frac: number) {
  const total = stepsLength(s);
  let t = 0;
  for (const [a, b, v] of s) {
    if (frac <= b) return (t + (Math.max(a, frac) - a) / v) / total;
    t += (b - a) / v;
  }
  return 1;
}

export function stepsSpeed(s: Steps, frac: number) {
  for (const [, b, v] of s) if (frac <= b) return v;
  return 1;
}
