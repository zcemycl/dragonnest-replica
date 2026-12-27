import { useState } from "react";
import { ARENAS, hud } from "@/game";

export function useClassSelectModel() {
  const [arena, setArena] = useState(
      Math.min(hud.get().arena, ARENAS.length - 1),
    ),
    [fight, setFight] = useState(hud.get().fight);
  return { arena, setArena, fight, setFight };
}
