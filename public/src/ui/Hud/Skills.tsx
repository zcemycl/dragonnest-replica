import { barRows, classById, skillMove, useHud, type Game } from "@/game";
import { BAR_LABELS } from "@/constants";
import { useOnlyMove } from "@/hooks";
import { SkillIcon, css, tintVars } from "../bits";

/** The bar along the bottom: twelve slots on 1-0, - and =; Z switches to the next row; R is the awakening, when the class has one. */
export function Skills({ game }: { game: Game }) {
  const c = classById(useHud((s) => s.classId)),
    cds = useHud((s) => s.cds),
    gauge = useHud((s) => s.gauge),
    page = useHud((s) => s.page),
    only = useOnlyMove()?.[1], // debug mode: the picked move turns the others off
    ready = gauge >= 100;
  const rows = barRows(c, BAR_LABELS.length),
    pages = rows.length;
  return (
    <div className="pointer-events-auto flex items-end gap-1.5 md:gap-2">
      {pages > 1 && (
        <button
          type="button"
          tabIndex={-1}
          title="Switch to the other row of skills"
          onClick={() => game.flipPage()}
          className="mr-1 flex h-13 w-10 flex-col items-center justify-center rounded-md border border-bone/30 bg-ink/75 text-white md:h-14"
        >
          <span className="rounded-sm bg-bone/20 px-1 text-xs font-bold">
            Z
          </span>
          <span className="mt-1 text-xs tabular-nums">
            {c.modes?.[page] ?? `${page + 1}/${pages}`}
          </span>
        </button>
      )}
      {BAR_LABELS.map((key, slot) => {
        const i = rows[page]?.[slot] ?? -1,
          s = c.skills[i];
        if (!s)
          return (
            <span
              key={key}
              className="relative grid size-11 place-items-center rounded-md border border-bone/10 bg-ink/40 md:size-14"
            >
              <span className="absolute top-0.5 left-1.5 text-xs font-bold text-bone/40">
                {key}
              </span>
            </span>
          );
        const k = (cds[i] ?? 0) / s.cd,
          off = !!only && skillMove(s) !== only;
        return (
          <button
            key={key}
            type="button"
            tabIndex={-1}
            title={`${s.name}: ${s.desc}`}
            disabled={off}
            onClick={() => game.cast(i)}
            className={`relative grid size-11 place-items-center overflow-hidden rounded-md border bg-ink/75 md:size-14 ${off ? "opacity-20 grayscale" : ""}`}
            style={{ borderColor: css(s.tint[1]), color: css(s.tint[0]) }}
          >
            <span
              className="absolute inset-0 opacity-50"
              style={{
                background: `radial-gradient(circle at 50% 35%, ${css(s.tint[1])}, ${css(s.tint[2])} 70%)`,
              }}
            />
            <SkillIcon
              kind={s.steps[0].kind}
              className="relative size-6 md:size-7"
            />
            {k > 0 && (
              <>
                <span
                  className="absolute inset-0"
                  style={{
                    background: `conic-gradient(rgb(5 7 13 / 0.82) ${k * 360}deg, transparent 0)`,
                  }}
                />
                <span className="absolute text-lg font-bold text-white tabular-nums">
                  {Math.ceil(cds[i])}
                </span>
              </>
            )}
            <span className="absolute top-0.5 left-1.5 text-xs font-bold text-white">
              {key}
            </span>
          </button>
        );
      })}
      {c.awakening && (
        <button
          type="button"
          tabIndex={-1}
          title={`${c.awakening.name}: ${c.awakening.desc}`}
          disabled={!!only && skillMove(c.awakening) !== only}
          onClick={() => game.cast("ult")}
          style={tintVars(c.tint)}
          className={`relative ml-1 grid size-14 place-items-center rounded-full md:size-18 ${ready ? "animate-ready text-white" : "text-bone/45"}`}
        >
          <span
            className="absolute inset-0 rounded-full"
            style={{
              background: `conic-gradient(var(--tint) ${gauge * 3.6}deg, rgb(239 230 212 / 0.15) 0)`,
            }}
          />
          <span
            className="absolute inset-1.5 rounded-full bg-ink"
            style={
              ready
                ? {
                    background:
                      "radial-gradient(circle, var(--tint), var(--deep))",
                  }
                : undefined
            }
          />
          <SkillIcon kind="finisher" className="relative size-7 md:size-9" />
          <span className="absolute -top-1.5 rounded-sm bg-ink px-1.5 text-xs font-bold text-white">
            R
          </span>
        </button>
      )}
    </div>
  );
}
