import { useRef, useState } from "react";
import { capturePointer } from "./capture";

/** A round button that acts while it is held (on = finger down). */
export function Round({
  label,
  size,
  on,
  children,
  className = "",
  style,
}: {
  label: string;
  size: string;
  on: (down: boolean) => void;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [down, setDown] = useState(false);
  const held = useRef(false);
  const up = () => {
    if (!held.current) return;
    held.current = false;
    setDown(false);
    on(false);
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      style={style}
      onPointerDown={(e) => {
        capturePointer(e);
        held.current = true;
        setDown(true);
        on(true);
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
      className={`pointer-events-auto absolute grid touch-none place-items-center rounded-full border-2 text-white transition-transform select-none ${down ? "scale-90" : ""} ${size} ${className}`}
    >
      {children}
    </button>
  );
}
