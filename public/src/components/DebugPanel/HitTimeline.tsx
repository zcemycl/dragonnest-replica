import { GRAPH, TIMELINE } from "@/constants";
import { hitsOf } from "@/game";
import { useDebug, useHitTimeline, usePlayhead } from "@/hooks";
import type { MoveKeyProps } from "@/types";
import { PhaseStrip } from "./GraphBackdrop";

const CYAN = "rgb(103 232 249)",
  INK = "rgb(20 16 12)",
  BONE = (a: number) => `rgb(239 230 212 / ${a})`;
const { w, pad } = GRAPH,
  { h, mark } = TIMELINE,
  floor = h - pad.b;

/** The move's frames, like the Rhythm graph's: each hit is a numbered mark on the frame it lands on. */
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
      {Array.from({ length: n + 1 }, (_, f) => (
        <g key={f}>
          <line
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
      {hits.map((hit, i) => {
        const on = focus === `hit:${i}`,
          color = on ? "white" : CYAN;
        return (
          <g
            key={i}
            className="cursor-grab"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button === 2) t.remove(i);
              else t.grab(i, e);
            }}
          >
            <line
              x1={t.x(hit.f)}
              x2={t.x(hit.f)}
              y1={mark}
              y2={floor}
              stroke={color}
              strokeWidth={on ? 2 : 1.5}
            />
            <circle
              cx={t.x(hit.f)}
              cy={mark}
              r={8}
              fill={color}
              stroke={INK}
              strokeWidth={1.5}
            />
            <text
              x={t.x(hit.f)}
              y={mark + 3}
              fontSize={9}
              fontWeight={700}
              textAnchor="middle"
              fill={INK}
            >
              {i + 1}
            </text>
            <title>{`Hit ${i + 1} · frame ${hit.f}`}</title>
          </g>
        );
      })}
      {here && (
        <line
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
