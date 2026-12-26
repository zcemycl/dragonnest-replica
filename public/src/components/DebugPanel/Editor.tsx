import { SPEED_RANGE } from "@/constants";
import { baseClip, draftSeconds, flattenDraft, setDraftSpeed } from "@/game";
import { useDebug, useDebugPanel, usePlayhead } from "@/hooks";
import type { MoveKeyProps } from "@/types";
import { PanelButton, SpeedSlider } from "./controls";
import { Hits } from "./Hits";
import { SpeedGraph } from "./SpeedGraph";

/** The picked move, looping on the hero: its overall speed, speed curve and hits; Set hands them to the fight. */
export function Editor({ moveKey: key }: MoveKeyProps) {
  const { game, pick, close } = useDebugPanel(),
    speed = useDebug((s) => s.speed[key] ?? 1),
    { n, here, paused, frame } = usePlayhead(key),
    tools = game.debugTools;
  const step = (d: number) =>
    tools.scrub(key, Math.min(n, Math.max(0, frame + d)) / n);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <PanelButton
          title="Back to the moves; changes stay unset"
          onClick={() => close(false)}
        >
          ◀ Moves
        </PanelButton>
        <strong className="text-sm text-gold">{pick?.[0]}</strong>
        <span className="ml-auto text-bone/50 tabular-nums">
          {baseClip(key)} · {frame}/{n} · {draftSeconds(key).toFixed(2)}s
        </span>
      </div>
      <SpeedSlider
        label="Overall speed"
        value={speed}
        range={SPEED_RANGE}
        onChange={(v) => setDraftSpeed(key, v)}
      />
      <SpeedGraph moveKey={key} />
      <input
        type="range"
        className="accent-gold"
        min={0}
        max={n}
        step={1}
        value={frame}
        title="Hold the move at a frame"
        onChange={(e) => tools.scrub(key, Number(e.target.value) / n)}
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
        <PanelButton onClick={() => flattenDraft(key)}>Flat speed</PanelButton>
      </div>
      <Hits moveKey={key} />
      <button
        type="button"
        className="bg-gold px-3 py-1.5 font-semibold text-ink hover:brightness-110"
        onClick={() => close(true)}
      >
        ✓ Set — try it in the fight
      </button>
    </div>
  );
}
