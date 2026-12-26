import { FLOOR_PRESETS, FLOOR_SIZE, HIM_MARK, SPOT_MARK } from "@/constants";
import { outlineBox, stretch } from "@/game";
import { useFloorPad } from "@/hooks";
import type { FloorPadProps, FloorPoint } from "@/types";
import { NumSlider, PanelButton } from "./controls";

const line = (points: readonly FloorPoint[]) =>
  points.map(([x, z]) => `${x},${-z}`).join(" ");

const HIM = "rgb(92 255 122)";
/** The whole metres between two edges. */
const steps = (from: number, to: number) =>
  Array.from(
    { length: Math.floor(to) - Math.ceil(from) + 1 },
    (_, i) => Math.ceil(from) + i,
  );

/** Draw a floor area from above, a square to the metre: the green arrow is him, facing up, where he really stands. */
export function FloorPad(props: FloorPadProps) {
  const { points, him, onChange } = props,
    pad = useFloorPad(props),
    { span, top, drawing } = pad,
    px = span / 330, // one pixel on screen, about
    { w, len } = outlineBox(points),
    away = Math.hypot(...him),
    across = steps(-span / 2, span / 2),
    along = steps(-top, span - top);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1">
        <PanelButton
          active={drawing}
          className={drawing ? "" : "text-cyan-300"}
          onClick={pad.draw}
        >
          ✎ Draw
        </PanelButton>
        {FLOOR_PRESETS.map(([name, p]) => (
          <PanelButton key={name} onClick={() => pad.show(p)}>
            {name}
          </PanelButton>
        ))}
      </div>
      <div className="relative">
        <svg
          ref={pad.ref}
          data-pad
          viewBox={`${-span / 2} ${-top} ${span} ${span}`}
          className={`aspect-square w-full touch-none bg-black/40 select-none ${drawing ? "cursor-crosshair outline outline-cyan-300" : ""}`}
          onContextMenu={(e) => e.preventDefault()}
          {...pad.handlers}
        >
          <g stroke="rgb(239 230 212)" strokeWidth={px}>
            {across.map((v) => (
              <line
                key={v}
                x1={v}
                x2={v}
                y1={-top}
                y2={span - top}
                opacity={v ? 0.1 : 0.35}
              />
            ))}
            {along.map((v) => (
              <line
                key={v}
                x1={-span / 2}
                x2={span / 2}
                y1={v}
                y2={v}
                opacity={v ? 0.1 : 0.35}
              />
            ))}
          </g>
          <polygon
            points={line(points)}
            fill="rgb(103 232 249)"
            fillOpacity={drawing ? 0.08 : 0.25}
            className={drawing ? "" : "cursor-move"}
            onPointerDown={pad.grabAll}
          />
          {points.map(([x, z], i) => {
            const [bx, bz] = points[(i + 1) % points.length],
              ends = { x1: x, y1: -z, x2: bx, y2: -bz };
            return (
              <g
                key={i}
                opacity={drawing ? 0.35 : 1}
                className={drawing ? "" : "cursor-copy"}
                onPointerDown={(e) => pad.splitSide(e, i)}
              >
                <line
                  {...ends}
                  stroke="rgb(103 232 249)"
                  strokeWidth={2 * px}
                />
                <line {...ends} stroke="transparent" strokeWidth={10 * px} />
              </g>
            );
          })}
          {!drawing &&
            points.map(([x, z], i) => (
              <circle
                key={i}
                cx={x}
                cy={-z}
                r={(points.length > 16 ? 3 : 5) * px}
                fill="white"
                className="cursor-grab"
                onPointerDown={(e) => pad.grabCorner(e, i)}
                onDoubleClick={() => pad.removeCorner(i)}
              />
            ))}
          <g className="pointer-events-none" fontSize={10 * px}>
            {away > 0.05 && (
              <>
                <line
                  x1={0}
                  y1={0}
                  x2={him[0]}
                  y2={-him[1]}
                  stroke={HIM}
                  strokeWidth={px}
                  strokeDasharray={`${4 * px} ${4 * px}`}
                  opacity={0.6}
                />
                <polygon points={line(SPOT_MARK)} fill="rgb(192 132 252)" />
              </>
            )}
            <polygon
              points={line(HIM_MARK.map(([x, z]) => [x + him[0], z + him[1]]))}
              fill={HIM}
            />
            <text x={him[0] + 0.45 + 2 * px} y={-him[1] + 4 * px} fill={HIM}>
              you{away > 1 && ` · ${away.toFixed(1)} m away`}
            </text>
          </g>
          <polyline
            points={line(pad.path)}
            fill="none"
            stroke="white"
            strokeWidth={2 * px}
          />
        </svg>
        <span className="absolute top-1 right-1 flex gap-1">
          <PanelButton title="Closer" onClick={() => pad.zoomBy(-1)}>
            +
          </PanelButton>
          <PanelButton title="Further" onClick={() => pad.zoomBy(1)}>
            −
          </PanelButton>
        </span>
      </div>
      <div className="text-[10px] text-bone/45">
        {drawing
          ? "Press and drag the outline; it closes itself."
          : "Drag a corner, a side or all of it · right-click removes a corner · 1 square = 1 m."}
      </div>
      <NumSlider
        label="Width"
        value={w}
        unit="m"
        {...FLOOR_SIZE}
        onChange={(v) => onChange(stretch(points, v, len))}
      />
      <NumSlider
        label="Length"
        value={len}
        unit="m"
        {...FLOOR_SIZE}
        onChange={(v) => onChange(stretch(points, w, v))}
      />
    </div>
  );
}
