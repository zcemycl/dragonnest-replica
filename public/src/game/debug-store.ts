import {
  DEBUG_STORAGE_KEY,
  FIRST_TAB,
  HIT_EFFECTS,
  NEW_HIT_SHAPE,
  WINDOWS,
} from "@/constants";
import type {
  DebugState,
  Hit,
  PersistedDebug,
  Rhythm,
  WindowId,
} from "@/types";
import { effectOf } from "./effects";

const PERSISTED = [
  "speed",
  "warp",
  "hits",
  "effects",
  "live",
  "bodies",
  "windows",
  "brightness",
] as const satisfies readonly (keyof PersistedDebug)[];

export const emptyRhythm = (): Rhythm => ({ speed: {}, warp: {} });
export const firstWindows = () =>
  Object.fromEntries(
    Object.entries(WINDOWS).map(([id, { x, y, shut }]) => [id, { x, y, shut }]),
  ) as DebugState["windows"];

function readRhythm(v: Partial<Rhythm> | undefined): Rhythm {
  const warp = Object.fromEntries(
    Object.entries(v?.warp ?? {}).filter(([, w]) => Array.isArray(w?.points)), // older saves kept cuts
  );
  return { speed: v?.speed ?? {}, warp };
}

type OldHit = Partial<Hit> & { r?: number; ahead?: number };
/** Older saves had no effect, only speeds; the oldest gave a hit a radius ahead of the hero: a standing capsule there. */
function readHits(v: Record<string, OldHit[]> | undefined) {
  return Object.fromEntries(
    Object.entries(v ?? {}).map(([key, hits]) => [
      key,
      hits.map(
        ({
          f = 0,
          dmg = 60,
          launch = 0,
          push = 0,
          effect,
          shape,
          on = shape ? "right" : "body",
          r,
          ahead,
        }): Hit => ({
          f,
          dmg,
          ...(effect
            ? { effect, launch, push }
            : HIT_EFFECTS[effectOf(launch, push)].made),
          on,
          shape:
            shape ??
            (r === undefined
              ? NEW_HIT_SHAPE
              : {
                  kind: "capsule",
                  at: [0, 1, ahead ?? 0],
                  size: [r, 2 + 2 * r, 0],
                  yaw: 0,
                  pitch: 0,
                }),
        }),
      ),
    ]),
  );
}

type Saved = Partial<PersistedDebug> & {
  live?: Rhythm & { hits?: Record<string, OldHit[]> };
};
function load(): PersistedDebug {
  try {
    const v = JSON.parse(
      localStorage.getItem(DEBUG_STORAGE_KEY) ?? "{}",
    ) as Saved;
    return {
      ...readRhythm(v),
      live: readRhythm(v.live),
      hits: readHits(v.live?.hits ?? (v.hits as Record<string, OldHit[]>)),
      effects: v.effects ?? {},
      bodies: v.bodies ?? {},
      windows: { ...firstWindows(), ...v.windows },
      brightness: v.brightness ?? 1,
    };
  } catch {
    return {
      ...emptyRhythm(),
      live: emptyRhythm(),
      hits: {},
      effects: {},
      bodies: {},
      windows: firstWindows(),
      brightness: 1,
    };
  }
}

let state: DebugState = {
  open: false,
  xray: true,
  monstersMove: false,
  clips: [],
  lengths: {},
  made: {},
  current: "",
  at: 0,
  paused: false,
  pick: null,
  moveTab: FIRST_TAB,
  collideTab: "attack",
  body: "grunt",
  focus: null,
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

export function put<T>(rec: Record<string, T>, key: string, v: T | undefined) {
  const next = { ...rec };
  if (v === undefined) delete next[key];
  else next[key] = v;
  return next;
}

export const moveWindow = (id: WindowId, x: number, y: number) =>
  debug.set({
    windows: { ...state.windows, [id]: { ...state.windows[id], x, y } },
  });
export const foldWindow = (id: WindowId) =>
  debug.set({
    windows: {
      ...state.windows,
      [id]: { ...state.windows[id], shut: !state.windows[id].shut },
    },
  });
