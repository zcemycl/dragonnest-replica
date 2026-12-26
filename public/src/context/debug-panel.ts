import { createContext } from "react";
import type { DebugPanelContextValue } from "@/types";

export const DebugPanelContext = createContext<DebugPanelContextValue | null>(
  null,
);
