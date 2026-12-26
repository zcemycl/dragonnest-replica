import { useMemo, useState } from "react";
import { FIRST_TAB } from "@/constants";
import { DebugPanelContext } from "@/context";
import { openDraft } from "@/game";
import type {
  DebugPanelContextValue,
  DebugPanelProviderProps,
  Move,
} from "@/types";

export function DebugPanelProvider({
  game,
  children,
}: DebugPanelProviderProps) {
  const [pick, setPick] = useState<Move | null>(null),
    [tab, setTab] = useState(FIRST_TAB);
  const value = useMemo<DebugPanelContextValue>(
    () => ({
      game,
      pick,
      tab,
      setTab,
      choose(move) {
        setPick(move);
        openDraft(move[1]);
        game.debugTools.play(move[1]);
      },
      close(set) {
        if (set && pick) game.debugTools.commit(pick[1], pick[0]);
        else game.debugTools.stop();
        setPick(null);
      },
    }),
    [game, pick, tab],
  );
  return (
    <DebugPanelContext.Provider value={value}>
      {children}
    </DebugPanelContext.Provider>
  );
}
