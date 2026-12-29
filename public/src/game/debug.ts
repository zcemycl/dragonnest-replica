import { CLIP_FPS, MADE_RHYTHM } from "@/constants";
import type { BodyKind, Rhythm, Span, Tempo, Warp } from "@/types";
import { emptyTuning, firstWindows } from "./debug-saves";
import { debug, put } from "./debug-store";
import { baseClip, steps, stepsAfter, stepsLength, stepsSpeed } from "./rhythm";
import { same } from "./same";

const state = () => debug.get();

export const clipFrames = (key: string) =>
  Math.max(1, Math.round((state().lengths[baseClip(key)] ?? 1) * CLIP_FPS));

/** A move's speed and curve in a rhythm that holds only changes: its own, or as made. */
const speedIn = (r: Rhythm, key: string) =>
  r.speed[key] ?? MADE_RHYTHM.speed[key] ?? 1;
const curveIn = (r: Rhythm, key: string): Warp | undefined =>
  r.warp[key] ?? MADE_RHYTHM.warp[key];
const bends = (w: Warp | undefined) => !!w?.points.some(([, v]) => v !== 1);

/** A move's whole timing in a rhythm that holds only changes. */
export const timingIn = (r: Rhythm, key: string) => {
  const w = curveIn(r, key);
  return { speed: speedIn(r, key), curve: w && bends(w) ? w.points : [] };
};

interface MoveSettings {
  speed?: number;
  warp?: Warp;
}
/** One move's timing with the parts that are as made left out. */
function moveOf(r: Rhythm, key: string): MoveSettings {
  const speed = speedIn(r, key),
    warp = curveIn(r, key),
    made = MADE_RHYTHM.warp[key],
    asMade = bends(warp) || bends(made) ? same(warp, made) : true;
  return {
    speed: speed === speedIn(MADE_RHYTHM, key) ? undefined : speed,
    warp: asMade ? undefined : warp,
  };
}
const withMove = (r: Rhythm, key: string, m: MoveSettings): Rhythm => ({
  speed: put(r.speed, key, m.speed),
  warp: put(r.warp, key, m.warp),
});

/** The fight plays the move differently from how it was made. */
export function isSet(key: string) {
  const m = moveOf(state().live, key);
  return !!(
    m.speed ||
    m.warp ||
    state().live.hits[key] ||
    state().live.iframes[key] ||
    state().live.aerial[key] !== undefined ||
    state().live.rides[key]
  );
}
/** The draft timing, hits (with i-frames) or body differs from what the fight plays. */
export const areHitsDirty = (key: string) =>
  !same(state().hits[key], state().live.hits[key]) ||
  !same(state().iframes[key], state().live.iframes[key]) ||
  state().aerial[key] !== state().live.aerial[key] ||
  state().rides[key] !== state().live.rides[key];
export const isBodyDirty = (kind: BodyKind) =>
  !same(state().bodies[kind], state().live.bodies[kind]);
export function isTimingDirty(key: string) {
  const d = moveOf(state(), key),
    l = moveOf(state().live, key);
  return d.speed !== l.speed || !same(d.warp, l.warp);
}

export const draftSpeed = (key: string) => speedIn(state(), key);
export const draftCurve = (key: string) => curveIn(state(), key);
/** The move was made with a rhythm of its own, not ×1 throughout. */
export const hasMadeRhythm = (key: string) =>
  key in MADE_RHYTHM.speed || key in MADE_RHYTHM.warp;
export const setDraftSpeed = (key: string, v: number) =>
  debug.set({
    speed: put(
      state().speed,
      key,
      v === speedIn(MADE_RHYTHM, key) ? undefined : v,
    ),
  });
export const setDraftCurve = (key: string, points: Warp["points"]) =>
  debug.set({ warp: put(state().warp, key, { points }) });
/** ×1 throughout, whatever the move was made with. */
export const flattenDraft = (key: string) =>
  debug.set(
    withMove(
      state(),
      key,
      moveOf({ speed: { [key]: 1 }, warp: { [key]: { points: [] } } }, key),
    ),
  );
/** The draft timing differs from how the move was made. */
export function timingChanged(key: string) {
  const { speed, warp } = moveOf(state(), key);
  return speed !== undefined || !!warp;
}
export const resetTiming = (key: string) =>
  debug.set(withMove(state(), key, {}));
/** A set move opens on what is set; one never set keeps its draft. */
export function openDraft(key: string) {
  const s = state();
  if (moveOf(s.live, key).speed || moveOf(s.live, key).warp)
    debug.set(withMove(s, key, moveOf(s.live, key)));
}
/** Hand the draft to the fight: a move's timing, its hits, or a body. */
export function setTiming(key: string) {
  const s = state();
  debug.set({ live: { ...s.live, ...withMove(s.live, key, moveOf(s, key)) } });
}
export function setHitsLive(key: string) {
  const { live, hits, iframes, rides, aerial } = state();
  debug.set({
    live: {
      ...live,
      hits: put(live.hits, key, hits[key]),
      iframes: put(live.iframes, key, iframes[key]),
      aerial: put(live.aerial, key, aerial[key]),
      rides: put(live.rides, key, rides[key]),
    },
  });
}
export function setBodyLive(kind: BodyKind) {
  const { live, bodies } = state();
  debug.set({
    live: { ...live, bodies: { ...live.bodies, [kind]: bodies[kind] } },
  });
}
export const resetDebug = () =>
  debug.set({
    ...emptyTuning(),
    live: emptyTuning(),
    others: {},
    windows: firstWindows(),
    brightness: 1,
  });

/** The picked move plays its draft, so what is edited is what plays; every other move plays what is set. */
const rhythmOf = (key: string): Rhythm =>
  state().pick?.[1] === key ? state() : state().live;
const stepsOf = (key: string) =>
  steps(curveIn(rhythmOf(key), key), clipFrames(key));
const madeSeconds = (key: string) =>
  state().made[key] ?? state().lengths[baseClip(key)] ?? 0;
const speedOf = (key: string) => speedIn(rhythmOf(key), key);

export const tempo: Tempo = {
  rate: (key, frac) => speedOf(key) * stepsSpeed(stepsOf(key), frac),
  after: (key, frac, d) => {
    const speed = speedOf(key),
      to = stepsAfter(stepsOf(key), frac, d * speed);
    return to <= 1 ? to : 1 + (to - 1) / speed;
  },
};
/** How long part of the move lasts (s), its frames f to `to`. */
export function secondsOf(key: string, { f, to }: Span) {
  const n = clipFrames(key),
    part = stepsOf(key)
      .map(([a, b, v]) => [Math.max(a, f / n), Math.min(b, to / n), v] as const)
      .filter(([a, b]) => b > a);
  return (madeSeconds(key) * stepsLength(part)) / speedOf(key);
}
/** How long the move plays (s): the time the game gives it, through its timing. */
export const playedSeconds = (key: string) =>
  (madeSeconds(key) * stepsLength(stepsOf(key))) / speedOf(key);
