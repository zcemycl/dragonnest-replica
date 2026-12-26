import { useSyncExternalStore } from "react";

/**
 * Debug mode (class select → Debug mode): nobody's health changes, and the debug panel (` key) tunes the hero's moves:
 * a speed for each, a speed curve along it, its hits (when, where, how hard), and the scene's brightness. X-ray shows
 * every hit area as it lands and everyone's body. All but X-ray is kept between visits.
 */

/** A move's speed along its length: points (clip frame at 30 fps, speed), joined by straight lines, from frame 0 to the last. */
export interface Warp {
  points: [frame: number, speed: number][];
}

/** One blow of a move: when it lands and the area it covers in front of the hero. */
export interface Hit {
  /** Clip frame (30 fps) it lands on. */
  f: number;
  /** Radius of the area (m), and how far ahead of the hero its middle is. */
  r: number;
  ahead: number;
  /** How wide it reaches round the hero's facing (degrees; 360 all round). */
  arc: number;
  dmg: number;
  /** Throw up (0 none, ~6 a float, ~10 high) and shove away. */
  launch: number;
  push: number;
}

/** A rhythm for some moves: a speed for the whole move, its speed curve and its hits (none: the game's own). */
export interface Rhythm {
  speed: Record<string, number>;
  warp: Record<string, Warp>;
  hits: Record<string, Hit[]>;
}

export interface DebugState extends Rhythm {
  open: boolean;
  /** What the fight plays (Set in the panel copies a move's draft, the fields above, into it). */
  live: Rhythm;
  /** Scales the renderer's exposure (1: as tuned). */
  brightness: number;
  /** Hit areas and bodies drawn over the scene. */
  xray: boolean;
  /** The hero model's clips with their lengths (seconds), the move playing now and how far through it is (0-1). */
  clips: string[];
  lengths: Record<string, number>;
  current: string;
  at: number;
  /** The move the timeline shows; follow: it shows whatever is playing. */
  sel: string;
  follow: boolean;
  /** Timeline playback: replay the move when it ends; paused holds it at `at`. */
  loop: boolean;
  paused: boolean;
  /** Monsters dropped in debug mode walk and attack (true) or stand still (false). */
  monstersMove: boolean;
}

export const FPS = 30;
const KEY = "awakening-arena.debug";
const empty = (): Rhythm => ({ speed: {}, warp: {}, hits: {} });
/** Only curves (an older save kept cuts instead). */
const curves = (w: Record<string, Warp> | undefined) =>
  Object.fromEntries(
    Object.entries(w ?? {}).filter(([, v]) => Array.isArray(v?.points)),
  );
function rhythm(v: Partial<Rhythm> | undefined): Rhythm {
  return {
    speed: v?.speed ?? {},
    warp: curves(v?.warp),
    hits: v?.hits ?? {},
  };
}
type Saved = Rhythm & { live: Rhythm; brightness: number };
function saved(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
    return {
      ...rhythm(v),
      live: rhythm(v.live),
      brightness: v.brightness ?? 1,
    };
  } catch {
    return { ...empty(), live: empty(), brightness: 1 };
  }
}

let state: DebugState = {
  open: false,
  xray: false,
  clips: [],
  lengths: {},
  current: "",
  at: 0,
  sel: "",
  follow: true,
  loop: false,
  paused: false,
  monstersMove: false,
  ...saved(),
};
const subs = new Set<() => void>();

export const debug = {
  get: () => state,
  set(patch: Partial<DebugState>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
    if (["speed", "warp", "hits", "live", "brightness"].some((k) => k in patch))
      try {
        const { speed, warp, hits, live, brightness } = state;
        localStorage.setItem(
          KEY,
          JSON.stringify({ speed, warp, hits, live, brightness }),
        );
      } catch {
        /* not saved */
      }
  },
};

/** The rhythm to read: what the fight plays (live), or the panel's draft (the preview on the timeline). */
const src = (live: boolean): Rhythm => (live ? state.live : state);

/** The whole-move debug speed (1 unless changed in the panel). */
export const clipSpeed = (name: string | null | undefined, live = false) =>
  (name && src(live).speed[name]) || 1;

/**
 * Rhythms are kept by move: a clip's own name, or for a skill "clip@Skill name", so two skills that share a clip
 * (Ward and Beacon) are timed apart. baseClip gives the clip a key plays.
 */
export const baseClip = (key: string) => key.split("@")[0];

export const clipFrames = (key: string) =>
  Math.max(1, Math.round((state.lengths[baseClip(key)] ?? 1) * FPS));

/** The speed curve's value at a frame (1 without a curve). */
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

/** The move's curve as frame-long steps, in fractions of it: [from, to, speed]. One step at 1 without a curve. */
export function parts(name: string, live = false): [number, number, number][] {
  const w = src(live).warp[name];
  if (!w || w.points.length < 2) return [[0, 1, 1]];
  const n = clipFrames(name),
    out: [number, number, number][] = [];
  for (let i = 0; i < n; i++)
    out.push([
      i / n,
      (i + 1) / n,
      Math.max(0.05, (curveAt(w.points, i) + curveAt(w.points, i + 1)) / 2),
    ]);
  return out;
}

/** Whether a move has anything changed: speed, curve or hits. */
export function isTuned(name: string, live = false) {
  const r = src(live);
  return (
    (r.speed[name] ?? 1) !== 1 ||
    (r.warp[name]?.points.some(([, s]) => s !== 1) ?? false) ||
    (r.hits[name]?.length ?? 0) > 0
  );
}

/** How long the move plays with its curve, as a share of its own length (0.5: twice as fast overall). */
export function warpLength(name: string, live = false) {
  return parts(name, live).reduce((t, [a, b, s]) => t + (b - a) / s, 0);
}

/** Playing progress k (0-1 of the warped length) to the point in the clip (0-1). */
export function warpK(name: string, k: number, live = false) {
  const ps = parts(name, live),
    total = ps.reduce((t, [a, b, s]) => t + (b - a) / s, 0);
  let left = Math.min(1, Math.max(0, k)) * total;
  for (const [a, b, s] of ps) {
    const d = (b - a) / s;
    if (left <= d) return a + left * s;
    left -= d;
  }
  return 1;
}

/** The point in the clip (0-1) to playing progress (0-1 of the warped length): warpK backwards. */
export function warpInv(name: string, frac: number, live = false) {
  const ps = parts(name, live),
    total = ps.reduce((t, [a, b, s]) => t + (b - a) / s, 0);
  let t = 0;
  for (const [a, b, s] of ps) {
    if (frac <= b) return (t + (Math.max(a, frac) - a) / s) / total;
    t += (b - a) / s;
  }
  return 1;
}

/** The curve's speed where the clip is at frac (0-1). */
export function partSpeed(name: string, frac: number, live = false) {
  const w = src(live).warp[name];
  return w ? Math.max(0.05, curveAt(w.points, frac * clipFrames(name))) : 1;
}

/**
 * Game time through a move's set rhythm: an event t seconds into a move whose clip the game plays over len seconds
 * happens when the re-timed clip reaches the same point of it; after the clip, everything moves by its new length.
 */
export function rhythmTime(name: string, len: number, t: number) {
  const k = warpLength(name, true) / clipSpeed(name, true),
    now = len * k;
  if (len <= 0) return t;
  if (t >= len) return t - len + now;
  return warpInv(name, Math.max(0, t) / len, true) * now;
}

/** Game time (s) at which a frame of the move is reached, the clip played over len seconds with the set rhythm. */
export function frameTime(name: string, len: number, f: number) {
  return rhythmTime(name, len, (f / clipFrames(name)) * len);
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const useDebug = <T>(pick: (s: DebugState) => T): T =>
  useSyncExternalStore(subscribe, () => pick(state));
