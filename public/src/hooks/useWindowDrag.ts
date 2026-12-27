import { useEffect, useState, type PointerEvent } from "react";
import { WINDOW_MARGIN, WINDOWS } from "@/constants";
import { foldWindow, moveWindow } from "@/game";
import type { WindowId } from "@/types";
import { useDebug } from "./useDebug";
import { useHeightOf } from "./useHeightOf";

const TITLE_H = 32;
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), Math.max(lo, hi));

/**
 * A window's place on screen, dragged by its title and kept on screen. x below 0 counts from the right edge; a window
 * never dragged with y null sits just under the one it stacks on and follows its height.
 */
export function useWindowDrag(id: WindowId, w: number) {
  const pos = useDebug((s) => s.windows[id]),
    under = pos.y === null ? WINDOWS[id].under : undefined,
    above = useDebug((s) => (under ? s.windows[under].y : null)),
    aboveH = useHeightOf(under),
    [drag, setDrag] = useState<{ x: number; y: number } | null>(null),
    [view, setView] = useState({ w: innerWidth, h: innerHeight });
  useEffect(() => {
    const fit = () => setView({ w: innerWidth, h: innerHeight });
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);
  const left =
      drag?.x ??
      clamp(
        pos.x < 0 ? view.w + pos.x - w : pos.x,
        WINDOW_MARGIN,
        view.w - w - WINDOW_MARGIN,
      ),
    stacked = Math.max(above ?? 0, WINDOW_MARGIN) + aboveH + WINDOW_MARGIN,
    top = drag?.y ?? clamp(pos.y ?? stacked, WINDOW_MARGIN, view.h - TITLE_H);

  const grab = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const el = e.currentTarget,
      dx = e.clientX - left,
      dy = e.clientY - top;
    let at = { x: left, y: top };
    el.setPointerCapture(e.pointerId);
    const move = (ev: globalThis.PointerEvent) => {
      at = {
        x: clamp(
          ev.clientX - dx,
          WINDOW_MARGIN,
          innerWidth - w - WINDOW_MARGIN,
        ),
        y: clamp(ev.clientY - dy, WINDOW_MARGIN, innerHeight - TITLE_H),
      };
      setDrag(at);
    };
    const drop = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", drop);
      el.removeEventListener("pointercancel", drop);
      moveWindow(id, at.x, at.y);
      setDrag(null);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
  };
  return {
    left,
    top,
    ready: !under || aboveH > 0,
    shut: pos.shut,
    grab,
    fold: () => foldWindow(id),
  };
}
