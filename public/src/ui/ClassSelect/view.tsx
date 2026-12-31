import { classById, sfx, useHud, type Game } from "@/game";
import type { FightMode } from "@/types";
import { UiIcon, tintVars } from "../bits";
import { ClassSelectController } from "./controller";
import { Footer } from "./Footer";
import { Kit } from "./Kit";
import { Roster } from "./Roster";
import { Settings } from "./Settings";

export function ClassSelectView({
  game,
  arena,
  setArena,
  fight,
  setFight,
  settings,
  setSettings,
}: {
  game: Game;
  arena: number;
  setArena: (n: number) => void;
  fight: FightMode;
  setFight: (m: FightMode) => void;
  settings: boolean;
  setSettings: (open: boolean) => void;
}) {
  const id = useHud((s) => s.classId),
    costume = useHud((s) => s.costume),
    picked = useHud((s) => s.picked),
    c = classById(id);
  return (
    <div
      className={`pointer-events-none absolute inset-0 grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-x-6 gap-y-3 overflow-hidden bg-(image:--lobby-shade) p-4 md:p-7 lg:bg-(image:--lobby-shade-wide) [@media(max-height:500px)]:gap-y-1 [@media(max-height:500px)]:p-3 ${picked ? "lg:grid-cols-[1fr_20rem]" : ""}`}
      style={tintVars(c.tint)}
    >
      <ClassSelectController
        game={game}
        id={id}
        costume={costume}
        arena={arena}
        fight={fight}
        settings={settings}
      />
      {/* the right of the header is left for the frame rate graph */}
      <header className="col-span-full flex items-start justify-between gap-3 pr-48">
        <h1 className="font-title text-xl text-gold md:text-2xl [@media(max-height:500px)]:text-lg">
          Awakening Arena
        </h1>
        <button
          type="button"
          onClick={() => {
            sfx.unlock();
            sfx.ui();
            setSettings(true);
          }}
          className="pointer-events-auto flex items-center gap-2 rounded-sm border border-bone/25 bg-ink/70 px-4 py-2 text-sm font-semibold text-bone/75 transition hover:border-bone/55 hover:text-white"
        >
          <UiIcon name="settings" />
          Settings
        </button>
      </header>

      <Roster game={game} />

      <Kit />

      <Footer
        game={game}
        arena={arena}
        setArena={setArena}
        fight={fight}
        setFight={setFight}
      />

      {settings && <Settings onClose={() => setSettings(false)} />}
    </div>
  );
}
