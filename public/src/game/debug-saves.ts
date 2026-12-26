import {
  DEBUG_STORAGE_KEY,
  HIT_EFFECTS,
  MADE_HITS,
  WINDOWS,
} from "@/constants";
import type {
  BodyDef,
  DebugState,
  Hit,
  HitEffect,
  PersistedDebug,
  Rhythm,
  Tuning,
} from "@/types";
import { readHits, type OldHits } from "./old-hits";

type Hits = Tuning["hits"];
/** Older saves: hits and bodies worked at once, a move's own damage could take an effect, attacks 1-3 had one radius. */
type Saved = Partial<Omit<PersistedDebug, "live">> & {
  live?: Partial<Tuning>;
  effects?: Record<string, HitEffect>;
  bodies?: { hero?: BodyDef & { weapon?: number } };
};
const OLD_SWING = { radius: 0.45, moves: ["Combo1", "Combo2", "Combo3"] };

export const emptyTuning = (): Tuning => ({
  speed: {},
  warp: {},
  rides: {},
  hits: {},
  iframes: {},
  bodies: {},
});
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

/** What an old save set beside its hits, as changes to the hits the moves are made with. */
function oldHits({ effects = {}, bodies }: Saved): Hits {
  const out: Record<string, readonly Hit[]> = {},
    change = (key: string, to: (h: Hit) => Hit) => {
      const hits = out[key] ?? MADE_HITS[key];
      if (hits) out[key] = hits.map(to);
    },
    radius = bodies?.hero?.weapon;
  if (radius && radius !== OLD_SWING.radius)
    for (const key of OLD_SWING.moves)
      change(key, (h) => ({
        ...h,
        shape: { ...h.shape, size: [radius, 0, 0] },
      }));
  for (const [key, effect] of Object.entries(effects))
    change(key, (h) => ({
      ...h,
      ...HIT_EFFECTS[effect].made,
      power: undefined,
    }));
  return out;
}

function read(v: Saved): PersistedDebug {
  const before = oldHits(v),
    draft = (v.hits ?? {}) as OldHits,
    set = (v.live?.hits ?? draft) as OldHits,
    bodies: Tuning["bodies"] = { ...v.bodies };
  if (v.bodies?.hero) {
    const { weapon: _, ...hero } = v.bodies.hero;
    bodies.hero = hero;
  }
  return {
    ...readRhythm(v),
    rides: v.rides ?? {},
    hits: { ...before, ...readHits(draft, !v.rides) },
    iframes: v.iframes ?? {},
    bodies,
    live: {
      ...readRhythm(v.live),
      rides: v.live?.rides ?? {},
      hits: { ...before, ...readHits(set, !v.rides) },
      iframes: v.live?.iframes ?? {},
      bodies: v.live?.bodies ?? bodies,
    },
    windows: { ...firstWindows(), ...v.windows },
    brightness: v.brightness ?? 1,
  };
}

export function loadDebug(): PersistedDebug {
  try {
    return read(JSON.parse(localStorage.getItem(DEBUG_STORAGE_KEY) ?? "{}"));
  } catch {
    return read({});
  }
}
