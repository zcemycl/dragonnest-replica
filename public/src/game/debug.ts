import { CLIP_FPS } from "@/constants";
import type { BodyKind, Rhythm, Span, Tempo, Warp } from "@/types";
import { emptyTuning, firstWindows } from "./debug-saves";
import { debug, put, same } from "./debug-store";
import { baseClip, steps, stepsAfter, stepsLength, stepsSpeed } from "./rhythm";

const state = () => debug.get();

export const clipFrames = (key: string) =>
  Math.max(1, Math.round((state().lengths[baseClip(key)] ?? 1) * CLIP_FPS));

const speedOn = (v: number | undefined) => v !== undefined && v !== 1;
const curveOn = (w: Warp | undefined) => !!w?.points.some(([, v]) => v !== 1);

interface MoveSettings {
  speed?: number;
  warp?: Warp;
}
/** One move's timing with unchanged parts left out. */
function moveOf(r: Rhythm, key: string): MoveSettings {
  const speed = r.speed[key],
    warp = r.warp[key];
  return {
    speed: speedOn(speed) ? speed : undefined,
    warp: curveOn(warp) ? warp : undefined,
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
    state().live.iframes[key]
  );
}
/** The draft timing, hits (with i-frames) or body differs from what the fight plays. */
export const areHitsDirty = (key: string) =>
  !same(state().hits[key], state().live.hits[key]) ||
  !same(state().iframes[key], state().live.iframes[key]) ||
  state().rides[key] !== state().live.rides[key];
export const isBodyDirty = (kind: BodyKind) =>
  !same(state().bodies[kind], state().live.bodies[kind]);
export function isTimingDirty(key: string) {
  const d = moveOf(state(), key),
    l = moveOf(state().live, key);
  return d.speed !== l.speed || !same(d.warp, l.warp);
}

export const setDraftSpeed = (key: string, v: number) =>
  debug.set({ speed: put(state().speed, key, speedOn(v) ? v : undefined) });
export const setDraftCurve = (key: string, points: Warp["points"]) =>
  debug.set({ warp: put(state().warp, key, { points }) });
export const flattenDraft = (key: string) =>
  debug.set({
    speed: put(state().speed, key, undefined),
    warp: put(state().warp, key, undefined),
  });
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
  const { live, hits, iframes, rides } = state();
  debug.set({
    live: {
      ...live,
      hits: put(live.hits, key, hits[key]),
      iframes: put(live.iframes, key, iframes[key]),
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
    windows: firstWindows(),
    brightness: 1,
  });

/** The picked move plays its draft, so what is edited is what plays; every other move plays what is set. */
const rhythmOf = (key: string): Rhythm =>
  state().pick?.[1] === key ? state() : state().live;
const stepsOf = (key: string) =>
  steps(rhythmOf(key).warp[key], clipFrames(key));
const madeSeconds = (key: string) =>
  state().made[key] ?? state().lengths[baseClip(key)] ?? 0;
const speedOf = (key: string) => rhythmOf(key).speed[key] || 1;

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
