import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { GRAPH } from "@/constants";
import { setDraftCurve } from "@/game";
import type { Warp } from "@/types";

const { w, h, pad, lo, hi, minSpeed, maxSpeed } = GRAPH,
  innerW = w - pad.l - pad.r,
  innerH = h - pad.t - pad.b;

/** To 0.05 steps, sticking at ×1. */
function snap(v: number) {
  const r = Math.round(v * 20) / 20;
  return Math.abs(r - 1) < 0.06 ? 1 : r;
}

/** The speed graph's scales and its drag-to-edit points; the end points keep to the first and last frames. */
export function useSpeedGraph(key: string, n: number, points: Warp["points"]) {
  const ref = useRef<SVGSVGElement>(null),
    [drag, setDrag] = useState<number | null>(null),
    [sel, setSel] = useState<number | null>(null);
  const x = (f: number) => pad.l + (f / n) * innerW,
    y = (v: number) =>
      pad.t +
      (1 - (Math.log2(Math.max(minSpeed, v)) - lo) / (hi - lo)) * innerH;
  const read = (e: MouseEvent) => {
    const b = ref.current!.getBoundingClientRect(),
      scale = w / b.width, // the graph scales to the panel's width
      px = (e.clientX - b.left) * scale,
      py = (e.clientY - b.top) * scale,
      f = Math.round(((px - pad.l) / innerW) * n),
      v = 2 ** (lo + (1 - (py - pad.t) / innerH) * (hi - lo));
    return {
      f: Math.min(n, Math.max(0, f)),
      v: snap(Math.min(maxSpeed, Math.max(minSpeed, v))),
    };
  };
  const save = (p: Warp["points"]) => setDraftCurve(key, p);
  const grab = (i: number, e: PointerEvent) => {
    setSel(i);
    setDrag(i);
    ref.current?.setPointerCapture(e.pointerId);
  };
  const last = points.length - 1;
  const remove = (i: number) => {
    if (i === 0 || i === last) return;
    save(points.filter((_, j) => j !== i));
    setSel(null);
  };
  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const { f, v } = read(e);
    if (points.some(([pf]) => pf === f)) return;
    const next = [...points, [f, v] as [number, number]].sort(
      (a, b) => a[0] - b[0],
    );
    save(next);
    grab(
      next.findIndex(([pf]) => pf === f),
      e,
    );
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (drag === null || drag > last) return;
    const { f, v } = read(e),
      first = drag === 0 ? 0 : points[drag - 1][0] + 1,
      final = drag === last ? n : points[drag + 1][0] - 1,
      next = points.map((p) => [...p] as [number, number]);
    next[drag] = [
      drag === 0 ? 0 : drag === last ? n : Math.min(final, Math.max(first, f)),
      v,
    ];
    save(next);
  };
  return {
    ref,
    x,
    y,
    sel: sel !== null && sel <= last ? sel : null,
    grab,
    remove,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: () => setDrag(null),
      // a grabbed point hands the pointer to the graph, so its double-click lands here
      onDoubleClick: (e: MouseEvent) => {
        const { f } = read(e),
          i = points.findIndex(([pf]) => pf === f);
        if (i >= 0) remove(i);
      },
    },
  };
}
