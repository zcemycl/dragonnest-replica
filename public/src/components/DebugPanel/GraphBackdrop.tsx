import { GRAPH, PHASES } from "@/constants";
import { baseClip } from "@/game";
import { useDebug } from "@/hooks";
import type { GraphBackdropProps, PhaseStripProps } from "@/types";

const BONE = (a: number) => `rgb(239 230 212 / ${a})`;
const { w, h, pad, grid } = GRAPH;

/** The move's phases (from the art scripts) as named bands along the bottom. */
export function PhaseStrip({ moveKey, n, x, top }: PhaseStripProps) {
  const classId = useDebug((s) => s.classId),
    ph = PHASES[classId][baseClip(moveKey)],
    edges = ph ? [0, ...ph.cuts, n] : [];
  return ph?.names.map((name, i) => (
    <g key={name}>
      <rect
        x={x(edges[i])}
        y={top}
        width={x(edges[i + 1]) - x(edges[i])}
        height={pad.b}
        fill={BONE(i % 2 ? 0.07 : 0.14)}
      />
      <text
        x={(x(edges[i]) + x(edges[i + 1])) / 2}
        y={top + pad.b - 5}
        fontSize={9}
        textAnchor="middle"
        fill={BONE(0.6)}
      >
        {name}
      </text>
    </g>
  ));
}

/** The move's phases along the bottom and the speed grid. */
export function GraphBackdrop({ moveKey, n, x, y }: GraphBackdropProps) {
  return (
    <>
      <PhaseStrip moveKey={moveKey} n={n} x={x} top={h - pad.b} />
      {grid.map((g) => (
        <g key={g}>
          <line
            x1={pad.l}
            x2={w - pad.r}
            y1={y(g)}
            y2={y(g)}
            stroke={BONE(g === 1 ? 0.45 : 0.12)}
            strokeDasharray={g === 1 ? undefined : "2 3"}
          />
          <text
            x={pad.l - 4}
            y={y(g) + 3}
            fontSize={9}
            textAnchor="end"
            fill={BONE(0.55)}
          >
            ×{g}
          </text>
        </g>
      ))}
    </>
  );
}
