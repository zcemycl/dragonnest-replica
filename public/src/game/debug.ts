import { CLIP_FPS, DEBUG_STORAGE_KEY } from "@/constants";
import type {
  DebugState,
  Hit,
  PersistedDebug,
  Rhythm,
  Tempo,
  Warp,
} from "@/types";
import {
  baseClip,
  steps,
  stepsInv,
  stepsK,
  stepsLength,
  stepsSpeed,
} from "./rhythm";

const PERSISTED = [
  "speed",
  "warp",
  "hits",
  "live",
  "brightness",
] as const satisfies readonly (keyof PersistedDebug)[];

const emptyRhythm = (): Rhythm => ({ speed: {}, warp: {}, hits: {} });

function readRhythm(v: Partial<Rhythm> | undefined): Rhythm {
  const warp = Object.fromEntries(
    Object.entries(v?.warp ?? {}).filter(([, w]) => Array.isArray(w?.points)), // older saves kept cuts
  );
  return { speed: v?.speed ?? {}, warp, hits: v?.hits ?? {} };
}

function load(): PersistedDebug {
  try {
    const v = JSON.parse(
      localStorage.getItem(DEBUG_STORAGE_KEY) ?? "{}",
    ) as Partial<PersistedDebug>;
    return {
      ...readRhythm(v),
      live: readRhythm(v.live),
      brightness: v.brightness ?? 1,
    };
  } catch {
    return { ...emptyRhythm(), live: emptyRhythm(), brightness: 1 };
  }
}

let state: DebugState = {
  open: false,
  xray: false,
  monstersMove: false,
  clips: [],
  lengths: {},
  current: "",
  at: 0,
  paused: false,
  ...load(),
};
const subs = new Set<() => void>();

function save() {
  try {
    const kept = Object.fromEntries(PERSISTED.map((k) => [k, state[k]]));
    localStorage.setItem(DEBUG_STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // storage blocked or full: settings last this visit
  }
}

export const debug = {
  get: () => state,
  set(patch: Partial<DebugState>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
    if (PERSISTED.some((k) => k in patch)) save();
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};

export const clipFrames = (key: string) =>
  Math.max(1, Math.round((state.lengths[baseClip(key)] ?? 1) * CLIP_FPS));

const speedOn = (v: number | undefined) => v !== undefined && v !== 1;
const curveOn = (w: Warp | undefined) => !!w?.points.some(([, v]) => v !== 1);

interface MoveSettings {
  speed?: number;
  warp?: Warp;
  hits?: Hit[];
}
/** One move's settings with unchanged parts left out. */
function moveOf(r: Rhythm, key: string): MoveSettings {
  const speed = r.speed[key],
    warp = r.warp[key],
    hits = r.hits[key];
  return {
    speed: speedOn(speed) ? speed : undefined,
    warp: curveOn(warp) ? warp : undefined,
    hits: hits?.length ? hits : undefined,
  };
}

function put<T>(rec: Record<string, T>, key: string, v: T | undefined) {
  const next = { ...rec };
  if (v === undefined) delete next[key];
  else next[key] = v;
  return next;
}
const withMove = (r: Rhythm, key: string, m: MoveSettings): Rhythm => ({
  speed: put(r.speed, key, m.speed),
  warp: put(r.warp, key, m.warp),
  hits: put(r.hits, key, m.hits),
});

export function isSet(key: string) {
  const m = moveOf(state.live, key);
  return !!(m.speed || m.warp || m.hits);
}
const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);
/** The draft differs from what the fight plays. */
export function isDirty(key: string) {
  const d = moveOf(state, key),
    l = moveOf(state.live, key);
  return d.speed !== l.speed || !same(d.warp, l.warp) || !same(d.hits, l.hits);
}

export const setDraftSpeed = (key: string, v: number) =>
  debug.set({ speed: put(state.speed, key, speedOn(v) ? v : undefined) });
export const setDraftCurve = (key: string, points: Warp["points"]) =>
  debug.set({ warp: put(state.warp, key, { points }) });
export const setDraftHits = (key: string, hits: Hit[]) =>
  debug.set({
    hits: put(
      state.hits,
      key,
      hits.length ? [...hits].sort((a, b) => a.f - b.f) : undefined,
    ),
  });
export const flattenDraft = (key: string) =>
  debug.set({
    speed: put(state.speed, key, undefined),
    warp: put(state.warp, key, undefined),
  });
/** A set move opens on what is set; one never set keeps its draft. */
export function openDraft(key: string) {
  if (isSet(key)) debug.set(withMove(state, key, moveOf(state.live, key)));
}
/** Hand the move's draft to the fight. */
export function commitDraft(key: string) {
  const m = moveOf(state, key);
  debug.set({ live: withMove(state.live, key, m) });
  return m;
}
export const resetDebug = () =>
  debug.set({ ...emptyRhythm(), live: emptyRhythm(), brightness: 1 });

function tempoOf(rhythm: () => Rhythm): Tempo {
  const stepsOf = (key: string) => steps(rhythm().warp[key], clipFrames(key)),
    speed = (key: string) => rhythm().speed[key] || 1;
  return {
    stretch: (key) => stepsLength(stepsOf(key)) / speed(key),
    frac: (key, k) => stepsK(stepsOf(key), k),
    inv: (key, frac) => stepsInv(stepsOf(key), frac),
    rate: (key, frac) => speed(key) * stepsSpeed(stepsOf(key), frac),
  };
}
/** What the fight plays. */
export const liveTempo = tempoOf(() => state.live);
/** What the panel previews. */
export const draftTempo = tempoOf(() => state);
/** How long the move's draft plays (s). */
export const draftSeconds = (key: string) =>
  (state.lengths[baseClip(key)] ?? 0) * draftTempo.stretch(key);

/** Game time through a move's set timing, its clip played over len seconds; null when timed as made. */
export function liveClock(key: string, len: number) {
  const m = moveOf(state.live, key);
  if ((!m.speed && !m.warp) || len <= 0) return null;
  return (t: number) => {
    const now = len * liveTempo.stretch(key);
    return t >= len
      ? t - len + now
      : liveTempo.inv(key, Math.max(0, t) / len) * now;
  };
}
export const liveHits = (key: string) => moveOf(state.live, key).hits;
/** Game time at which the move reaches a clip frame. */
export function frameTime(key: string, len: number, f: number) {
  const t = (f / clipFrames(key)) * len;
  return liveClock(key, len)?.(t) ?? t;
}
