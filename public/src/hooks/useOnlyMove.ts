import { useHud } from "@/game";
import { useDebug } from "./useDebug";

/** Debug mode's picked move, the only one that works while it is picked; null otherwise. */
export function useOnlyMove() {
  const debugMode = useHud((s) => s.debug),
    pick = useDebug((s) => s.pick);
  return debugMode ? pick : null;
}
