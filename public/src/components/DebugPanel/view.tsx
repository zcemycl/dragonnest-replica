import type { KeyboardEvent } from "react";
import { useDebug, useDebugPanel } from "@/hooks";
import { DebugPanelController } from "./controller";
import { Editor } from "./Editor";
import { Monsters } from "./Monsters";
import { MovePicker } from "./MovePicker";
import { Settings } from "./Settings";
import { XrayLegend, XrayToggle } from "./XrayToggle";

/** Keys typed here (a slider's arrows) must not move or attack; ` still hides the panel. */
function keepKeys(e: KeyboardEvent) {
  if (e.code === "Backquote") e.preventDefault();
  else e.stopPropagation();
}

export function DebugPanelView() {
  const open = useDebug((s) => s.open),
    { pick } = useDebugPanel();
  return (
    <>
      <DebugPanelController />
      {open && (
        <div
          className="pointer-events-auto absolute top-5 left-5 z-50 flex max-h-[calc(100%-2.5rem)] w-[26rem] flex-col gap-2 overflow-x-hidden overflow-y-auto bg-ink/85 p-3 text-xs text-bone shadow-lg"
          onKeyDown={keepKeys}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2">
            <strong className="text-sm text-gold">Debug mode</strong>
            <XrayToggle />
            <span className="ml-auto text-bone/45">` hides</span>
          </div>
          <XrayLegend />
          {pick ? <Editor moveKey={pick[1]} /> : <MovePicker />}
          <Monsters />
          <Settings />
        </div>
      )}
    </>
  );
}
