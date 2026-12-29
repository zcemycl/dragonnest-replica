import { CLIP_FPS, GRAPH, HIT_TYPES, TIMELINE } from "@/constants";
import type { HitMarkProps } from "@/types";
import { FlightBar } from "./FlightBar";

const INK = "rgb(20 16 12)",
  { lane } = TIMELINE,
  floor = TIMELINE.h - GRAPH.pad.b;

/** One hit in its lane: a numbered mark, a bar while it is live, a thin one while it repeats, dashes while it carries, and its flight. */
export function HitMark({ hit, i, n, on, y, x, grab, remove }: HitMarkProps) {
  const { f, to, tick, fly, carry, type, cue } = hit,
    color = on ? "white" : HIT_TYPES[type].css,
    stays = tick ?? fly?.land?.tick,
    since = fly && !tick ? (to ?? f) : f, // where what lasts begins
    end = Math.min(n, to ?? f);
  return (
    <g
      className={cue ? "cursor-pointer" : "cursor-grab"}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button === 2) remove(i);
        else grab(i, e);
      }}
    >
      {on && (
        <line
          className="pointer-events-none"
          x1={x(f)}
          x2={x(f)}
          y1={y}
          y2={floor}
          stroke="white"
        />
      )}
      {stays && since < n && (
        <rect
          className="pointer-events-none"
          x={x(since)}
          y={y - 2.5}
          width={x(Math.min(n, since + stays.secs * CLIP_FPS)) - x(since)}
          height={5}
          fill={color}
          opacity={0.45}
        />
      )}
      {fly && to && (
        <FlightBar
          from={x(f)}
          to={x(end)}
          y={y}
          color={color}
          way={!!fly.way}
          lands={!!fly.land}
          past={to > n}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            grab(i, e, "to");
          }}
        />
      )}
      {carry !== undefined && !tick && (
        <path
          className="pointer-events-none"
          d={`M${x(f)},${y} H${x(carry)} m0,-5 v10`}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeDasharray="3 2"
        />
      )}
      {to && !fly && (
        <rect
          className="cursor-ew-resize"
          x={x(f)}
          y={y - lane / 2 + 3}
          width={x(to) - x(f)}
          height={lane - 6}
          fill={color}
          opacity={0.3}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            grab(i, e, "to");
          }}
        />
      )}
      <circle
        cx={x(f)}
        cy={y}
        r={8}
        fill={color}
        stroke={INK}
        strokeWidth={1.5}
      />
      <text
        x={x(f)}
        y={y + 3}
        fontSize={9}
        fontWeight={700}
        textAnchor="middle"
        fill={INK}
      >
        {i + 1}
      </text>
      <title>{`Hit ${i + 1} · ${type} · frame ${f}${to ? (fly ? `, lands ${to}` : `-${to}`) : ""}${cue ? " · fired by the move" : ""}`}</title>
    </g>
  );
}
