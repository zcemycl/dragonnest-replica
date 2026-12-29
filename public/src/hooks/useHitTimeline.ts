import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { HIT_TYPE_LIST, TIMELINE } from "@/constants";
import { debug, hitAt, hitsOf, newHit, setHits } from "@/game";
import { useDebugPanel } from "./useDebugPanel";
import { useTimelineScale } from "./useTimelineScale";

/**
 * The hit timeline's frame scale, a lane per type of hit, and marks: click a free frame in a lane to mark a hit there, drag a mark to move it or its bar to
 * end it sooner or later, double-click or right-click to remove it; off the lanes, go to a frame. The hero holds the frame being marked, so the pose shows where the hit lands.
 */
export function useHitTimeline(key: string, n: number) {
  const { game } = useDebugPanel(),
    { x, frameAt, heightAt } = useTimelineScale(n),
    ref = useRef<SVGSVGElement>(null),
    [drag, setDrag] = useState<{ i: number; end: "f" | "to" } | null>(null);
  const laneAt = (e: MouseEvent<SVGElement>) =>
    HIT_TYPE_LIST[Math.floor((heightAt(e) - TIMELINE.top) / TIMELINE.lane)];
  const hitUnder = (e: MouseEvent<SVGElement>) => {
    const f = frameAt(e),
      type = laneAt(e);
    return hitsOf(key).findIndex((h) => h.f === f && h.type === type);
  };
  const show = (f: number) => game.debugTools.scrub(Math.min(1, f / n));
  const grab = (i: number, e: PointerEvent, end: "f" | "to" = "f") => {
    debug.set({ focus: `hit:${i}` });
    show(hitsOf(key)[i]?.[end] ?? 0);
    if (hitsOf(key)[i]?.cue) return; // the move says when it lands
    setDrag({ i, end });
    ref.current?.setPointerCapture(e.pointerId);
  };
  const remove = (i: number) => {
    if (hitsOf(key)[i]?.cue) return;
    setHits(
      key,
      hitsOf(key).filter((_, j) => j !== i),
    );
    debug.set({ focus: null });
  };
  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const hits = hitsOf(key),
      at = hitUnder(e);
    if (at >= 0) return grab(at, e);
    const type = laneAt(e);
    if (!type) return show(frameAt(e));
    setHits(key, [...hits, newHit(key, frameAt(e), type)]);
    grab(hits.length, e);
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const hits = hitsOf(key),
      hit = drag ? hits[drag.i] : undefined;
    if (!drag || !hit) return;
    const f = frameAt(e);
    if (f === hit[drag.end]) return;
    const next =
      drag.end === "to"
        ? { ...hit, to: Math.max(f, hit.f + 1) }
        : hitAt(key, hit, f); // the bar goes with its mark
    setHits(
      key,
      hits.map((h, j) => (j === drag.i ? next : h)),
    );
    show(f);
  };
  return {
    ref,
    x,
    grab,
    remove,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: PointerEvent<SVGSVGElement>) => {
        onPointerMove(e); // a quick drag can come as its end alone
        setDrag(null);
      },
      // a grabbed mark hands the pointer to the timeline, so its double-click lands here
      onDoubleClick: (e: MouseEvent<SVGSVGElement>) => {
        const i = hitUnder(e);
        if (i >= 0) remove(i);
      },
    },
  };
}
