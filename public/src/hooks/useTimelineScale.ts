import type { MouseEvent } from "react";
import { GRAPH } from "@/constants";

const { w, pad } = GRAPH,
  inner = w - pad.l - pad.r;

/** The hit timeline's scale: a frame's place on it, and the frame or height under the pointer, wherever the window is and however wide. */
export function useTimelineScale(n: number) {
  const from = (e: MouseEvent<SVGElement>) => {
    const b = (
      e.currentTarget.ownerSVGElement ?? e.currentTarget
    ).getBoundingClientRect();
    return { b, k: w / b.width };
  };
  return {
    x: (f: number) => pad.l + (f / n) * inner,
    frameAt(e: MouseEvent<SVGElement>) {
      const { b, k } = from(e),
        f = ((e.clientX - b.left) * k - pad.l) / inner;
      return Math.min(n, Math.max(0, Math.round(f * n)));
    },
    heightAt(e: MouseEvent<SVGElement>) {
      const { b, k } = from(e);
      return (e.clientY - b.top) * k;
    },
  };
}
