import { useRef, type MouseEvent, type PointerEvent } from "react";
import { IFRAME } from "@/constants";
import { debug, iframesOf, setIFrames } from "@/game";
import type { Span } from "@/types";
import { useDebugPanel } from "./useDebugPanel";
import { useTimelineScale } from "./useTimelineScale";

interface Drag {
  i: number;
  part: "f" | "to" | "all";
  /** The frame it was grabbed at, and the i-frames it had then. */
  at: number;
  was: Span;
  moved: boolean;
}

/** The i-frame lane: press a free frame and drag to mark a stretch, drag it to move it or an end to change it, double-click or right-click to remove it. */
export function useIFrameLane(key: string, n: number) {
  const { game } = useDebugPanel(),
    { x, frameAt } = useTimelineScale(n),
    drag = useRef<Drag | null>(null);
  const show = (f: number) => game.debugTools.scrub(Math.min(1, f / n));
  const under = (f: number) =>
    iframesOf(key).findIndex((s) => f >= s.f && f <= s.to);
  const remove = (i: number) => {
    setIFrames(
      key,
      iframesOf(key).filter((_, j) => j !== i),
    );
    debug.set({ focus: null });
  };
  const onPointerDown = (e: PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    const at = frameAt(e),
      spans = iframesOf(key),
      hit = under(at);
    if (e.button === 2 && hit >= 0) return remove(hit);
    if (e.button !== 0) return;
    const i = hit < 0 ? spans.length : hit,
      f = Math.min(at, n - 1),
      was = spans[hit] ?? { f, to: Math.min(n, f + IFRAME.frames) };
    if (hit < 0) setIFrames(key, [...spans, was]);
    const part = at === was.f ? "f" : at === was.to ? "to" : "all";
    debug.set({ focus: `iframe:${i}` });
    drag.current = { i, part: hit < 0 ? "to" : part, at, was, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    show(at);
  };
  const onPointerMove = (e: PointerEvent<SVGGElement>) => {
    if (!drag.current) return;
    const { i, part, at, was } = drag.current,
      f = frameAt(e),
      by = Math.min(n - was.to, Math.max(-was.f, f - at)),
      next = {
        f: { ...was, f: Math.min(f, was.to - 1) },
        to: { ...was, to: Math.max(f, was.f + 1) },
        all: { f: was.f + by, to: was.to + by },
      }[part],
      now = iframesOf(key);
    drag.current.moved ||= f !== at;
    if (!drag.current.moved) return;
    setIFrames(
      key,
      now.map((s, j) => (j === i ? next : s)),
    );
    show(part === "to" ? next.to : next.f);
  };
  return {
    x,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: PointerEvent<SVGGElement>) => {
        onPointerMove(e); // a quick drag can come as its end alone
        drag.current = null;
      },
      onDoubleClick: (e: MouseEvent<SVGGElement>) => {
        e.stopPropagation();
        const i = under(frameAt(e));
        if (i >= 0) remove(i);
      },
    },
  };
}
