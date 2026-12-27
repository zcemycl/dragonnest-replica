import { useEffect, useState } from "react";
import {
  ARENAS,
  CLASSES,
  barRows,
  classById,
  costumeOf,
  hud,
  setCostume,
  sfx,
  useHud,
  type Game,
} from "@/game";
import type { FightMode } from "@/types";
import { GoldButton, Key, SkillIcon, css, tintVars } from "./bits";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="];
const FIGHT_MODES: { id: FightMode; name: string }[] = [
  { id: "normal", name: "Normal" },
  { id: "abyss", name: "Abyss" },
];

export function ClassSelect({ game }: { game: Game }) {
  const id = useHud((s) => s.classId),
    [arena, setArena] = useState(Math.min(hud.get().arena, ARENAS.length - 1)),
    [fight, setFight] = useState(hud.get().fight);
  const c = classById(id),
    more = Math.max(0, c.skills.length - 5);
  const costume = useHud((s) => s.costume),
    worn = costumeOf(c, costume),
    touch = useHud((s) => s.touch);
  // Long kits show their first five and a count; the bar in the arena has them all.
  const skills = [
    ...barRows(c)
      .flatMap((row) => row.map((i, at) => ({ s: c.skills[i], key: KEYS[at] })))
      .slice(0, 5),
    ...(c.awakening ? [{ s: c.awakening, key: "R" }] : []),
  ];

  useEffect(() => {
    game.preview(id);
  }, [game, id, costume]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const i = CLASSES.findIndex((x) => x.id === hud.get().classId),
        d = e.code === "ArrowDown" ? 1 : e.code === "ArrowUp" ? -1 : 0;
      if (d) {
        e.preventDefault();
        sfx.unlock();
        sfx.ui();
        hud.set({
          classId: CLASSES[(i + d + CLASSES.length) % CLASSES.length].id,
        });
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
  }, [game, arena, fight]);

  return (
    <div
      className="pointer-events-none absolute inset-0 grid grid-cols-[minmax(0,11rem)_1fr] grid-rows-[auto_minmax(0,1fr)_auto] gap-x-6 gap-y-3 overflow-hidden bg-(image:--lobby-shade) p-4 md:p-7 lg:bg-(image:--lobby-shade-wide) [@media(max-height:500px)]:gap-y-1 [@media(max-height:500px)]:p-3 lg:grid-cols-[12rem_1fr_20rem]"
      style={tintVars(c.tint)}
    >
      <header className="col-span-full flex items-baseline justify-between gap-4">
        <h1 className="font-title text-xl text-gold md:text-2xl [@media(max-height:500px)]:text-lg">
          Awakening Arena
        </h1>
        <p className="hidden text-sm text-bone/70 md:block [@media(max-height:500px)]:hidden">
          Four waves, one very full gauge
        </p>
      </header>

      <nav
        aria-label="Classes"
        className="pointer-events-auto flex flex-col justify-center gap-0.5"
      >
        {CLASSES.map((x) => {
          const on = x.id === id;
          return (
            <button
              key={x.id}
              type="button"
              aria-pressed={on}
              style={{ "--row": css(x.tint[1]) } as React.CSSProperties}
              onClick={() => {
                sfx.unlock();
                sfx.ui();
                hud.set({ classId: x.id });
              }}
              className={`group relative flex items-center gap-3 py-1.5 pl-4 text-left transition-all lg:py-2 [@media(max-height:660px)]:py-0.5 ${on ? "translate-x-2 text-lg font-bold text-white" : "text-base text-bone/65 hover:translate-x-1 hover:text-white"}`}
            >
              <span
                className={`absolute inset-y-1 left-0 w-0.5 bg-(--row) transition-all ${on ? "shadow-[0_0_14px_2px_var(--row)]" : "opacity-40"}`}
              />
              <span className="wide">{x.name}</span>
            </button>
          );
        })}
        {c.costumes && c.costumes.length > 1 && (
          <div className="mt-5 flex flex-col gap-1.5 pl-4 [@media(max-height:500px)]:mt-2">
            <p className="wide text-xs text-bone/55">Costume</p>
            <div
              role="radiogroup"
              aria-label="Costume"
              className="flex flex-col gap-1.5"
            >
              {c.costumes.map((x) => {
                const on = x.id === worn?.id;
                return (
                  <button
                    key={x.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    title={x.note}
                    onClick={() => {
                      sfx.unlock();
                      sfx.ui();
                      setCostume(x.id);
                    }}
                    className={`flex items-center gap-2.5 rounded-sm border bg-ink/60 py-1.5 pr-3 pl-2 text-left text-sm transition ${on ? "border-(--tint) text-white shadow-[0_0_14px_var(--tint)]" : "border-bone/20 text-bone/70 hover:border-bone/45 hover:text-white"}`}
                  >
                    <span
                      aria-hidden
                      className="relative size-6 shrink-0 overflow-hidden rounded-full border border-bone/30"
                      style={{ background: css(x.swatch[0]) }}
                    >
                      <span
                        className="absolute inset-y-0 right-0 w-1/3"
                        style={{ background: css(x.swatch[1]) }}
                      />
                    </span>
                    <span className="font-semibold">{x.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs leading-snug text-bone/60 [@media(max-height:660px)]:hidden">
              {worn?.note}
            </p>
            <p
              className={`hidden text-xs text-bone/45 ${touch ? "" : "md:block"}`}
            >
              <Key>←</Key> <Key>→</Key> to change
            </p>
          </div>
        )}
      </nav>

      <div className="hidden lg:block" />

      <section
        key={id}
        className="pointer-events-auto hidden animate-rise [@media(max-height:500px)]:!hidden max-h-full min-h-0 flex-col justify-center gap-4 self-center overflow-hidden [@media(max-height:799px)]:gap-2 md:flex md:max-lg:col-start-2 md:max-lg:row-start-2 md:max-lg:w-64 md:max-lg:justify-self-end"
      >
        <p className="text-sm leading-relaxed text-bone/85 [@media(max-height:699px)]:hidden">
          {c.blurb}
        </p>
        <ul className="flex flex-col gap-3 [@media(max-height:799px)]:gap-1">
          {skills.map(({ s, key }) => (
            <li
              key={s.name}
              title={s.desc}
              className="grid grid-cols-[2.5rem_1fr] items-center gap-3"
            >
              <span
                className="grid size-10 place-items-center rounded-full border bg-ink/60"
                style={{
                  borderColor: css(s.tint[1]),
                  color: css(s.tint[0]),
                  boxShadow: `inset 0 0 12px ${css(s.tint[2])}`,
                }}
              >
                <SkillIcon kind={s.steps[0].kind} className="size-5" />
              </span>
              <span>
                <span className="flex items-center gap-2 font-semibold text-white">
                  <Key>{key}</Key>
                  {s.name}
                </span>
                <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-bone/70 [@media(max-height:899px)]:hidden">
                  {s.desc}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {more > 0 && (
          <p className="text-sm text-bone/60">
            +{more} more skills on the bar{touch ? "" : " (Z switches rows)"}
          </p>
        )}
      </section>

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
            <GoldButton
              onClick={() => game.begin(id, arena, 0, "fight", fight)}
            >
              Enter the arena
            </GoldButton>
          </div>
        </div>
      </footer>
    </div>
  );
}
