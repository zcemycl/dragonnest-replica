import { useEffect } from "react";
import {
  CLASSES,
  classById,
  costumeOf,
  hud,
  setCostume,
  sfx,
  type Game,
} from "@/game";
import type { ClassId, FightMode } from "@/types";

export function ClassSelectController({
  game,
  id,
  costume,
  arena,
  fight,
  settings,
}: {
  game: Game;
  id: ClassId;
  costume: string;
  arena: number;
  fight: FightMode;
  /** The settings are open: the keys are theirs. */
  settings: boolean;
}) {
  useEffect(() => {
    game.preview(id);
  }, [game, id, costume]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (settings) return;
      const i = CLASSES.findIndex((x) => x.id === hud.get().classId),
        d = e.code === "ArrowDown" ? 1 : e.code === "ArrowUp" ? -1 : 0;
      if (d) {
        e.preventDefault();
        sfx.unlock();
        sfx.ui();
        const next = CLASSES[(i + d + CLASSES.length) % CLASSES.length].id;
        hud.set({ classId: next, picked: true });
        game.choose(next);
      }
      const all = classById(hud.get().classId).costumes ?? [],
        h = e.code === "ArrowRight" ? 1 : e.code === "ArrowLeft" ? -1 : 0;
      if (
        h &&
        all.length > 1 &&
        !(
          e.target instanceof HTMLButtonElement &&
          e.target.getAttribute("role") === "radio"
        )
      ) {
        // radios move with the arrows themselves
        e.preventDefault();
        sfx.unlock();
        sfx.ui();
        const at = Math.max(
          0,
          all.findIndex(
            (x) =>
              x.id ===
              costumeOf(classById(hud.get().classId), hud.get().costume)?.id,
          ),
        );
        setCostume(all[(at + h + all.length) % all.length].id);
      }
      if (e.code === "Enter" && !(e.target instanceof HTMLButtonElement))
        game.begin(hud.get().classId, arena, 0, "fight", fight);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [game, arena, fight, settings]);
  return null;
}
