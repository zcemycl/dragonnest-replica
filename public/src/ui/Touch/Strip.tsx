import { useRef, useState } from "react";
import { classById, useHud, type Game, type Skill } from "@/game";
import { SKILL_HOLD } from "@/constants";
import { SkillIcon, css } from "../bits";

function SkillTile({
  game,
  s,
  i,
  cd,
}: {
  game: Game;
  s: Skill;
  i: number;
  cd: number;
}) {
  const timer = useRef(0),
    cast = useRef(false),
    [down, setDown] = useState(false);
  const go = () => {
    if (cast.current) return;
    cast.current = true;
    game.holdSkill(i, true);
  };
  const stop = (fire: boolean) => {
    clearTimeout(timer.current);
    setDown(false);
    if (fire) go(); // a quick tap: cast now
    if (cast.current) game.holdSkill(i, false);
    cast.current = false;
  };
  const k = cd / s.cd;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`${s.name}: ${s.desc}`}
      onPointerDown={() => {
        cast.current = false;
        setDown(true);
        timer.current = window.setTimeout(go, SKILL_HOLD);
      }}
      onPointerUp={() => stop(true)}
      onPointerCancel={() => stop(false)}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex w-[4.25rem] shrink-0 snap-start flex-col items-center gap-1 transition-transform select-none ${down ? "scale-92" : ""}`}
    >
      <span
        className="relative grid size-13 place-items-center overflow-hidden rounded-lg border-2 bg-ink/75"
        style={{ borderColor: css(s.tint[1]), color: css(s.tint[0]) }}
      >
        <span
          className="absolute inset-0 opacity-50"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${css(s.tint[1])}, ${css(s.tint[2])} 70%)`,
          }}
        />
        <SkillIcon kind={s.steps[0].kind} className="relative size-7" />
        {k > 0 && (
          <>
            <span
              className="absolute inset-0"
              style={{
                background: `conic-gradient(rgb(5 7 13 / 0.82) ${k * 360}deg, transparent 0)`,
              }}
            />
            <span className="absolute text-lg font-bold text-white tabular-nums">
              {Math.ceil(cd)}
            </span>
          </>
        )}
      </span>
      <span className="line-clamp-2 w-full text-center text-[0.68rem] leading-tight font-semibold text-white [text-shadow:0_1px_3px_black]">
        {s.name}
      </span>
    </button>
  );
}

/** Every skill of the class, in order, each with its name: no pages to flip on a phone. */
export function Strip({ game }: { game: Game }) {
  const c = classById(useHud((s) => s.classId)),
    cds = useHud((s) => s.cds);
  return (
    <div className="pointer-events-auto absolute bottom-2 flex touch-pan-x snap-x gap-1 overflow-x-auto overscroll-x-contain rounded-xl bg-ink/35 p-1.5 [scrollbar-width:none] landscape:right-56 landscape:left-[24%] portrait:inset-x-2 portrait:bottom-56">
      {c.skills.map((s, i) => (
        <SkillTile key={s.name} game={game} s={s} i={i} cd={cds[i] ?? 0} />
      ))}
    </div>
  );
}
