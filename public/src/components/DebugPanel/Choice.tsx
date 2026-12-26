import type { ChoiceProps } from "@/types";
import { PanelButton } from "./controls";

/** One of a few: a label, a button each, and what the choice means. */
export function Choice<T extends string | boolean | null>({
  label,
  value,
  options,
  hint,
  onChange,
}: ChoiceProps<T>) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-14 shrink-0 py-1 text-bone/60">{label}</span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap gap-1">
          {options.map(([name, v]) => (
            <PanelButton
              key={name}
              active={v === value}
              onClick={() => v !== value && onChange(v)}
            >
              {name}
            </PanelButton>
          ))}
        </div>
        {hint && <div className="text-[10px] text-bone/45">{hint}</div>}
      </div>
    </div>
  );
}
