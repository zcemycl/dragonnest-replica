import { HIT_TYPES, HIT_TYPE_LIST } from "@/constants";
import { debug } from "@/game";
import { useDebug } from "@/hooks";

const LEGEND: [string, string][] = [
  ["text-pink-400", "■ monster blow"],
  ["text-red-400", "■ struck"],
  ["text-green-400", "□ you (none: i-frame)"],
  ["text-orange-400", "□ monsters"],
  ["text-indigo-300", "□ solid"],
];

export function XrayToggle() {
  const on = useDebug((s) => s.xray);
  return (
    <label
      className={`flex cursor-pointer items-center gap-1.5 px-2 py-0.5 ${on ? "bg-cyan-300/15 text-cyan-200" : "bg-bone/10"}`}
      title="Show every body and blow as its shape"
    >
      <input
        type="checkbox"
        className="accent-cyan-300"
        checked={on}
        onChange={(e) => debug.set({ xray: e.target.checked })}
      />
      X-ray
    </label>
  );
}

export function XrayLegend() {
  const on = useDebug((s) => s.xray);
  if (!on) return null;
  return (
    <div className="flex flex-wrap gap-x-2 text-[10px]">
      {HIT_TYPE_LIST.map((t) => (
        <span key={t} style={{ color: HIT_TYPES[t].css }}>
          ■ {HIT_TYPES[t].name.toLowerCase()}
        </span>
      ))}
      {LEGEND.map(([color, label]) => (
        <span key={label} className={color}>
          {label}
        </span>
      ))}
    </div>
  );
}
