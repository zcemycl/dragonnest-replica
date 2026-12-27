import {
  DEBUG_STORAGE_KEY,
  HIT_EFFECTS,
  MADE_HITS,
  MADE_IFRAMES,
  MADE_RHYTHM,
  MADE_RIDES,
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
import { aimCross, readHits, type OldHits } from "./old-hits";
import { same } from "./same";

type Hits = Tuning["hits"];
/** Older saves: hits and bodies worked at once, a move's own damage could take an effect, attacks 1-3 had one radius. */
type Saved = Partial<Omit<PersistedDebug, "live">> & {
  live?: Partial<Tuning>;
  rev?: number;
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

const byFrame = (hits: readonly Hit[] | undefined) =>
  hits && [...hits].sort((a, b) => a.f - b.f);
const without = <T>(
  set: Record<string, T>,
  made: (key: string) => T | undefined,
  as: (v: T | undefined) => unknown = (v) => v,
) =>
  Object.fromEntries(
    Object.entries(set).filter(([k, v]) => !same(as(v), as(made(k)))),
  );
/** Without what has since become how the move is made, so a later change to that reaches this browser too. */
const changesOf = (t: Tuning): Tuning => ({
  ...t,
  speed: without(t.speed, (k) => MADE_RHYTHM.speed[k] ?? 1),
  warp: without(t.warp, (k) => MADE_RHYTHM.warp[k]),
  rides: without(t.rides, (k) => MADE_RIDES[k]),
  hits: without(t.hits, (k) => MADE_HITS[k], byFrame),
  iframes: without(t.iframes, (k) => MADE_IFRAMES[k]),
});

function read(v: Saved): PersistedDebug {
  const before = oldHits(v),
    draft = (v.hits ?? {}) as OldHits,
    set = (v.live?.hits ?? draft) as OldHits,
    hitsIn = (saved: OldHits) => {
      const hits = { ...before, ...readHits(saved, !v.rides) };
      return v.rev ? hits : aimCross(hits);
    },
    bodies: Tuning["bodies"] = { ...v.bodies };
  if (v.bodies?.hero) {
    const { weapon: _, ...hero } = v.bodies.hero;
    bodies.hero = hero;
  }
  return {
    ...changesOf({
      ...readRhythm(v),
      rides: v.rides ?? {},
      hits: hitsIn(draft),
      iframes: v.iframes ?? {},
      bodies,
    }),
    live: changesOf({
      ...readRhythm(v.live),
      rides: v.live?.rides ?? {},
      hits: hitsIn(set),
      iframes: v.live?.iframes ?? {},
      bodies: v.live?.bodies ?? bodies,
    }),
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
