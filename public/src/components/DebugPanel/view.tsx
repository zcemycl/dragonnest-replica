import type { KeyboardEvent, MouseEvent } from "react";
import { useDebug } from "@/hooks";
import { CollideWindow } from "./CollideWindow";
import { DebugPanelController } from "./controller";
import { MovesWindow } from "./MovesWindow";
import { RhythmWindow } from "./RhythmWindow";

/** A slider's own keys stay with it; every other key still plays the game. */
function keepSliderKeys(e: KeyboardEvent) {
  if (
    e.target instanceof HTMLInputElement &&
    /^(Arrow|Home|End|Page)/.test(e.code)
  )
    e.stopPropagation();
}
/** A clicked button lets go of the keyboard, so Space jumps instead of pressing it again. */
function letGo(e: MouseEvent) {
  const el = document.activeElement;
  if (e.detail && el instanceof HTMLButtonElement) el.blur();
}

export function DebugPanelView() {
  const open = useDebug((s) => s.open);
  return (
    <>
      <DebugPanelController />
      {open && (
        <div
          className="absolute inset-0"
          onKeyDown={keepSliderKeys}
          onClick={letGo}
        >
          <MovesWindow />
          <RhythmWindow />
          <CollideWindow />
        </div>
      )}
    </>
  );
}
