import { useState } from "react";
import { NEW_HIT } from "@/constants";
import { setDraftHits } from "@/game";
import { useDebug, usePlayhead } from "@/hooks";
import type { Hit, MoveKeyProps } from "@/types";
import { PanelButton } from "./controls";
import { HitRow } from "./HitRow";

const NO_HITS: Hit[] = [];

/** The move's own hits: each lands on its frame and, once set, replaces the move's damage. */
export function Hits({ moveKey }: MoveKeyProps) {
  const hits = useDebug((s) => s.hits[moveKey] ?? NO_HITS),
    { frame } = usePlayhead(moveKey),
    [open, setOpen] = useState<number | null>(null);
  const add = () => {
    const hit = { ...(hits.at(-1) ?? NEW_HIT), f: frame },
      next = [...hits, hit].sort((a, b) => a.f - b.f);
    setDraftHits(moveKey, next);
    setOpen(next.indexOf(hit));
  };
  return (
    <div className="flex flex-col gap-1.5 border-t border-bone/15 pt-2">
      <div className="flex items-center justify-between">
        <span className="text-bone/70">Hits</span>
        <PanelButton className="text-cyan-300" onClick={add}>
          + Hit at frame {frame}
        </PanelButton>
      </div>
      {hits.length === 0 && (
        <div className="text-bone/45">None: the move deals its own damage.</div>
      )}
      {hits.map((hit, i) => (
        <HitRow
          key={i}
          moveKey={moveKey}
          index={i}
          hit={hit}
          open={open === i}
          onToggle={() => setOpen(open === i ? null : i)}
        />
      ))}
    </div>
  );
}
