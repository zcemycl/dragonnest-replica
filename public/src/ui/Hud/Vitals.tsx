import { classById, useHud } from "@/game";

export function Vitals() {
  const hp = useHud((s) => s.hp),
    max = useHud((s) => s.maxHp),
    ward = useHud((s) => s.ward),
    arrows = useHud((s) => s.arrows),
    c = classById(useHud((s) => s.classId)),
    k = hp / max;
  return (
    <div className="w-56 md:w-72">
      <div className="mb-1 flex items-baseline justify-between [text-shadow:0_1px_4px_rgb(0_0_0/0.9)]">
        <span className="wide font-bold text-white">
          {c.name}
          {ward > 0 && (
            <span
              className="ml-2 text-sm font-semibold text-[#9cc4ff]"
              aria-label={`Ward: ${ward} parries left`}
            >
              Ward ×{ward}
            </span>
          )}
          {arrows > 0 && (
            <span
              className="ml-2 text-sm font-semibold text-[#b8f59a] tabular-nums"
              aria-label={`Sniper Stand: ${arrows} arrows left`}
            >
              Arrows ×{arrows}
            </span>
          )}
        </span>
        <span className="text-sm font-semibold text-white tabular-nums">
          {Math.ceil(hp)} / {max}
        </span>
      </div>
      <div
        className="relative h-4 -skew-x-20 overflow-hidden border border-white/30 bg-ink/80"
        role="progressbar"
        aria-label="Health"
        aria-valuenow={Math.ceil(hp)}
        aria-valuemax={max}
      >
        <span
          className="absolute inset-y-0 left-0 bg-white/70 transition-[width] duration-700"
          style={{ width: `${k * 100}%` }}
        />
        <span
          className={`absolute inset-y-0 left-0 bg-linear-to-b ${k < 0.3 ? "from-[#ff9a7a] to-[#c01a1a]" : "from-[#b8f27a] to-[#3a9a2a]"}`}
          style={{ width: `${k * 100}%` }}
        />
      </div>
    </div>
  );
}
