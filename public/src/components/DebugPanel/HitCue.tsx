import {
  ANCHOR_SHAPES,
  SHAPE_KINDS,
  SHAPE_STEP,
  TICK_FIELDS,
} from "@/constants";
import type { HitPartProps } from "@/types";
import { AreaPart } from "./AreaPart";
import { NumSlider } from "./controls";

/** A hit the move's own code fires: only its reach, and how often one that repeats lands, are set here. */
export function HitCue({ hit, edit }: HitPartProps) {
  const { shape, tick, type, on } = hit;
  return (
    <>
      <div className="text-[10px] text-bone/45">
        The move fires this one, when and where it has you. What it does and how
        far it reaches are set here.
      </div>
      {type === "projectile" && shape.kind !== "floor" ? (
        <NumSlider
          label="Reach"
          value={shape.size[0]}
          min={0.1}
          max={6}
          step={SHAPE_STEP}
          unit="m"
          onChange={(r) => edit({ shape: { ...shape, size: [r, 0, 0] } })}
        />
      ) : (
        <AreaPart
          label="Hitbox"
          hit={hit}
          shape={shape}
          kinds={SHAPE_KINDS}
          made={ANCHOR_SHAPES[on]}
          onChange={(s) => s && edit({ shape: s })}
        />
      )}
      {tick &&
        TICK_FIELDS.filter((f) => f.key === "every").map(
          ({ key, label, range }) => (
            <NumSlider
              key={key}
              label={label}
              value={tick[key]}
              unit="s"
              {...range}
              onChange={(v) => edit({ tick: { ...tick, [key]: v } })}
            />
          ),
        )}
    </>
  );
}
