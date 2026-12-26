import type { DebugPanelProps } from "@/types";
import { DebugPanelProvider } from "./model";
import { DebugPanelView } from "./view";

export function DebugPanel({ game }: DebugPanelProps) {
  return (
    <DebugPanelProvider game={game}>
      <DebugPanelView />
    </DebugPanelProvider>
  );
}
