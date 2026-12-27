import { useState } from "react";
import { MOUSE_MAX, useHud } from "@/game";

export function Combo() {
  const n = useHud((s) => s.combo);
  if (n < 3) return null;
  return (
    <div className="absolute top-[42%] right-6 text-right italic md:right-12">
      <span
        key={n}
        className="inline-block animate-pop text-6xl font-extrabold text-white tabular-nums [text-shadow:0_0_22px_#ff8a1e,0_3px_0_#7a2a04] md:text-8xl"
      >
        {n}
      </span>
      <span className="wide block text-lg font-bold text-gold [text-shadow:0_2px_4px_black]">
        hits
      </span>
    </div>
  );
}

export function Boss() {
  const b = useHud((s) => s.boss),
    touch = useHud((s) => s.touch);
  if (!b) return null;
  return (
    <div
      className={`absolute inset-x-0 mx-auto animate-rise text-center ${touch ? "top-2 w-[min(40rem,42vw)]" : "top-5 w-[min(40rem,80vw)]"}`}
    >
      <p className="font-title text-lg text-gold [text-shadow:0_2px_6px_black] md:text-xl">
        {b.name}
      </p>
      <div
        className="relative mt-1 h-3.5 overflow-hidden border border-gold/60 bg-ink/80"
        role="progressbar"
        aria-label={b.name}
        aria-valuenow={Math.ceil((b.hp / b.max) * 100)}
      >
        <span
          className="absolute inset-y-0 left-0 bg-gold/80 transition-[width] duration-700"
          style={{ width: `${(b.hp / b.max) * 100}%` }}
        />
        <span
          className="absolute inset-y-0 left-0 bg-linear-to-b from-[#ff8a5a] to-[#a0101a]"
          style={{ width: `${(b.hp / b.max) * 100}%` }}
        />
      </div>
    </div>
  );
}

export function Notice() {
  const n = useHud((s) => s.notice),
    paused = useHud((s) => s.paused);
  if (!n || paused) return null;
  return (
    <div
      key={n.id}
      className="absolute inset-x-4 top-[20%] animate-notice text-center"
    >
      <p className="gilded text-4xl md:text-7xl">{n.text}</p>
      <p className="wide mt-2 text-base text-white [text-shadow:0_1px_6px_black] md:text-xl">
        {n.sub}
      </p>
    </div>
  );
}

export function Wave() {
  const w = useHud((s) => s.wave),
    all = useHud((s) => s.waves),
    foes = useHud((s) => s.foes),
    boss = useHud((s) => !!s.boss),
    touch = useHud((s) => s.touch);
  if (!w) return null;
  return (
    <div
      className={`absolute font-semibold text-white [text-shadow:0_1px_5px_black] ${touch ? "top-16 left-3 text-sm" : `left-5 md:left-8 ${boss ? "top-20 md:top-6" : "top-5"}`}`}
    >
      <p className="wide">
        Wave {w} of {all}
      </p>
      <p className="text-sm text-bone/90 tabular-nums">{foes} standing</p>
    </div>
  );
}

export function MouseSpeed() {
  const n = useHud((s) => s.mouse),
    id = useHud((s) => s.mouseNote),
    paused = useHud((s) => s.paused),
    [seen] = useState(id);
  if (id === seen) return null; // only after a change, not at the start of every run
  return (
    <div
      key={id}
      role="status"
      className={`${paused ? "invisible" : ""} absolute inset-x-0 bottom-36 mx-auto w-56 animate-note bg-ink/75 px-4 py-2.5 text-sm text-white`}
    >
      <p className="flex justify-between">
        <span>Turn speed</span>
        <span className="font-bold tabular-nums">{n}</span>
      </p>
      <div className="mt-1.5 h-1.5 bg-white/20">
        <span
          className="block h-full bg-gold"
          style={{ width: `${(n / MOUSE_MAX) * 100}%` }}
        />
      </div>
    </div>
  );
}
