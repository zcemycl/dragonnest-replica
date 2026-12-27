import { classById, useHud, type Game } from "@/game";
import type { FightMode } from "@/types";
import { tintVars } from "../bits";
import { Classes } from "./Classes";
import { ClassSelectController } from "./controller";
import { Footer } from "./Footer";
import { Kit } from "./Kit";

export function ClassSelectView({
  game,
  arena,
  setArena,
  fight,
  setFight,
}: {
  game: Game;
  arena: number;
  setArena: (n: number) => void;
  fight: FightMode;
  setFight: (m: FightMode) => void;
}) {
  const id = useHud((s) => s.classId),
    costume = useHud((s) => s.costume),
    c = classById(id);
  return (
    <div
      className="pointer-events-none absolute inset-0 grid grid-cols-[minmax(0,11rem)_1fr] grid-rows-[auto_minmax(0,1fr)_auto] gap-x-6 gap-y-3 overflow-hidden bg-(image:--lobby-shade) p-4 md:p-7 lg:bg-(image:--lobby-shade-wide) [@media(max-height:500px)]:gap-y-1 [@media(max-height:500px)]:p-3 lg:grid-cols-[12rem_1fr_20rem]"
      style={tintVars(c.tint)}
    >
      <ClassSelectController
        game={game}
        id={id}
        costume={costume}
        arena={arena}
        fight={fight}
      />
      <header className="col-span-full flex items-baseline justify-between gap-4">
        <h1 className="font-title text-xl text-gold md:text-2xl [@media(max-height:500px)]:text-lg">
          Awakening Arena
        </h1>
        <p className="hidden text-sm text-bone/70 md:block [@media(max-height:500px)]:hidden">
          Four waves, one very full gauge
        </p>
      </header>

      <Classes />

      <div className="hidden lg:block" />

      <Kit />

      <Footer
        game={game}
        arena={arena}
        setArena={setArena}
        fight={fight}
        setFight={setFight}
      />
    </div>
  );
}
