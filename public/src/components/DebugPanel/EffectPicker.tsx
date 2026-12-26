import { HIT_EFFECTS } from "@/constants";
import type { EffectPickerProps, HitEffect } from "@/types";
import { PanelButton } from "./controls";

const EFFECTS = Object.keys(HIT_EFFECTS) as HitEffect[];

/** What a blow does to the monster it lands on. */
export function EffectPicker({ value, onChange, onReset }: EffectPickerProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-1">
        {onReset && (
          <PanelButton active={!value} onClick={onReset}>
            As made
          </PanelButton>
        )}
        {EFFECTS.map((e) => (
          <PanelButton key={e} active={value === e} onClick={() => onChange(e)}>
            {HIT_EFFECTS[e].name}
          </PanelButton>
        ))}
      </div>
      {value && (
        <div className="text-[10px] text-bone/45">
          {HIT_EFFECTS[value].hint}
        </div>
      )}
    </div>
  );
}
