import { CLASSES, hud, sfx, useHud, type Game } from "@/game";
import { UiIcon, css } from "../bits";

/** Every character in the camp, by name. The same pick as clicking them in the scene. */
export function Roster({ game }: { game: Game }) {
  const id = useHud((s) => s.classId),
    picked = useHud((s) => s.picked);
  return (
    <div className="flex flex-col items-center gap-2 self-end justify-self-center lg:col-start-1 lg:row-start-2">
      {!picked && (
        <p className="text-sm font-semibold tracking-wide text-bone/80">
          Choose a character
        </p>
      )}
      <div
        role="radiogroup"
        aria-label="Character"
        className="pointer-events-auto flex gap-3"
      >
        {CLASSES.map((c) => {
          const on = picked && c.id === id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                sfx.unlock();
                sfx.ui();
                hud.set({ classId: c.id, picked: true });
                game.choose(c.id);
              }}
              className={`flex min-w-32 items-center justify-center gap-2 rounded-sm border bg-ink/70 px-5 py-2 font-title text-base transition ${on ? "text-white" : "border-bone/25 text-bone/75 hover:border-bone/55 hover:text-white"}`}
              style={
                on
                  ? {
                      borderColor: css(c.tint[1]),
                      boxShadow: `0 0 16px ${css(c.tint[2])}`,
                    }
                  : undefined
              }
            >
              <UiIcon name={c.id} />
              {c.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
