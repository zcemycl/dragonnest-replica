import { BRIGHTNESS_RANGE } from "@/constants";
import { debug, notSet, resetDebug } from "@/game";
import { useCopySettings, useDebug, useMoveGroups } from "@/hooks";
import type { CopyState } from "@/types";
import { PanelButton, SpeedSlider } from "./controls";

const COPY: Record<CopyState, string> = {
  idle: "Copy all settings",
  copied: "Copied",
  failed: "Couldn't copy",
};

export function Settings() {
  const brightness = useDebug((s) => s.brightness),
    groups = useMoveGroups(),
    left = useDebug(() => notSet(groups).join(", ")),
    { state, copy } = useCopySettings(groups);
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
          <PanelButton onClick={copy}>{COPY[state]}</PanelButton>
          <PanelButton onClick={resetDebug}>Reset all</PanelButton>
        </div>
        {left && (
          <div className="text-[10px] text-bone/45">
            ● Not set yet: {left}. Copied under "notSet".
          </div>
        )}
      </div>
    </details>
  );
}
