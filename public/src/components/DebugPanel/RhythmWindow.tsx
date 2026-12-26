import { SPEED_RANGE, WINDOWS } from "@/constants";
import {
  baseClip,
  flattenDraft,
  isTimingDirty,
  playedSeconds,
  setDraftSpeed,
  setTiming,
} from "@/game";
import { useDebug, usePlayhead } from "@/hooks";
import type { MoveKeyProps } from "@/types";
import { PanelButton, SpeedSlider } from "./controls";
import { SetButton } from "./SetButton";
import { SpeedGraph } from "./SpeedGraph";
import { Transport } from "./Transport";
import { DebugWindow } from "./Window";

function RhythmEditor({ moveKey: key }: MoveKeyProps) {
  const name = useDebug((s) => s.pick?.[0] ?? key),
    speed = useDebug((s) => s.speed[key] ?? 1),
    dirty = useDebug(() => isTimingDirty(key)),
    { n, frame } = usePlayhead(key);
  return (
    <>
      <div className="text-bone/50 tabular-nums">
        {baseClip(key)} · frame {frame}/{n} · {playedSeconds(key).toFixed(2)}s
      </div>
      <SpeedSlider
        label="Overall speed"
        value={speed}
        range={SPEED_RANGE}
        onChange={(v) => setDraftSpeed(key, v)}
      />
      <SpeedGraph moveKey={key} />
      <Transport moveKey={key}>
        <PanelButton onClick={() => flattenDraft(key)}>Flat speed</PanelButton>
      </Transport>
      <SetButton name={name} dirty={dirty} commit={() => setTiming(key)} />
    </>
  );
}

/** Window 2: the picked move's speed over its length; Set hands it to the fight. */
export function RhythmWindow() {
  const pick = useDebug((s) => s.pick);
  return (
    <DebugWindow
      id="rhythm"
      title="Rhythm"
      w={WINDOWS.rhythm.w}
      extra={pick && <span className="truncate text-bone/80">{pick[0]}</span>}
    >
      {pick ? (
        <RhythmEditor moveKey={pick[1]} />
      ) : (
        <div className="text-bone/45">Pick a move in Animations.</div>
      )}
    </DebugWindow>
  );
}
