import { HIT_FIELDS } from "@/constants";
import { debug, setDraftHits } from "@/game";
import { useDebugPanel, usePlayhead } from "@/hooks";
import type { Hit, HitRowProps } from "@/types";
import { NumSlider } from "./controls";

export function HitRow({
  moveKey: key,
  index,
  hit,
  open,
  onToggle,
}: HitRowProps) {
  const { game } = useDebugPanel(),
    { n } = usePlayhead(key);
  const hits = () => debug.get().hits[key] ?? [];
  const edit = (patch: Partial<Hit>) =>
    setDraftHits(
      key,
      hits().map((h, j) => (j === index ? { ...h, ...patch } : h)),
    );
  return (
    <div className="bg-cyan-300/5 outline outline-cyan-300/20">
      <div className="flex items-center gap-2 px-2 py-1">
        <button
          type="button"
          className="flex-1 text-left hover:text-cyan-300"
          onClick={onToggle}
        >
          <b className="text-cyan-300">Hit {index + 1}</b> · frame {hit.f} ·{" "}
          {hit.dmg} dmg · {hit.r.toFixed(1)}m ·{" "}
          {hit.arc >= 360 ? "all round" : `${hit.arc}°`}
        </button>
        <button
          type="button"
          className="text-bone/60 hover:text-gold"
          title="Show this frame"
          onClick={() => game.debugTools.scrub(key, hit.f / n)}
        >
          ◎
        </button>
        <button
          type="button"
          className="text-bone/60 hover:text-red-400"
          title="Remove"
          onClick={() =>
            setDraftHits(
              key,
              hits().filter((_, j) => j !== index),
            )
          }
        >
          ✕
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-1 px-2 pb-2">
          <NumSlider
            label="Frame"
            value={hit.f}
            min={0}
            max={n}
            step={1}
            onChange={(f) => edit({ f })}
          />
          {HIT_FIELDS.map(({ key: field, label, range, unit }) => (
            <NumSlider
              key={field}
              label={label}
              value={hit[field]}
              unit={unit}
              {...range}
              onChange={(v) => edit({ [field]: v })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
