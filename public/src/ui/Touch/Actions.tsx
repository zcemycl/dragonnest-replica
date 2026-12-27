import { classById, useHud, type Game } from "@/game";
import { SkillIcon, tintVars } from "../bits";
import { Round } from "./Round";

export function Actions({ game }: { game: Game }) {
  const c = classById(useHud((s) => s.classId)),
    gauge = useHud((s) => s.gauge),
    ready = gauge >= 100;
  return (
    <div className="absolute right-3 bottom-3 size-52" style={tintVars(c.tint)}>
      <Round
        label="Attack"
        size="size-24"
        on={(d) => game.setAttack(d)}
        className="right-0 bottom-0 border-(--tint) bg-ink/55 shadow-[0_0_20px_var(--tint)]"
      >
        <SkillIcon kind="finisher" className="size-10 text-(--core)" />
      </Round>
      <Round
        label="Dodge"
        size="size-16"
        on={(d) => d && game.touchDodge()}
        className="right-28 bottom-1 border-white/40 bg-ink/55"
      >
        <span className="text-xs font-bold">Dodge</span>
      </Round>
      <Round
        label="Jump"
        size="size-16"
        on={(d) => d && game.touchJump()}
        className="right-4 bottom-28 border-white/40 bg-ink/55"
      >
        <span className="text-xs font-bold">Jump</span>
      </Round>
      {c.awakening && (
        <Round
          label={`${c.awakening.name} (awakening)`}
          size="size-16"
          on={(d) => d && game.cast("ult")}
          className={`right-24 bottom-22 border-(--tint) ${ready ? "animate-ready" : "opacity-60"}`}
          style={{
            background: ready
              ? "radial-gradient(circle, var(--tint), var(--deep))"
              : `conic-gradient(var(--tint) ${gauge * 3.6}deg, rgb(5 7 13 / 0.7) 0)`,
          }}
        >
          <SkillIcon kind="nova" className="size-7" />
        </Round>
      )}
    </div>
  );
}
