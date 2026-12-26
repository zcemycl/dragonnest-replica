import { BRIGHTNESS_RANGE } from "@/constants";
import { debug, resetDebug } from "@/game";
import { useCopySetMoves, useDebug, useMoveGroups } from "@/hooks";
import { PanelButton, SpeedSlider } from "./controls";

export function Settings() {
  const brightness = useDebug((s) => s.brightness),
    { copied, copy } = useCopySetMoves(useMoveGroups());
  return (
    <details className="border-t border-bone/15 pt-2">
      <summary className="cursor-pointer text-bone/70 hover:text-bone">
        Settings
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        <SpeedSlider
          label="Brightness"
          value={brightness}
          range={BRIGHTNESS_RANGE}
          onChange={(v) => debug.set({ brightness: v })}
        />
        <div className="flex gap-2">
          <PanelButton onClick={copy}>
            {copied ? "Copied" : "Copy set moves"}
          </PanelButton>
          <PanelButton onClick={resetDebug}>Reset all</PanelButton>
        </div>
      </div>
    </details>
  );
}
