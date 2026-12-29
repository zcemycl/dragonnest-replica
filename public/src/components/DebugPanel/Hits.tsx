import {
  anchorName,
  HIT_ANCHORS,
  HIT_TYPES,
  HIT_TYPE_LIST,
  IFRAME,
} from "@/constants";
import {
  areHitsDirty,
  debug,
  hitsChanged,
  hitsOf,
  iframesOf,
  newHit,
  resetHits,
  rideOf,
  setHits,
  setHitsLive,
  setIFrames,
  setRide,
} from "@/game";
import { useDebug, usePlayhead } from "@/hooks";
import type { HitType, MoveKeyProps } from "@/types";
import { AerialChoice } from "./AerialChoice";
import { Choice } from "./Choice";
import { PanelButton, Section } from "./controls";
import { HitRow } from "./HitRow";
import { HitTimeline } from "./HitTimeline";
import { IFrameRows } from "./IFrameRows";
import { SetButton } from "./SetButton";
import { Transport } from "./Transport";

const RIDES = HIT_ANCHORS.map(([, on]) => on).filter((on) => on !== "spot");

/** The move's hits on its frame timeline, each a shape on what deals it: all the damage it does; and when nothing can hit him. Set hands them to the fight. */
export function Hits({ moveKey }: MoveKeyProps) {
  const hits = useDebug(() => hitsOf(moveKey)),
    ride = useDebug(() => rideOf(moveKey)),
    changed = useDebug(() => hitsChanged(moveKey)),
    dirty = useDebug(() => areHitsDirty(moveKey)),
    name = useDebug((s) => s.pick?.[0] ?? moveKey),
    classId = useDebug((s) => s.classId),
    { n, frame } = usePlayhead(moveKey);
  const add = (type: HitType) => {
    const at = hits.findIndex((h) => h.f > frame),
      i = at < 0 ? hits.length : at;
    setHits(moveKey, [
      ...hits.slice(0, i),
      newHit(moveKey, frame, type),
      ...hits.slice(i),
    ]);
    debug.set({ focus: `hit:${i}` });
  };
  const addIFrames = () => {
    const spans = iframesOf(moveKey),
      f = Math.min(frame, n - 1);
    setIFrames(moveKey, [...spans, { f, to: Math.min(n, f + IFRAME.frames) }]);
    debug.set({ focus: `iframe:${spans.length}` });
  };
  return (
    <Section
      label="Hits and i-frames"
      action={
        <PanelButton disabled={!changed} onClick={() => resetHits(moveKey)}>
          ↺ As made
        </PanelButton>
      }
    >
      <Choice
        label="Default"
        value={ride}
        options={RIDES.map((on) => [anchorName(classId, on), on] as const)}
        hint="What this move hits with: physical hits and projectiles."
        onChange={(on) => setRide(moveKey, on)}
      />
      <AerialChoice moveKey={moveKey} />
      <HitTimeline moveKey={moveKey} />
      <Transport moveKey={moveKey} />
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-bone/60">At frame {frame}</span>
        {HIT_TYPE_LIST.map((t) => (
          <PanelButton
            key={t}
            style={{ color: HIT_TYPES[t].css }}
            title={HIT_TYPES[t].hint}
            onClick={() => add(t)}
          >
            + {HIT_TYPES[t].name}
          </PanelButton>
        ))}
        <PanelButton
          style={{ color: IFRAME.css }}
          title={IFRAME.hint}
          onClick={addIFrames}
        >
          + {IFRAME.name}
        </PanelButton>
      </div>
      <div className="text-[10px] text-bone/45">
        {hits.length
          ? "Click a lane to add there · drag a mark · double-click removes."
          : "This move does no damage yet. Click a lane to add a hit."}
      </div>
      {hits.map((hit, i) => (
        <HitRow key={i} moveKey={moveKey} index={i} hit={hit} />
      ))}
      <IFrameRows moveKey={moveKey} />
      <SetButton
        name={name}
        dirty={dirty}
        commit={() => setHitsLive(moveKey)}
      />
    </Section>
  );
}
