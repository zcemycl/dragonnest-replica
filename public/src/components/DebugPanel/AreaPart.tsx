import { FLOOR_PRESETS } from "@/constants";
import { reshape } from "@/game";
import { useDebug, useDebugPanel } from "@/hooks";
import type { AreaPartProps, FloorPoint, HitShape } from "@/types";
import { Choice } from "./Choice";
import { FloorPad } from "./FloorPad";
import { ShapeEditor } from "./ShapeEditor";

/** A shape that strikes: which kind, or none, then how big and where; one on the floor is drawn on the pad. */
export function AreaPart({
  label,
  hint,
  hit,
  shape,
  kinds,
  made,
  onChange,
}: AreaPartProps) {
  const { game } = useDebugPanel(),
    him = useDebug(() => game.debugTools.him(hit));
  const pick = (kind: HitShape["kind"] | null) =>
    onChange(
      kind === null
        ? undefined
        : kind === "floor"
          ? { kind, points: FLOOR_PRESETS[0][1] }
          : reshape(!shape || shape.kind === "floor" ? made : shape, kind),
    );
  return (
    <>
      <Choice
        label={label}
        value={shape?.kind ?? null}
        options={kinds}
        hint={hint}
        onChange={pick}
      />
      {shape?.kind === "floor" ? (
        <FloorPad
          key={hit.on}
          points={shape.points}
          him={him.split(",").map(Number) as unknown as FloorPoint}
          onChange={(points) => onChange({ kind: "floor", points })}
        />
      ) : (
        shape && <ShapeEditor def={shape} onChange={onChange} />
      )}
    </>
  );
}
