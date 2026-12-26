import {
  ANCHOR_HINTS,
  HIT_ANCHORS,
  HIT_EFFECTS,
  HIT_FIELDS,
  THROW_FIELDS,
} from "@/constants";
import { debug, hitsOf, setHits } from "@/game";
import { useDebug, useDebugPanel, usePlayhead } from "@/hooks";
import type { Hit, HitRowProps } from "@/types";
import { NumSlider, PanelButton } from "./controls";
import { EffectPicker } from "./EffectPicker";
import { ShapeEditor } from "./ShapeEditor";

const ON: Record<Hit["on"], string> = {
  right: "mace",
  left: "shield",
  body: "body",
};

/** One hit: the frame it lands on, what it does, which weapon it rides, and its shape and size there. */
export function HitRow({ moveKey: key, index, hit }: HitRowProps) {
  const { game } = useDebugPanel(),
    { n } = usePlayhead(key),
    id = `hit:${index}`,
    open = useDebug((s) => s.focus === id),
    fields =
      hit.effect === "stagger" ? HIT_FIELDS : [...HIT_FIELDS, ...THROW_FIELDS];
  const edit = (patch: Partial<Hit>) =>
    setHits(
      key,
      hitsOf(key).map((h, j) => (j === index ? { ...h, ...patch } : h)),
    );
  return (
    <div
      className={`outline ${open ? "bg-cyan-300/10 outline-white/50" : "bg-cyan-300/5 outline-cyan-300/20"}`}
    >
      <div className="flex items-center gap-2 px-2 py-1">
        <button
          type="button"
          className="flex-1 text-left hover:text-cyan-300"
          onClick={() => debug.set({ focus: open ? null : id })}
        >
          <b className="text-cyan-300">Hit {index + 1}</b> · frame {hit.f} ·{" "}
          {hit.dmg} dmg · {HIT_EFFECTS[hit.effect].name.toLowerCase()} ·{" "}
          {ON[hit.on]}
        </button>
        <button
          type="button"
          className="text-bone/60 hover:text-gold"
          title="Show this frame"
          onClick={() => game.debugTools.scrub(hit.f / n)}
        >
          ◎
        </button>
        <button
          type="button"
          className="text-bone/60 hover:text-red-400"
          title="Remove"
          onClick={() => {
            setHits(
              key,
              hitsOf(key).filter((_, j) => j !== index),
            );
            debug.set({ focus: null });
          }}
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
          <EffectPicker
            value={hit.effect}
            onChange={(e) => edit(HIT_EFFECTS[e].made)}
          />
          {fields.map(({ key: field, label, range, unit }) => (
            <NumSlider
              key={field}
              label={label}
              value={hit[field]}
              unit={unit}
              {...range}
              onChange={(v) => edit({ [field]: v })}
            />
          ))}
          <div className="mt-1 flex gap-1">
            {HIT_ANCHORS.map(([name, on]) => (
              <PanelButton
                key={on}
                active={hit.on === on}
                onClick={() => edit({ on })}
              >
                {name}
              </PanelButton>
            ))}
          </div>
          <div className="text-[10px] text-bone/45">{ANCHOR_HINTS[hit.on]}</div>
          <ShapeEditor def={hit.shape} onChange={(shape) => edit({ shape })} />
        </div>
      )}
    </div>
  );
}
