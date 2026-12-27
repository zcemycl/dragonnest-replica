import {
  CLASSES,
  classById,
  costumeOf,
  hud,
  setCostume,
  sfx,
  useHud,
} from "@/game";
import { Key, css } from "../bits";

export function Classes() {
  const id = useHud((s) => s.classId),
    c = classById(id),
    costume = useHud((s) => s.costume),
    worn = costumeOf(c, costume),
    touch = useHud((s) => s.touch);
  return (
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
  );
}
