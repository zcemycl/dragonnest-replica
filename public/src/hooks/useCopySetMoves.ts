import { useEffect, useState } from "react";
import { baseClip, clipFrames, debug, isSet } from "@/game";
import type { MoveGroup } from "@/types";

const COPIED_FOR_MS = 1500;

/** Copies every change (moves' timing and hits, bodies) as JSON, for baking into the game. */
export function useCopySetMoves(groups: readonly MoveGroup[]) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), COPIED_FOR_MS);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = () => {
    const { live, brightness } = debug.get(),
      names = new Map(
        groups.flatMap(([, ms]) => ms.map(([n, k]) => [k, n] as const)),
      ),
      keys = Object.keys({
        ...live.speed,
        ...live.warp,
        ...live.rides,
        ...live.hits,
        ...live.iframes,
      });
    const moves = keys
      .filter((k) => isSet(k) || live.rides[k])
      .map((k) => ({
        move: names.get(k) ?? k,
        clip: baseClip(k),
        frames: clipFrames(k),
        speed: live.speed[k] ?? 1,
        curve: live.warp[k]?.points ?? [],
        hitsWith: live.rides[k] ?? "as made",
        hits: live.hits[k] ?? "as made",
        iFrames: live.iframes[k] ?? "as made",
      }));
    void navigator.clipboard
      ?.writeText(
        JSON.stringify({ brightness, moves, bodies: live.bodies }, null, 2),
      )
      .then(
        () => setCopied(true),
        () => setCopied(false),
      );
  };
  return { copied, copy };
}
