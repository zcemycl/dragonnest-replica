import { ARENAS, classById, sfx, useHud, type Game } from "@/game";
import { FIGHT_MODES } from "@/constants";
import type { FightMode } from "@/types";
import { GoldButton, css } from "../bits";

export function Footer({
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
    c = classById(id);
  return (
    <footer className="pointer-events-auto col-span-full flex flex-col items-center gap-4 [@media(max-height:500px)]:gap-2">
      <div key={id} className="animate-rise text-center">
        <h2 className="gilded text-4xl leading-tight md:text-6xl [@media(max-height:660px)]:text-4xl [@media(max-height:500px)]:text-3xl">
          {c.name}
        </h2>
        <p className="wide mt-1 text-sm text-(--core) md:text-base">
          {c.epithet}
        </p>
      </div>
      <div className="flex w-full flex-wrap items-center justify-center gap-x-8 gap-y-3 lg:justify-between">
        {ARENAS.length > 1 && (
          <div
            role="radiogroup"
            aria-label="Arena"
            className="flex flex-wrap justify-center gap-2"
          >
            {ARENAS.map((a, i) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={arena === i}
                title={a.sub}
                onClick={() => {
                  sfx.unlock();
                  sfx.ui();
                  setArena(i);
                }}
                className={`relative h-14 w-28 overflow-hidden [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-24 rounded-sm border text-left transition ${arena === i ? "border-gold shadow-[0_0_16px_rgb(243_198_107/0.45)]" : "border-bone/20 opacity-70 hover:opacity-100"}`}
                style={{
                  background: `linear-gradient(180deg, ${css(a.sky[0])}, ${css(a.sky[1])} 45%, ${css(a.sky[2])} 58%, ${css(a.ground[0])} 60%, ${css(a.ground[2])})`,
                }}
              >
                <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/90 to-transparent px-2 pt-4 pb-1 text-xs font-semibold text-white">
                  {a.name}
                </span>
              </button>
            ))}
          </div>
        )}
        <div role="radiogroup" aria-label="Mode" className="flex gap-2">
          {FIGHT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={fight === m.id}
              onClick={() => {
                sfx.unlock();
                sfx.ui();
                setFight(m.id);
              }}
              className={`rounded-sm border px-4 py-2 text-sm font-semibold transition ${fight === m.id ? "border-gold text-white shadow-[0_0_16px_rgb(243_198_107/0.45)]" : "border-bone/20 text-bone/70 hover:border-bone/45 hover:text-white"}`}
            >
              {m.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <GoldButton
            quiet
            onClick={() => game.begin(id, arena, 0, "practice", fight)}
          >
            Skill preview
          </GoldButton>
          <GoldButton
            quiet
            onClick={() => game.begin(id, arena, 0, "debug", fight)}
          >
            Debug mode
          </GoldButton>
          <GoldButton onClick={() => game.begin(id, arena, 0, "fight", fight)}>
            Enter the arena
          </GoldButton>
        </div>
      </div>
    </footer>
  );
}
