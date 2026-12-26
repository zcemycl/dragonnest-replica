import { SHAPE_KINDS } from "@/constants";
import { debug, reshape } from "@/game";
import { useDebug } from "@/hooks";
import type { ShapeDef, ShapeRowProps } from "@/types";
import { Choice } from "./Choice";
import { ShapeEditor } from "./ShapeEditor";

const m = (v: number) => v.toFixed(2);
function sizeOf({ kind, size: [a, b, c] }: ShapeDef) {
  if (kind === "sphere") return `sphere r ${m(a)}`;
  if (kind === "capsule") return `capsule r ${m(a)} × ${m(b)}`;
  return `box ${m(a)} × ${m(b)} × ${m(c)}`;
}

/** One shape; opening it shows it white in the world and its sliders here. */
export function ShapeRow({
  id,
  label,
  def,
  onChange,
  onRemove,
}: ShapeRowProps) {
  const open = useDebug((s) => s.focus === id);
  return (
    <div
      className={`outline ${open ? "bg-white/5 outline-white/50" : "outline-bone/15"}`}
    >
      <div className="flex items-center gap-2 px-2 py-1">
        <button
          type="button"
          className="flex-1 text-left hover:text-gold"
          onClick={() => debug.set({ focus: open ? null : id })}
        >
          <b>{label}</b> <span className="text-bone/60">· {sizeOf(def)}</span>
        </button>
        {onRemove && (
          <button
            type="button"
            className="text-bone/60 hover:text-red-400"
            title="Remove"
            onClick={onRemove}
          >
            ✕
          </button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-1.5 px-2 pb-2">
          <Choice
            label="Shape"
            value={def.kind}
            options={SHAPE_KINDS}
            onChange={(kind) => onChange(reshape(def, kind))}
          />
          <ShapeEditor def={def} onChange={onChange} />
        </div>
      )}
    </div>
  );
}
