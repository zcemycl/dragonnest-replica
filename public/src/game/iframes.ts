import { madeIFramesOf } from "@/constants";
import type { Span } from "@/types";
import { debug, put } from "./debug-store";
import { same } from "./same";

const NONE: readonly Span[] = [];
/** Clip places are stepped, not exact (frames). */
const SLACK = 0.05;

/** The i-frames a move is made with, for the class in play. */
export const madeIFrames = (key: string) =>
  madeIFramesOf(debug.get().classId, key) ?? NONE;
/** The move's i-frames in the Collision window: its draft, or as made. */
export const iframesOf = (key: string) =>
  debug.get().iframes[key] ?? madeIFrames(key);
/** The i-frames a move has in the fight: as hitsInPlay. */
export const iframesInPlay = (key: string) =>
  debug.get().pick?.[1] === key
    ? iframesOf(key)
    : (debug.get().live.iframes[key] ?? madeIFrames(key));

export const setIFrames = (key: string, spans: readonly Span[]) =>
  debug.set({
    iframes: put(
      debug.get().iframes,
      key,
      same(spans, madeIFrames(key)) ? undefined : spans,
    ),
  });

export const within = (spans: readonly Span[], frame: number) =>
  spans.some(({ f, to }) => frame >= f - SLACK && frame <= to + SLACK);
