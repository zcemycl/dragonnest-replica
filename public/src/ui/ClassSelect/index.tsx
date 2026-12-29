import { type Game } from "@/game";
import { useClassSelectModel } from "./model";
import { ClassSelectView } from "./view";

export function ClassSelect({ game }: { game: Game }) {
  const { arena, setArena, fight, setFight, settings, setSettings } =
    useClassSelectModel();
  return (
    <ClassSelectView
      game={game}
      arena={arena}
      setArena={setArena}
      fight={fight}
      setFight={setFight}
      settings={settings}
      setSettings={setSettings}
    />
  );
}
