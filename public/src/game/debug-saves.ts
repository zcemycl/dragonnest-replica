import {
  ARCHER,
  DEBUG_STORAGE_KEY,
  HIT_EFFECTS,
  MADE_HITS,
  WINDOWS,
} from "@/constants";
import type {
  BodyDef,
  ClassId,
  ClassTuning,
  DebugState,
  Hit,
  HitEffect,
  MoveTuning,
  PersistedDebug,
  Rhythm,
  Tuning,
} from "@/types";
import { changesOf } from "./debug-changes";
import { aimCross, readHits, type OldHits } from "./old-hits";

type Hits = Tuning["hits"];
/** Older saves: hits and bodies worked at once, a move's own damage could take an effect, attacks 1-3 had one radius. */
type Saved = Partial<Omit<PersistedDebug, "live">> & {
  live?: Partial<Tuning>;
  rev?: number;
  effects?: Record<string, HitEffect>;
  bodies?: { hero?: BodyDef & { weapon?: number } };
};
const OLD_SWING = { radius: 0.45, moves: ["Combo1", "Combo2", "Combo3"] };

const noMoves = (): MoveTuning => ({
  speed: {},
  warp: {},
  rides: {},
  hits: {},
  iframes: {},
  aerial: {},
});
export const emptyTuning = (): Tuning => ({ ...noMoves(), bodies: {} });
export const emptyClass = (): ClassTuning => ({
  ...noMoves(),
  live: noMoves(),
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

/** A saved list from before 2 lacks what its move's code now reads off the table: the cue hits and the debuff. */
function upTo2(hits: Hits): Hits {
  return Object.fromEntries(
    Object.entries(hits).map(([key, set]) => {
      const made = MADE_HITS[key] ?? [],
        cues = made.filter((h) => h.cue && !set.some((s) => s.cue === h.cue)),
        debuff = made.find((h) => h.debuff)?.debuff;
      return [
        key,
        [...cues, ...(debuff ? set.map((h) => ({ debuff, ...h })) : set)],
      ];
    }),
  );
}

/** Not the Cleric's alone: a clip move of another's, or one of her own skills. */
const hers = (key: string) =>
  key.includes("@")
    ? ARCHER.skills.some((s) => key.endsWith(`@${s.name}`))
    : !/^(Combo|Kick|Guard|Parry)/.test(key);
const herPart = (t: MoveTuning): MoveTuning => {
  const part = <T>(r: Record<string, T>) =>
    Object.fromEntries(Object.entries(r).filter(([k]) => hers(k)));
  const { Dodge: _, ...iframes } = part(t.iframes); // her cartwheel has its own
  return {
    speed: part(t.speed),
    warp: part(t.warp),
    rides: part(t.rides),
    hits: part(t.hits),
    iframes,
    aerial: part(t.aerial),
  };
};
/**
 * The other classes' settings. A save from before each had its own gave both the same ones, so she starts from them:
 * what she plays stays as it was.
 */
function othersIn(
  v: Saved,
  top: ClassTuning,
): Partial<Record<ClassId, ClassTuning>> {
  if (!v.others)
    return { archer: { ...herPart(top), live: herPart(top.live) } };
  return Object.fromEntries(
    Object.entries(v.others).map(([key, c]) => {
      const id = key as ClassId;
      // a save from before a kind of setting has nothing for it
      const all = (t: MoveTuning) => changesOf({ ...noMoves(), ...t }, id);
      return [id, { ...all(c), live: all(c.live) }];
    }),
  );
}

function read(v: Saved): PersistedDebug {
  const classId = v.classId ?? "cleric",
    before = oldHits(v),
    draft = (v.hits ?? {}) as OldHits,
    set = (v.live?.hits ?? draft) as OldHits,
    hitsIn = (saved: OldHits) => {
      let hits: Hits = { ...before, ...readHits(saved, !v.rides) };
      if (!v.rev) hits = aimCross(hits);
      return (v.rev ?? 0) < 2 ? upTo2(hits) : hits;
    },
    bodies: Tuning["bodies"] = { ...v.bodies };
  if (v.bodies?.hero) {
    const { weapon: _, ...hero } = v.bodies.hero;
    bodies.hero = hero;
  }
  const { bodies: _b, ...draftMoves } = changesOf(
      {
        ...readRhythm(v),
        rides: v.rides ?? {},
        hits: hitsIn(draft),
        iframes: v.iframes ?? {},
        aerial: v.aerial ?? {},
        bodies,
      },
      classId,
    ),
    live = changesOf(
      {
        ...readRhythm(v.live),
        rides: v.live?.rides ?? {},
        hits: hitsIn(set),
        iframes: v.live?.iframes ?? {},
        aerial: v.live?.aerial ?? {},
        bodies: v.live?.bodies ?? bodies,
      },
      classId,
    ),
    { bodies: _l, ...liveMoves } = live;
  return {
    ...draftMoves,
    bodies,
    live,
    classId,
    others: othersIn(v, { ...draftMoves, live: liveMoves }),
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
