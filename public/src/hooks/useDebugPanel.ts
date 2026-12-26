import { useContext } from "react";
import { DebugPanelContext } from "@/context";

export function useDebugPanel() {
  const value = useContext(DebugPanelContext);
  if (!value) throw new Error("useDebugPanel is used outside DebugPanel");
  return value;
}
