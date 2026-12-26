import { useEffect, useState } from "react";
import { settingsText } from "@/game";
import type { CopyState, MoveGroup } from "@/types";

const SAID_FOR_MS = 1500;

/** Copies everything the debug windows set, as JSON, for baking into the game. */
export function useCopySettings(groups: readonly MoveGroup[]) {
  const [state, setState] = useState<CopyState>("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), SAID_FOR_MS);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(settingsText(groups));
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return { state, copy };
}
