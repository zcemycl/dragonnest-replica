import { useEffect } from "react";
import { useDebugPanel } from "@/hooks";

/** Leaving the panel never leaves the hero held on a preview frame. */
export function DebugPanelController() {
  const { game } = useDebugPanel();
  useEffect(() => () => game.debugTools.stop(), [game]);
  return null;
}
