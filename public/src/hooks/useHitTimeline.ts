import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { GRAPH, HIT_TYPE_LIST, TIMELINE } from "@/constants";
import { debug, hitAt, hitsOf, newHit, setHits } from "@/game";
import { useDebugPanel } from "./useDebugPanel";

const { w, pad } = GRAPH,
  innerW = w - pad.l - pad.r;

/**
 * The hit timeline's frame scale, a lane per type of hit, and marks: click a free frame in a lane to mark a hit there, drag a mark to move it or its bar to
 * end it sooner or later, double-click or right-click to remove it. The hero holds the frame being marked, so the pose shows where the hit lands.
 */
export function useHitTimeline(key: string, n: number) {
  const { game } = useDebugPanel(),
    ref = useRef<SVGSVGElement>(null),
    [drag, setDrag] = useState<{ i: number; end: "f" | "to" } | null>(null);
  const x = (f: number) => pad.l + (f / n) * innerW;
  const frameAt = (e: MouseEvent) => {
    const b = ref.current!.getBoundingClientRect(),
      px = (e.clientX - b.left) * (w / b.width); // it scales to the window's width
    return Math.min(n, Math.max(0, Math.round(((px - pad.l) / innerW) * n)));
  };
  const laneAt = (e: MouseEvent) => {
    const b = ref.current!.getBoundingClientRect(),
      i = ((e.clientY - b.top) * (w / b.width) - TIMELINE.top) / TIMELINE.lane;
    return HIT_TYPE_LIST[Math.min(2, Math.max(0, Math.floor(i)))];
  };
  const hitUnder = (e: MouseEvent) => {
    const f = frameAt(e),
      type = laneAt(e);
    return hitsOf(key).findIndex((h) => h.f === f && h.type === type);
  };
  const show = (f: number) => game.debugTools.scrub(Math.min(1, f / n));
  const grab = (i: number, e: PointerEvent, end: "f" | "to" = "f") => {
    debug.set({ focus: `hit:${i}` });
    setDrag({ i, end });
    ref.current?.setPointerCapture(e.pointerId);
    show(hitsOf(key)[i]?.[end] ?? 0);
  };
  const remove = (i: number) => {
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
    setHits(key, [...hits, newHit(key, frameAt(e), laneAt(e))]);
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
      onPointerUp: () => setDrag(null),
      // a grabbed mark hands the pointer to the timeline, so its double-click lands here
      onDoubleClick: (e: MouseEvent) => {
        const i = hitUnder(e);
        if (i >= 0) remove(i);
      },
    },
  };
}
