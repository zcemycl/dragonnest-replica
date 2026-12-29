import { DEBUG_STORAGE_KEY, FIRST_TAB, SAVE_REV } from "@/constants";
import type { ClassId, DebugState, PersistedDebug, WindowId } from "@/types";
import { emptyClass, loadDebug } from "./debug-saves";

const PERSISTED = [
  "speed",
  "warp",
  "rides",
  "hits",
  "iframes",
  "aerial",
  "live",
  "bodies",
  "classId",
  "others",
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
    localStorage.setItem(
      DEBUG_STORAGE_KEY,
      JSON.stringify({ ...kept, rev: SAVE_REV }),
    );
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

/** Each class has move settings of its own: the ones in hand are those of the class in play. */
export function switchClass(id: ClassId) {
  const { classId, others, speed, warp, rides, hits, iframes, aerial, live } =
    state;
  if (id === classId) return;
  const { bodies, ...set } = live,
    mine = { speed, warp, rides, hits, iframes, aerial, live: set },
    next = others[id] ?? emptyClass(),
    kept = { ...others, [classId]: mine };
  delete kept[id];
  debug.set({
    ...next,
    live: { ...next.live, bodies },
    classId: id,
    others: kept,
  });
}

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
