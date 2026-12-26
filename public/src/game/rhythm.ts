import { GUARD_CLIP } from "@/constants";
import type { Steps, Warp } from "@/types";
import type { Skill } from "./types";

const FLAT: Steps = [[0, 1, 1]];
const MIN_SPEED = 0.05;

/** The clip a move key plays: "clip@Skill name" lets two skills sharing a clip be timed apart. */
export const baseClip = (key: string) => key.split("@")[0];
export const skillKey = (clip: string, skill: string) => `${clip}@${skill}`;
/** The move key of a class's skill, or null when it has no clip. */
export const skillMove = (s: Skill) =>
  s.anim
    ? skillKey(s.anim, s.name)
    : s.steps.some((x) => x.kind === "guard")
      ? GUARD_CLIP
      : null;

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

/** Where the clip gets to (0-1) from frac after playing for d, a share of its made length; past its end it runs as made. */
export function stepsAfter(s: Steps, frac: number, d: number) {
  for (const [, b, v] of s) {
    if (frac >= b) continue;
    const need = (b - frac) / v;
    if (d <= need) return frac + d * v;
    d -= need;
    frac = b;
  }
  return frac + d;
}

export function stepsSpeed(s: Steps, frac: number) {
  for (const [, b, v] of s) if (frac <= b) return v;
  return 1;
}
