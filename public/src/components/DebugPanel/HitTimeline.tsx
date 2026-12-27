import { GRAPH, HIT_TYPES, HIT_TYPE_LIST, TIMELINE } from "@/constants";
import { hitsOf } from "@/game";
import { useDebug, useHitTimeline, usePlayhead } from "@/hooks";
import type { MoveKeyProps } from "@/types";
import { PhaseStrip } from "./GraphBackdrop";
import { HitMark } from "./HitMark";
import { IFrameLane } from "./IFrameLane";

const BONE = (a: number) => `rgb(239 230 212 / ${a})`;
const { w, pad } = GRAPH,
  { h, top, lane } = TIMELINE,
  floor = h - pad.b,
  middle = (i: number) => top + lane * (i + 0.5);

/** The move's frames, like the Rhythm graph's, with a lane for each type of hit (a move can mix them) and one for its i-frames. */
export function HitTimeline({ moveKey }: MoveKeyProps) {
  const { n, here, frame } = usePlayhead(moveKey),
    hits = useDebug(() => hitsOf(moveKey)),
    focus = useDebug((s) => s.focus),
    t = useHitTimeline(moveKey, n);
  return (
    <svg
      ref={t.ref}
      viewBox={`0 0 ${w} ${h}`}
      className="h-auto w-full cursor-crosshair touch-none bg-black/30 select-none"
      onContextMenu={(e) => e.preventDefault()}
      {...t.handlers}
    >
      <PhaseStrip moveKey={moveKey} n={n} x={t.x} top={floor} />
      {HIT_TYPE_LIST.map((type, i) => (
        <g key={type}>
          <rect
            x={pad.l}
            y={top + lane * i + 1}
            width={w - pad.l - pad.r}
            height={lane - 2}
            fill={HIT_TYPES[type].css}
            opacity={0.09}
          />
          <text
            x={pad.l + 4}
            y={middle(i) + 3}
            fontSize={8}
            fill={HIT_TYPES[type].css}
            opacity={0.6}
          >
            {HIT_TYPES[type].name}
          </text>
        </g>
      ))}
      <IFrameLane
        moveKey={moveKey}
        n={n}
        top={top + lane * HIT_TYPE_LIST.length}
      />
      {Array.from({ length: n + 1 }, (_, f) => (
        <g key={f}>
          <line
            className="pointer-events-none"
            x1={t.x(f)}
            x2={t.x(f)}
            y1={floor - (f % 5 ? 4 : 8)}
            y2={floor}
            stroke={BONE(f % 5 ? 0.25 : 0.5)}
          />
          {f % 5 === 0 && (
            <text
              x={t.x(f)}
              y={9}
              fontSize={8}
              textAnchor="middle"
              fill={BONE(0.5)}
            >
              {f}
            </text>
          )}
        </g>
      ))}
      <text
        x={pad.l - 4}
        y={floor - 2}
        fontSize={8}
        textAnchor="end"
        fill={BONE(0.5)}
      >
        frame
      </text>
      {hits.map((hit, i) => (
        <HitMark
          key={i}
          hit={hit}
          i={i}
          n={n}
          on={focus === `hit:${i}`}
          x={t.x}
          y={middle(HIT_TYPE_LIST.indexOf(hit.type))}
          grab={t.grab}
          remove={t.remove}
        />
      ))}
      {here && (
        <line
          className="pointer-events-none"
          x1={t.x(frame)}
          x2={t.x(frame)}
          y1={0}
          y2={h}
          stroke="rgb(239 68 68)"
          strokeWidth={1.5}
        />
      )}
    </svg>
  );
}
