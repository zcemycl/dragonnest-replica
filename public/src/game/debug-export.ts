import { BODIES, BODY_NAMES } from "@/constants";
import type {
  BodyDef,
  BodyKind,
  FoeMove,
  MoveGroup,
  MoveSetup,
  Tuning,
} from "@/types";
import {
  areHitsDirty,
  clipFrames,
  isBodyDirty,
  isSet,
  isTimingDirty,
  timingIn,
} from "./debug";
import { debug } from "./debug-store";
import { madeHits, madeRide } from "./hits";
import { madeAerial } from "./aerial";
import { madeIFrames } from "./iframes";

const LINE = 150;

/** JSON with whatever fits on one line kept on it. */
function tidy(v: unknown, pad = ""): string {
  const flat = JSON.stringify(v);
  if (typeof v !== "object" || !v || flat.length + pad.length <= LINE)
    return flat;
  const next = `${pad}  `,
    list = Array.isArray(v),
    parts = list
      ? v.map((x) => next + tidy(x, next))
      : Object.entries(v)
          .filter(([, x]) => x !== undefined)
          .map(([k, x]) => `${next}${JSON.stringify(k)}: ${tidy(x, next)}`);
  return `${list ? "[" : "{"}\n${parts.join(",\n")}\n${pad}${list ? "]" : "}"}`;
}

/** Everything about a move, with what is as made written out too. */
const setup = (t: Tuning, key: string): MoveSetup => ({
  ...timingIn(t, key),
  hitsWith: t.rides[key] ?? madeRide(key),
  hits: t.hits[key] ?? madeHits(key),
  iFrames: t.iframes[key] ?? madeIFrames(key),
  aerial: t.aerial[key] ?? madeAerial(key),
});
function body(t: Tuning, kind: BodyKind): BodyDef {
  const def = t.bodies[kind] ?? BODIES[kind],
    attacks =
      def.attacks &&
      Object.fromEntries(
        Object.entries(def.attacks).map(([m, d]) => [
          m,
          {
            ...d,
            stops:
              d.stops ?? BODIES[kind].attacks?.[m as FoeMove]?.stops ?? false,
          },
        ]),
      );
  return { ...def, attacks };
}

const isMoveDirty = (key: string) => isTimingDirty(key) || areHitsDirty(key);
const namesOf = (groups: readonly MoveGroup[]) => {
  const names = new Map(
      groups.flatMap(([g, ms]) => ms.map(([n, k]) => [k, `${g}: ${n}`])),
    ),
    s = debug.get();
  for (const t of [s, s.live])
    // whatever else holds a setting
    for (const part of [t.speed, t.warp, t.rides, t.hits, t.iframes, t.aerial])
      for (const k of Object.keys(part)) if (!names.has(k)) names.set(k, k);
  return [...names];
};

/** What was changed in the windows but not Set, by name. */
export const notSet = (groups: readonly MoveGroup[]) => [
  ...namesOf(groups).flatMap(([k, n]) => (isMoveDirty(k) ? n : [])),
  ...BODY_NAMES.flatMap(([n, k]) => (isBodyDirty(k) ? `Body: ${n}` : [])),
];

/** Every move and body as the fight plays them, in full, then what was changed but not Set. */
export function settingsText(groups: readonly MoveGroup[]) {
  const s = debug.get(),
    moves = namesOf(groups);
  return tidy({
    class: s.classId,
    brightness: s.brightness,
    moves: moves.map(([key, move]) => ({
      move,
      key,
      frames: clipFrames(key),
      changed: isSet(key),
      ...setup(s.live, key),
    })),
    bodies: BODY_NAMES.map(([name, kind]) => ({
      name,
      kind,
      changed: !!s.live.bodies[kind],
      ...body(s.live, kind),
    })),
    notSet: {
      moves: moves
        .filter(([key]) => isMoveDirty(key))
        .map(([key, move]) => ({ move, key, ...setup(s, key) })),
      bodies: BODY_NAMES.filter(([, kind]) => isBodyDirty(kind)).map(
        ([name, kind]) => ({ name, kind, ...body(s, kind) }),
      ),
    },
  });
}
