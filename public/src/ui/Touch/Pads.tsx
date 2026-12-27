import { useRef, useState } from "react";
import { type Game } from "@/game";
import { STICK, STICK_SIDE } from "@/constants";
import { capturePointer } from "./capture";

export function Pads({ game }: { game: Game }) {
  const stick = useRef<{ id: number; x: number; y: number } | null>(null),
    looks = useRef(new Map<number, { x: number; y: number }>());
  const [knob, setKnob] = useState<{
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);
  const end = (e: React.PointerEvent) => {
    if (stick.current?.id === e.pointerId) {
      stick.current = null;
      game.setStick(null);
      setKnob(null);
    }
    looks.current.delete(e.pointerId);
  };
  return (
    <div
      className="pointer-events-auto absolute inset-0 touch-none"
      onPointerDown={(e) => {
        capturePointer(e);
        if (!stick.current && e.clientX < window.innerWidth * STICK_SIDE) {
          stick.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          setKnob({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
        } else looks.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }}
      onPointerMove={(e) => {
        const s = stick.current;
        if (s?.id === e.pointerId) {
          let dx = e.clientX - s.x,
            dy = e.clientY - s.y;
          const d = Math.hypot(dx, dy);
          if (d > STICK) {
            dx *= STICK / d;
            dy *= STICK / d;
          }
          game.setStick(-dx / STICK, -dy / STICK);
          setKnob({ x: s.x, y: s.y, dx, dy });
          return;
        }
        const l = looks.current.get(e.pointerId);
        if (!l) return;
        game.touchLook(e.clientX - l.x, e.clientY - l.y, e.timeStamp);
        l.x = e.clientX;
        l.y = e.clientY;
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {knob ? (
        <div
          className="absolute size-32 -translate-1/2 rounded-full border-2 border-white/30 bg-ink/30"
          style={{ left: knob.x, top: knob.y }}
        >
          <div
            className="absolute top-1/2 left-1/2 size-14 -translate-1/2 rounded-full border-2 border-white/60 bg-white/25"
            style={{ marginLeft: knob.dx, marginTop: knob.dy }}
          />
        </div>
      ) : (
        <div
          aria-hidden
          className="absolute bottom-6 left-8 grid size-28 place-items-center rounded-full border-2 border-white/15 text-xs text-white/40"
        >
          Move
        </div>
      )}
    </div>
  );
}
