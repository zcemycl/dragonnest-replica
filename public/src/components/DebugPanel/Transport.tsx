import { useDebugPanel, usePlayhead } from "@/hooks";
import type { TransportProps } from "@/types";
import { PanelButton } from "./controls";

/** Hold the scene at a frame of the move, play or pause it, step a frame either way, or stop its loop. */
export function Transport({ moveKey: key, children }: TransportProps) {
  const { game } = useDebugPanel(),
    { n, here, paused, frame } = usePlayhead(key),
    tools = game.debugTools;
  const step = (d: number) =>
    tools.scrub(Math.min(n, Math.max(0, frame + d)) / n);
  return (
    <>
      <input
        type="range"
        className="accent-gold"
        min={0}
        max={n}
        step={1}
        value={frame}
        title="Hold the move at a frame"
        onChange={(e) => tools.scrub(Number(e.target.value) / n)}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <PanelButton
          onClick={() => (here ? tools.togglePause() : tools.play(key))}
        >
          {here && !paused ? "❚❚ Pause" : "▶ Play"}
        </PanelButton>
        <PanelButton title="One frame back" onClick={() => step(-1)}>
          ◀ frame
        </PanelButton>
        <PanelButton title="One frame on" onClick={() => step(1)}>
          frame ▶
        </PanelButton>
        {children}
        <PanelButton
          className="ml-auto"
          disabled={!here}
          onClick={() => tools.stop()}
        >
          ■ Stop
        </PanelButton>
      </div>
    </>
  );
}
