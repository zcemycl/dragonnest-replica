import { useEffect, useState } from "react";
import { useHud, type Game } from "@/game";

export function TopButtons({ game }: { game: Game }) {
  const practice = useHud((s) => s.practice),
    pace = useHud((s) => s.pace),
    [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const btn =
    "pointer-events-auto grid h-10 min-w-10 place-items-center rounded-lg border border-white/30 bg-ink/60 px-2.5 text-sm font-semibold text-white";
  return (
    <div className="absolute top-2 right-2 flex gap-2">
      {practice && (
        <button type="button" className={btn} onClick={() => game.touchView()}>
          View
        </button>
      )}
      {practice && (
        <button type="button" className={btn} onClick={() => game.touchPace()}>
          {pace === 0 ? "Stop" : pace === 1 ? "1×" : pace === 0.5 ? "½×" : "¼×"}
        </button>
      )}
      {practice && (
        <button
          type="button"
          className={btn}
          onClick={() => game.touchFreeze()}
        >
          {pace === 0 ? "Resume" : "Freeze"}
        </button>
      )}
      {document.fullscreenEnabled && (
        <button
          type="button"
          className={btn}
          aria-label={full ? "Leave full screen" : "Full screen"}
          onClick={() =>
            (full
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
            ).catch(() => undefined)
          }
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            {full ? (
              <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
            ) : (
              <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />
            )}
          </svg>
        </button>
      )}
      <button
        type="button"
        className={btn}
        aria-label="Pause"
        onClick={() => game.setPaused(true)}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="currentColor"
          aria-hidden
        >
          <rect x="6" y="4" width="4" height="16" rx="1" />
          <rect x="14" y="4" width="4" height="16" rx="1" />
        </svg>
      </button>
    </div>
  );
}
