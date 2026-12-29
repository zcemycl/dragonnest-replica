import { useState } from "react";
import { ARENAS, hud, useHud } from "@/game";
import type { FightMode } from "@/types";

export function useClassSelectModel() {
  const arena = Math.min(
      useHud((s) => s.arena),
      ARENAS.length - 1,
    ),
    fight = useHud((s) => s.fight),
    [settings, setSettings] = useState(false),
    setArena = (n: number) => hud.set({ arena: n }),
    setFight = (m: FightMode) => hud.set({ fight: m });
  return { arena, setArena, fight, setFight, settings, setSettings };
}
