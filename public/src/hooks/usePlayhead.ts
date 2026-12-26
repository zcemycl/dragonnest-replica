import { clipFrames } from "@/game";
import type { Warp } from "@/types";
import { useDebug } from "./useDebug";

/** The move's frame count, where the hero is in it, and its draft speed curve (flat when untouched). */
export function usePlayhead(key: string) {
  const here = useDebug((s) => s.current === key),
    at = useDebug((s) => s.at),
    paused = useDebug((s) => s.paused),
    warp = useDebug((s) => s.warp[key]);
  const n = clipFrames(key),
    points: Warp["points"] =
      warp && warp.points.length >= 2
        ? warp.points
        : [
            [0, 1],
            [n, 1],
          ];
  return { n, here, paused, frame: here ? Math.round(at * n) : 0, points };
}
