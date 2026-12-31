import { useEffect, useState } from "react";
import { useHud } from "@/game";
import { fpsRange } from "@/utils/fps";

/** How long each point of the graph covers, ms, and how many points it holds. */
const EVERY = 100,
  KEEP = 120,
  W = 160,
  H = 40;

/**
 * The frame rate and its graph, in a corner of every screen: whichever that screen leaves free. It
 * counts the browser's frames, so it holds in the lobby, the loading screen, any mode of the arena
 * and the menus alike. The scene preview has its own fuller panel, and this one steps aside for it.
 */
export function Fps() {
  const [rates, setRates] = useState<number[]>([]);
  const preview = useHud((s) => s.scene && s.phase === "play"),
    lobby = useHud((s) => s.phase === "select" || s.phase === "splash"),
    touch = useHud((s) => s.touch);
  // the lobby's title is top left (its Settings button makes room); on a touch screen the health
  // bars are top left, and the buttons above this spot on the right
  const corner = lobby
    ? "top-1 right-1"
    : touch
      ? "top-14 right-2"
      : "top-1 left-1";
  useEffect(() => {
    let frames = 0,
      from = performance.now(),
      raf = requestAnimationFrame(function count(now) {
        frames++;
        if (now - from >= EVERY) {
          const fps = (frames * 1000) / (now - from);
          // a tab that was hidden is not a slow frame
          if (now - from < 1000) setRates((r) => [...r.slice(1 - KEEP), fps]);
          frames = 0;
          from = now;
        }
        raf = requestAnimationFrame(count);
      });
    return () => cancelAnimationFrame(raf);
  }, []);
  if (preview || !rates.length) return null;
  const [bottom, top] = fpsRange(rates),
    line = rates
      .map(
        (v, i) =>
          `${(i / (KEEP - 1)) * W},${H - ((v - bottom) / (top - bottom)) * H}`,
      )
      .join(" ");
  return (
    <div
      className={`pointer-events-none absolute z-30 rounded-sm bg-ink/75 px-2 py-1 text-[10px] text-white tabular-nums ${corner}`}
    >
      <p className="text-xs font-semibold">
        {Math.round(rates.at(-1)!)} FPS · low {Math.round(Math.min(...rates))}
      </p>
      <div className="flex gap-1">
        <div className="flex flex-col justify-between text-right leading-none text-bone/70">
          <span>{top}</span>
          <span>{bottom}</span>
        </div>
        <svg width={W} height={H} className="overflow-visible">
          <polyline
            points={line}
            fill="none"
            stroke="#6ee787"
            strokeWidth="1.5"
          />
        </svg>
      </div>
    </div>
  );
}
