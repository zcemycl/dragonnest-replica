import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { GRAPH, NEW_HIT } from "@/constants";
import { debug, hitsOf, setHits } from "@/game";
import { useDebugPanel } from "./useDebugPanel";

const { w, pad } = GRAPH,
  innerW = w - pad.l - pad.r;

/**
 * The hit timeline's frame scale and marks: click a free frame to mark a hit there, drag a mark to move it, double-click
 * or right-click to remove it. The hero holds the frame being marked, so the pose shows where the hit lands.
 */
export function useHitTimeline(key: string, n: number) {
  const { game } = useDebugPanel(),
    ref = useRef<SVGSVGElement>(null),
    [drag, setDrag] = useState<number | null>(null);
  const x = (f: number) => pad.l + (f / n) * innerW;
  const frameAt = (e: MouseEvent) => {
    const b = ref.current!.getBoundingClientRect(),
      px = (e.clientX - b.left) * (w / b.width); // it scales to the window's width
    return Math.min(n, Math.max(0, Math.round(((px - pad.l) / innerW) * n)));
  };
  const show = (f: number) => game.debugTools.scrub(f / n);
  const grab = (i: number, e: PointerEvent) => {
    debug.set({ focus: `hit:${i}` });
    setDrag(i);
    ref.current?.setPointerCapture(e.pointerId);
    show(hitsOf(key)[i]?.f ?? 0);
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
    const f = frameAt(e),
      hits = hitsOf(key),
      at = hits.findIndex((h) => h.f === f);
    if (at >= 0) return grab(at, e);
    setHits(key, [...hits, { ...(hits.at(-1) ?? NEW_HIT), f }]);
    grab(hits.length, e);
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const hits = hitsOf(key),
      hit = drag === null ? undefined : hits[drag];
    if (!hit) return;
    const f = frameAt(e);
    if (f === hit.f) return;
    setHits(
      key,
      hits.map((h, j) => (j === drag ? { ...h, f } : h)),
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
        const i = hitsOf(key).findIndex((h) => h.f === frameAt(e));
        if (i >= 0) remove(i);
      },
    },
  };
}
