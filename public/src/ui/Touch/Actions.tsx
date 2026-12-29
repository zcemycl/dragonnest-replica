import { classById, useHud, type Game } from "@/game";
import { SkillIcon, tintVars } from "../bits";
import { Round } from "./Round";

export function Actions({ game }: { game: Game }) {
  const c = classById(useHud((s) => s.classId));
  return (
    <div className="absolute right-3 bottom-3 size-52" style={tintVars(c.tint)}>
      <Round
        label="Attack"
        size="size-24"
        on={(d) => game.setAttack(d)}
        className="right-0 bottom-0 border-(--tint) bg-ink/55 shadow-[0_0_20px_var(--tint)]"
      >
        <SkillIcon kind="attack" className="size-10 text-(--core)" />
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
    </div>
  );
}
