import { SHAPE_FIELDS, SHAPE_STEP } from "@/constants";
import type { ShapeDef, ShapeEditorProps } from "@/types";
import { NumSlider } from "./controls";

/** A primitive's place (from its owner's feet, facing ahead), size and turn. */
export function ShapeEditor({ def, onChange }: ShapeEditorProps) {
  const set = (of: "at" | "size", i: number, v: number) => {
    const next = [...def[of]] as ShapeDef["at"];
    next[i] = v;
    onChange({ ...def, [of]: next });
  };
  return (
    <div className="flex flex-col gap-1">
      {SHAPE_FIELDS[def.kind].map((f) => (
        <NumSlider
          key={f.label}
          label={f.label}
          value={def[f.of][f.i]}
          min={f.min}
          max={f.max}
          step={SHAPE_STEP}
          unit="m"
          onChange={(v) => set(f.of, f.i, v)}
        />
      ))}
      {def.kind !== "sphere" && (
        <>
          <NumSlider
            label="Turn"
            value={def.yaw}
            min={-180}
            max={180}
            step={5}
            unit="°"
            onChange={(yaw) => onChange({ ...def, yaw })}
          />
          <NumSlider
            label="Tilt"
            value={def.pitch}
            min={-90}
            max={90}
            step={5}
            unit="°"
            onChange={(pitch) => onChange({ ...def, pitch })}
          />
        </>
      )}
    </div>
  );
}
