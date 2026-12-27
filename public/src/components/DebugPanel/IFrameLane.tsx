import { GRAPH, IFRAME, TIMELINE } from "@/constants";
import { iframesOf } from "@/game";
import { useDebug, useIFrameLane } from "@/hooks";
import type { IFrameLaneProps } from "@/types";

const { w, pad } = GRAPH,
  { lane } = TIMELINE,
  GRIP = 4;

/** When nothing can hit him: a bar per stretch of i-frames, dragged by its middle or an end. */
export function IFrameLane({ moveKey, n, top }: IFrameLaneProps) {
  const spans = useDebug(() => iframesOf(moveKey)),
    focus = useDebug((s) => s.focus),
    { x, handlers } = useIFrameLane(moveKey, n);
  return (
    <g {...handlers}>
      <title>{IFRAME.hint}</title>
      <rect x={0} y={top} width={w} height={lane} fill="transparent" />
      <rect
        x={pad.l}
        y={top + 1}
        width={w - pad.l - pad.r}
        height={lane - 2}
        fill={IFRAME.css}
        opacity={0.09}
      />
      <text
        x={pad.l + 4}
        y={top + lane / 2 + 3}
        fontSize={8}
        fill={IFRAME.css}
        opacity={0.6}
      >
        {IFRAME.name}
      </text>
      {spans.map(({ f, to }, i) => {
        const color = focus === `iframe:${i}` ? "white" : IFRAME.css;
        return (
          <g key={i} fill={color}>
            <rect
              className="cursor-grab"
              x={x(f)}
              y={top + 3}
              width={x(to) - x(f)}
              height={lane - 6}
              opacity={0.4}
            />
            {[x(f), x(to) - GRIP].map((at, end) => (
              <rect
                key={end}
                className="cursor-ew-resize"
                x={at}
                y={top + 3}
                width={GRIP}
                height={lane - 6}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}
