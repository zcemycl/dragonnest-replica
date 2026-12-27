import { WINDOWS } from "@/constants";
import { MovePicker } from "./MovePicker";
import { Settings } from "./Settings";
import { DebugWindow } from "./Window";

/** Window 1: every move by category; the one picked is the only one that works, looping for the other two windows. */
export function MovesWindow() {
  return (
    <DebugWindow
      id="moves"
      title="Animations"
      w={WINDOWS.moves.w}
      extra={<span className="text-bone/45">` to fight, ` to come back</span>}
    >
      <MovePicker />
      <Settings />
    </DebugWindow>
  );
}
