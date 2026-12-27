import { type Game } from "@/game";
import { useOnlyMove } from "@/hooks";
import { Key } from "../bits";

/** Debug mode with its windows hidden: what is being tested, and the way back to the windows and the mouse. */
export function DebugBar({ game }: { game: Game }) {
  const pick = useOnlyMove();
  return (
    <div className="pointer-events-auto absolute inset-x-0 top-5 mx-auto flex w-fit items-center gap-3 bg-ink/75 px-4 py-2 text-sm text-white">
      {pick && (
        <span>
          Only <b className="text-gold">{pick[0]}</b> · click to play
        </span>
      )}
      <button
        type="button"
        tabIndex={-1}
        className="hover:text-gold"
        onClick={() => game.debugTools.togglePanel()}
      >
        <Key>`</Key> or <Key>Esc</Key> Windows and mouse
      </button>
    </div>
  );
}
