import { DEBUG_STORAGE_KEY, FIRST_TAB } from "@/constants";
import type { DebugState, PersistedDebug, WindowId } from "@/types";
import { loadDebug } from "./debug-saves";

const PERSISTED = [
  "speed",
  "warp",
  "rides",
  "hits",
  "iframes",
  "live",
  "bodies",
  "windows",
  "brightness",
] as const satisfies readonly (keyof PersistedDebug)[];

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
  him: "0,0",
  pick: null,
  moveTab: FIRST_TAB,
  collideTab: "attack",
  body: "grunt",
  focus: null,
  ...loadDebug(),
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

export const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);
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
