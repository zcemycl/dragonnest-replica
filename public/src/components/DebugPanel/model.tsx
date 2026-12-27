import { useMemo } from "react";
import { DebugPanelContext } from "@/context";
import type { DebugPanelContextValue, DebugPanelProviderProps } from "@/types";

/** The game the windows drive; what they show lives in the debug store. */
export function DebugPanelProvider({
  game,
  children,
}: DebugPanelProviderProps) {
  const value = useMemo<DebugPanelContextValue>(() => ({ game }), [game]);
  return (
    <DebugPanelContext.Provider value={value}>
      {children}
    </DebugPanelContext.Provider>
  );
}
