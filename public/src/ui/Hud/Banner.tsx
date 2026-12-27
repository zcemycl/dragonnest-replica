import { useHud } from "@/game";
import { SkillIcon, tintVars } from "../bits";

/** Name, ribbon and a line of light running to the skill's emblem. */
export function SkillBanner() {
  const b = useHud((s) => s.banner),
    touch = useHud((s) => s.touch);
  if (!b) return null;
  return (
    <div
      key={b.id}
      className={`absolute inset-x-4 animate-banner md:inset-x-10 ${touch ? "top-[22%]" : "bottom-36 md:bottom-40"}`}
      style={tintVars(b.tint)}
    >
      <p
        className={`wide font-semibold text-white uppercase [text-shadow:0_1px_6px_rgb(0_0_0/0.9)] ${b.awakening ? "text-2xl md:text-4xl" : "text-lg md:text-2xl"}`}
      >
        {b.name}
      </p>
      <div className="mt-1 flex items-center">
        <span className="ribbon bg-linear-to-b from-(--tint) to-(--deep) px-5 py-1 text-sm font-semibold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">
          {b.ribbon}
        </span>
        <span className="h-0.5 flex-1 origin-left animate-line bg-linear-to-r from-(--tint) to-(--core) shadow-[0_0_12px_2px_var(--tint)]" />
        <span className="grid size-12 animate-badge place-items-center rounded-full border-2 border-(--tint) bg-ink/80 text-(--core) shadow-[0_0_18px_var(--tint)]">
          <SkillIcon kind={b.kind} className="size-6" />
        </span>
      </div>
    </div>
  );
}
