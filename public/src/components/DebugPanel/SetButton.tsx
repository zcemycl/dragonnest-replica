import { useDebugPanel } from "@/hooks";
import type { SetButtonProps } from "@/types";

/** Hands what was edited to the fight; stays in view at the bottom of a long window. */
export function SetButton({ name, dirty, commit }: SetButtonProps) {
  const { game } = useDebugPanel();
  return (
    <button
      type="button"
      className="sticky -bottom-3 z-10 w-full bg-gold px-3 py-1.5 font-semibold text-ink shadow-lg hover:brightness-110 disabled:bg-[#6d5c33]"
      disabled={!dirty}
      onClick={() => {
        commit();
        game.debugTools.saidSet(name);
      }}
    >
      {dirty ? "✓ Set" : "Set"}
    </button>
  );
}
