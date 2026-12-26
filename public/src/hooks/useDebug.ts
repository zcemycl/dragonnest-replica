import { useSyncExternalStore } from "react";
import { debug } from "@/game";
import type { DebugState } from "@/types";

/** A slice of the debug store; pick must return a stable value. */
export const useDebug = <T>(pick: (s: DebugState) => T): T =>
  useSyncExternalStore(debug.subscribe, () => pick(debug.get()));
