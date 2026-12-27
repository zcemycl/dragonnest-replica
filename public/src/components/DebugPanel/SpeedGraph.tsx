import { GRAPH, HIT_TYPES } from "@/constants";
import { hitsOf, strikesAt } from "@/game";
import { useDebug, usePlayhead, useSpeedGraph } from "@/hooks";
import type { MoveKeyProps } from "@/types";
import { PanelButton } from "./controls";
import { GraphBackdrop } from "./GraphBackdrop";

const GOLD = "rgb(243 198 107)";
const { w, h, pad } = GRAPH;

/** The move's draft speed as a broken line: click to add a point, drag to move, double-click to remove. */
export function SpeedGraph({ moveKey }: MoveKeyProps) {
  const { n, here, frame, points } = usePlayhead(moveKey),
    hits = useDebug(() => hitsOf(moveKey)),
    g = useSpeedGraph(moveKey, n, points),
    line = points.map(([f, v]) => `${g.x(f)},${g.y(v)}`).join(" "),
    selected = g.sel === null ? null : points[g.sel],
    inner = g.sel !== null && g.sel > 0 && g.sel < points.length - 1;
  return (
    <div className="flex flex-col gap-1">
      <svg
        ref={g.ref}
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full cursor-crosshair touch-none bg-black/30 select-none"
        onContextMenu={(e) => e.preventDefault()}
        {...g.handlers}
      >
        <GraphBackdrop moveKey={moveKey} n={n} x={g.x} y={g.y} />
        <polygon
          points={`${g.x(0)},${g.y(1)} ${line} ${g.x(n)},${g.y(1)}`}
          fill="rgb(243 198 107 / 0.16)"
        />
        <polyline points={line} fill="none" stroke={GOLD} strokeWidth={2} />
        {hits.map((hit, i) => (
          <line
            key={i}
            x1={g.x(Math.min(n, strikesAt(hit)))}
            x2={g.x(Math.min(n, strikesAt(hit)))}
            y1={pad.t}
            y2={h - pad.b}
            stroke={HIT_TYPES[hit.type].css}
            strokeDasharray="3 2"
          />
        ))}
        {here && (
          <line
            x1={g.x(frame)}
            x2={g.x(frame)}
            y1={0}
            y2={h}
            stroke="rgb(239 68 68)"
            strokeWidth={1.5}
          />
        )}
        {points.map(([f, v], i) => (
          <circle
            key={i}
            cx={g.x(f)}
            cy={g.y(v)}
            r={i === g.sel ? 6 : 5}
            className="cursor-grab"
            fill={i === g.sel ? "white" : GOLD}
            stroke="rgb(20 16 12)"
            strokeWidth={1.5}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button === 2) g.remove(i);
              else g.grab(i, e);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              g.remove(i);
            }}
          >
            <title>{`frame ${f} · ×${v.toFixed(2)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex min-h-6 items-center gap-2 text-bone/60">
        {selected ? (
          <>
            Frame <b className="text-bone tabular-nums">{selected[0]}</b> ·
            <b className="text-gold tabular-nums">×{selected[1].toFixed(2)}</b>
            {inner && (
              <PanelButton onClick={() => g.remove(g.sel!)}>
                Remove point
              </PanelButton>
            )}
          </>
        ) : (
          "Click to add a point · drag · double-click removes"
        )}
      </div>
    </div>
  );
}
