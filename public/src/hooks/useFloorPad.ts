import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { FLOOR_CORNERS, FLOOR_PAD } from "@/constants";
import { outlineBox, smoothOutline } from "@/game";
import type { FloorPadProps, FloorPoint, PadView } from "@/types";

type Drag =
  | { what: "corner"; i: number }
  | { what: "all"; from: FloorPoint; points: readonly FloorPoint[] };

/** What has to be seen: the outline, what it is laid from, and him. */
const PAD_EDGE = 0.5;
const extent = (points: readonly FloorPoint[], him: FloorPoint) => {
  const zs = [...points, him].map((p) => p[1]),
    lo = Math.min(0, ...zs) - PAD_EDGE,
    hi = Math.max(0, ...zs) + PAD_EDGE,
    wide = 2 * Math.max(...[...points, him].map((p) => Math.abs(p[0])));
  return { lo, hi, need: Math.max(hi - lo, wide + 2 * PAD_EDGE) };
};
/** The view this wide, with him low in it, or everything in its middle when he is far from it. */
const viewOf = (
  span: number,
  { lo, hi }: ReturnType<typeof extent>,
): PadView => {
  const top = span * (1 - FLOOR_PAD.behind);
  return {
    span,
    top: hi <= top && lo >= top - span ? top : (hi + lo + span) / 2,
  };
};
const fit = (points: readonly FloorPoint[], him: FloorPoint) => {
  const e = extent(points, him),
    { spans } = FLOOR_PAD;
  return viewOf(spans.find((s) => s >= e.need) ?? spans[spans.length - 1], e);
};
const cm = (v: number) => Math.round(v * 100) / 100;

/**
 * The drawing pad seen from above, facing up his way; what the outline is laid from is at the origin. Draw: press and drag an outline. Else drag its corners, its
 * sides (a new corner) or all of it; double-click or right-click a corner removes it.
 */
export function useFloorPad({ points, him, onChange }: FloorPadProps) {
  const ref = useRef<SVGSVGElement>(null),
    [{ span, top }, setView] = useState(() => fit(points, him)),
    [seen, setSeen] = useState(him),
    [drawing, setDrawing] = useState(false),
    [path, setPath] = useState<FloorPoint[]>([]),
    [drag, setDrag] = useState<Drag | null>(null);
  if (Math.hypot(him[0] - seen[0], him[1] - seen[1]) > 1) {
    // it lands nearer or further now: keep him in view
    setSeen(him);
    setView(fit(points, him));
  }
  const at = (e: MouseEvent): FloorPoint => {
    const b = ref.current!.getBoundingClientRect(),
      k = span / b.width;
    return [
      cm((e.clientX - b.left) * k - span / 2),
      cm(top - (e.clientY - b.top) * k),
    ];
  };
  const start = (e: PointerEvent, d: Drag) => {
    e.stopPropagation();
    ref.current?.setPointerCapture(e.pointerId);
    setDrag(d);
  };
  const removeCorner = (i: number) => {
    if (points.length > FLOOR_CORNERS.min)
      onChange(points.filter((_, j) => j !== i));
  };
  const grabCorner = (e: PointerEvent, i: number) => {
    if (drawing) return;
    if (e.button === 2) {
      e.stopPropagation();
      removeCorner(i);
    } else if (e.button === 0) start(e, { what: "corner", i });
  };
  const splitSide = (e: PointerEvent, i: number) => {
    if (drawing || e.button !== 0 || points.length >= FLOOR_CORNERS.max) return;
    onChange([...points.slice(0, i + 1), at(e), ...points.slice(i + 1)]);
    start(e, { what: "corner", i: i + 1 });
  };
  const grabAll = (e: PointerEvent) => {
    if (!drawing && e.button === 0)
      start(e, { what: "all", from: at(e), points });
  };
  const onPointerDown = (e: PointerEvent) => {
    if (!drawing || e.button !== 0) return;
    ref.current?.setPointerCapture(e.pointerId);
    setPath([at(e)]);
  };
  const onPointerMove = (e: PointerEvent) => {
    const p = at(e);
    if (path.length) return setPath([...path, p]);
    if (drag?.what === "corner")
      onChange(points.map((q, i) => (i === drag.i ? p : q)));
    else if (drag)
      onChange(
        drag.points.map(([x, z]) => [
          cm(x + p[0] - drag.from[0]),
          cm(z + p[1] - drag.from[1]),
        ]),
      );
  };
  const onPointerUp = () => {
    setDrag(null);
    if (!path.length) return;
    const drawn = smoothOutline(path),
      { w, len } = outlineBox(drawn);
    setPath([]);
    if (drawn.length < FLOOR_CORNERS.min || w < 0.2 || len < 0.2) return; // a click, or a line
    onChange(drawn);
    setDrawing(false);
  };
  const show = (next: readonly FloorPoint[]) => {
    onChange(next);
    setView(fit(next, him));
    setDrawing(false);
  };
  return {
    ref,
    span,
    top,
    path,
    drawing,
    draw: () => setDrawing(!drawing),
    show,
    zoomBy: (d: number) => {
      const { spans } = FLOOR_PAD,
        to = spans[spans.indexOf(span) + d];
      if (to) setView(viewOf(to, extent(points, him)));
    },
    grabCorner,
    splitSide,
    grabAll,
    removeCorner,
    handlers: { onPointerDown, onPointerMove, onPointerUp },
  };
}
