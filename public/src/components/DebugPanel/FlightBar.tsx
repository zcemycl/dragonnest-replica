import type { FlightBarProps } from "@/types";

/** A projectile in the air: solid where it strikes on its way, dashed where it does not; a diamond where it lands, to drag. */
export function FlightBar({
  from,
  to,
  y,
  color,
  way,
  lands,
  past,
  onPointerDown,
}: FlightBarProps) {
  return (
    <>
      <line
        className="pointer-events-none"
        x1={from}
        x2={to}
        y1={y}
        y2={y}
        stroke={color}
        strokeWidth={way ? 7 : 1.5}
        strokeDasharray={way ? undefined : "3 2"}
        opacity={way ? 0.5 : 0.9}
      />
      <path
        className="cursor-ew-resize"
        d={
          past
            ? `M${to - 5},${y - 6} l6,6 l-6,6`
            : `M${to},${y - 7} l7,7 l-7,7 l-7,-7 z`
        }
        fill={past || !lands ? "rgb(20 16 12)" : color}
        stroke={color}
        strokeWidth={1.5}
        onPointerDown={onPointerDown}
      />
    </>
  );
}
