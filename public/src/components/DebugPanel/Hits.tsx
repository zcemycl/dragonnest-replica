import { NEW_HIT } from "@/constants";
import { chooseEffect, debug, hitsOf, setHits } from "@/game";
import { useDebug, usePlayhead } from "@/hooks";
import type { MoveKeyProps } from "@/types";
import { PanelButton, Section } from "./controls";
import { EffectPicker } from "./EffectPicker";
import { HitRow } from "./HitRow";
import { HitTimeline } from "./HitTimeline";
import { Transport } from "./Transport";

/** The move's own hits on its frame timeline, each a shape on a weapon; any at all replace the move's damage. */
export function Hits({ moveKey }: MoveKeyProps) {
  const hits = useDebug(() => hitsOf(moveKey)),
    effect = useDebug((s) => s.effects[moveKey] ?? null),
    { frame } = usePlayhead(moveKey);
  const add = () => {
    const hit = { ...(hits.at(-1) ?? NEW_HIT), f: frame },
      at = hits.findIndex((h) => h.f > frame),
      i = at < 0 ? hits.length : at;
    setHits(moveKey, [...hits.slice(0, i), hit, ...hits.slice(i)]);
    debug.set({ focus: `hit:${i}` });
  };
  return (
    <Section
      label="Hits"
      action={
        <PanelButton className="text-cyan-300" onClick={add}>
          + Hit at frame {frame}
        </PanelButton>
      }
    >
      <HitTimeline moveKey={moveKey} />
      <Transport moveKey={moveKey} />
      <div className="text-[10px] text-bone/45">
        Click a frame to mark a hit · drag a mark · double-click removes.{" "}
        {hits.length
          ? "These replace the move's own damage, here and in the fight."
          : "None yet: the move deals its own damage, with this effect:"}
      </div>
      {!hits.length && (
        <EffectPicker
          value={effect}
          onChange={(e) => chooseEffect(moveKey, e)}
          onReset={() => chooseEffect(moveKey, undefined)}
        />
      )}
      {hits.map((hit, i) => (
        <HitRow key={i} moveKey={moveKey} index={i} hit={hit} />
      ))}
    </Section>
  );
}
