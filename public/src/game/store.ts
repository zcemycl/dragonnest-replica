import { useSyncExternalStore } from "react";
import type { FightMode } from "@/types";
import type { ClassId } from "./types";
import { CLASSES } from "./classes";

export type Phase = "select" | "splash" | "play" | "clear" | "defeat";

export interface Hud {
  phase: Phase;
  paused: boolean;
  muted: boolean;
  classId: ClassId;
  /** True after a lobby hero is clicked; skills stay hidden until then. */
  picked: boolean;
  arena: number;
  /** Normal, or Abyss (twice the foes). Kept for retry and the next arena. */
  fight: FightMode;
  level: number;
  hp: number;
  maxHp: number;
  cds: number[];
  /** Skills that would not connect from where the hero is now. */
  blocked: boolean[];
  /** Parries left on the ward buff (0: none). */
  ward: number;
  /** Arrows left in the Sniper Stand (0: not in it). */
  arrows: number;
  /** Which twelve skills the bar shows; Z flips it. */
  page: number;
  combo: number;
  bestCombo: number;
  kills: number;
  damage: number;
  time: number;
  wave: number;
  waves: number;
  foes: number;
  boss: { name: string; hp: number; max: number } | null;
  notice: { id: number; text: string; sub: string } | null;
  hurt: number;
  locked: boolean;
  /** Mouse speed, 1 to MOUSE_MAX, and a count of changes made so the readout knows when to show. */
  mouse: number;
  mouseNote: number;
  /** Volume sliders of the pause menu, 0 to 100. */
  volumes: Volumes;
  /** Skill preview: no foes and a free camera; pace is its slow motion (0 stops the animation). */
  practice: boolean;
  /** Scene preview: the arena and its monsters seen in first person, nothing to fight. */
  scene: boolean;
  /** Whether the scene preview's monsters attack you; nobody loses health. */
  sceneAttack: boolean;
  /** Scene preview: seen from behind rather than through the eyes. */
  sceneThird: boolean;
  /** Scene preview: the X-ray view from above. */
  sceneMap: boolean;
  /** Scene preview's map: whether what you cannot see is removed. */
  sceneCull: boolean;
  pace: number;
  /** Debug mode: nobody's health changes, no cooldowns, and the debug panel (\`) tunes the hero's animation. */
  debug: boolean;
  /** The costume picked on the ready stage (a Costume id); kept between visits. */
  costume: string;
  /** A touch screen (or ?touch in the address): on-screen controls instead of keyboard and mouse. */
  touch: boolean;
  /** Arena, preview or debug load, 0 to 1, while the splash gate is up. */
  load: number;
}

export const MOUSE_MAX = 20;
const MOUSE_DEFAULT = 8,
  MOUSE_KEY = "awakening-arena.mouse";
const validMouse = (n: number) =>
  Math.min(MOUSE_MAX, Math.max(1, Math.round(n)));
/** Storage can be blocked by the browser; the setting then lasts until the page closes. */
function savedMouse() {
  try {
    const n = Number(localStorage.getItem(MOUSE_KEY));
    return n ? validMouse(n) : MOUSE_DEFAULT;
  } catch {
    return MOUSE_DEFAULT;
  }
}

export type VolumeKind = "music" | "hero" | "foe";
export type Volumes = Record<VolumeKind, number>;
const VOLUME_KEY = "awakening-arena.volumes";
function savedVolumes(): Volumes {
  const full = { music: 100, hero: 100, foe: 100 };
  try {
    return {
      ...full,
      ...JSON.parse(localStorage.getItem(VOLUME_KEY) ?? "{}"),
    };
  } catch {
    return full;
  }
}

function isTouch() {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("touch")) return q.get("touch") !== "0";
    return matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

/** The last sound switch, character, arena and difficulty, kept between visits. */
const PICKS = ["muted", "classId", "arena", "fight"] as const;
type Picks = Partial<Pick<Hud, (typeof PICKS)[number]>>;
const PICKS_KEY = "awakening-arena.picks";
function savedPicks(): Picks {
  try {
    const v = JSON.parse(localStorage.getItem(PICKS_KEY) ?? "{}") as Picks,
      kept: Picks = {};
    if (typeof v.muted === "boolean") kept.muted = v.muted;
    if (CLASSES.some((c) => c.id === v.classId)) kept.classId = v.classId;
    if (Number.isInteger(v.arena) && v.arena! >= 0) kept.arena = v.arena;
    if (v.fight === "normal" || v.fight === "abyss") kept.fight = v.fight;
    return kept;
  } catch {
    return {};
  }
}
function savePicks() {
  try {
    const kept = Object.fromEntries(PICKS.map((k) => [k, state[k]]));
    localStorage.setItem(PICKS_KEY, JSON.stringify(kept));
  } catch {
    /* not saved */
  }
}
const picks = savedPicks();

let state: Hud = {
  phase: "select",
  paused: false,
  muted: false,
  classId: "cleric",
  picked: false,
  arena: 0,
  fight: "normal",
  level: 0,
  hp: 1000,
  maxHp: 1000,
  ward: 0,
  arrows: 0,
  cds: [],
  blocked: [],
  page: 0,
  combo: 0,
  bestCombo: 0,
  kills: 0,
  damage: 0,
  time: 0,
  wave: 0,
  waves: 4,
  foes: 0,
  boss: null,
  notice: null,
  hurt: 0,
  locked: false,
  mouse: savedMouse(),
  mouseNote: 0,
  volumes: savedVolumes(),
  practice: false,
  scene: false,
  sceneAttack: false,
  sceneThird: false,
  sceneMap: false,
  sceneCull: true,
  pace: 1,
  debug: false,
  costume: "",
  touch: isTouch(),
  load: 0,
  ...picks,
};
// a returning player finds their character already chosen
state.picked = picks.classId !== undefined;
const subs = new Set<() => void>();

const COSTUME_KEY = "awakening-arena.costume";
function savedCostume() {
  try {
    return localStorage.getItem(COSTUME_KEY) ?? "";
  } catch {
    return "";
  }
}
export function setCostume(id: string) {
  hud.set({ costume: id });
  try {
    localStorage.setItem(COSTUME_KEY, id);
  } catch {
    /* not saved */
  }
}
state = { ...state, costume: savedCostume() };

export const hud = {
  get: () => state,
  set(patch: Partial<Hud>) {
    const changed = PICKS.some((k) => k in patch && patch[k] !== state[k]);
    state = { ...state, ...patch };
    // picking the default character is a choice too
    if (changed || patch.picked) savePicks();
    subs.forEach((f) => f());
  },
};

export function setMouse(n: number) {
  const mouse = validMouse(n);
  hud.set({ mouse, mouseNote: state.mouseNote + 1 });
  try {
    localStorage.setItem(MOUSE_KEY, String(mouse));
  } catch {
    /* not saved */
  }
}

export function saveVolume(kind: VolumeKind, n: number) {
  const volumes = { ...state.volumes, [kind]: n };
  hud.set({ volumes });
  try {
    localStorage.setItem(VOLUME_KEY, JSON.stringify(volumes));
  } catch {
    /* not saved */
  }
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const useHud = <T>(pick: (s: Hud) => T): T =>
  useSyncExternalStore(subscribe, () => pick(state));
