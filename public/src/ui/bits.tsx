import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { StepKind, Tint } from "@/game";

export const css = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
export const tintVars = (t: Tint) =>
  ({
    "--core": css(t[0]),
    "--tint": css(t[1]),
    "--deep": css(t[2]),
  }) as React.CSSProperties;

const PATHS: Record<StepKind, ReactNode> = {
  channel: (
    <>
      <path d="M3 12h4" />
      <path d="m7 12 3-4 3 8 3-6 2 2h3" />
    </>
  ),
  guard: (
    <>
      <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z" />
      <path d="M8 10h8" />
      <path d="M8 13h8" />
    </>
  ),
  sniper: (
    <>
      <path d="M3 12h17" />
      <path d="m16 8 4 4-4 4" />
      <circle cx="11" cy="12" r="5" />
      <path d="M11 4v3M11 17v3" />
    </>
  ),
  rain: (
    <>
      <path d="m4 4 6 6M6 10h4V6" />
      <path d="m11 3 7 7M14 10h4V6" />
      <path d="m7 12 7 7M10 19h4v-4" />
    </>
  ),
  shower: (
    <>
      <path d="M3 19C5 5 13 2 19 13" />
      <path d="m14 11 5 2 1-5" />
      <path d="M11 21h10" />
    </>
  ),
  drill: (
    <>
      <path d="m4 4 15 15" />
      <path d="M19 11v8h-8" />
      <path d="M5 11c3 3 8-1 6-4M10 16c3 3 8-1 6-4" />
    </>
  ),
  dive: (
    <>
      <path d="m5 3 7 8 7-8" />
      <path d="M12 11v10" />
      <path d="m8 17 4 4 4-4" />
    </>
  ),
  soar: (
    <>
      <path d="M12 21v-4c-5 0-6-6 0-6s5-6-1-6" />
      <path d="m8 7 3-3 3 3" />
    </>
  ),
  ward: (
    <>
      <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z" />
      <path d="M12 8v8M9 11h6" />
    </>
  ),
  beacon: (
    <>
      <path d="M12 3c2 2 2 4 0 6-2-2-2-4 0-6z" />
      <path d="M12 9v12" />
      <path d="M8 14h8" />
      <path d="M5 6 3 4M19 6l2-2" />
    </>
  ),
  sanctum: (
    <>
      <ellipse cx="12" cy="18" rx="9" ry="3" />
      <path d="M8 16V9M12 17V4M16 16V7" />
    </>
  ),
  spin: (
    <>
      <path d="M20 7a9 9 0 1 0 1 7" />
      <path d="M21 3v5h-5" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  charge: (
    <>
      <path d="M3 12h13M3 7h7M3 17h7" />
      <path d="m13 5 8 7-8 7" />
    </>
  ),
  leap: (
    <>
      <path d="M4 15C5 5 15 3 18 12" />
      <path d="m14 10 4 4 3-5" />
      <path d="M3 20h18M8 17l-2 3M16 17l2 3" />
    </>
  ),
  waves: (
    <>
      <path d="M5 4c5 3 5 13 0 16" />
      <path d="M10 3c6 4 6 14 0 18" />
      <path d="M15 2c8 5 8 15 0 20" />
    </>
  ),
  beam: (
    <>
      <circle cx="5" cy="12" r="2.5" />
      <path d="M9 12h13M9 8.5l11-3M9 15.5l11 3" />
    </>
  ),
  meteor: (
    <>
      <circle cx="8" cy="16" r="4.5" />
      <path d="m12 12 8-9M9 9l5-6M15 15l6-6" />
    </>
  ),
  nova: (
    <>
      <path d="m12 2 2.2 7L21 7l-4 5 4 5-6.8-2L12 22l-2.2-7L3 17l4-5-4-5 6.8 2z" />
    </>
  ),
  vortex: (
    <>
      <path d="M12 12c0-3 5-3 5 1s-6 6-10 2S7 4 13 4s9 6 7 11" />
      <circle cx="12" cy="12" r=".6" />
    </>
  ),
  volley: (
    <>
      <path d="M3 21 20 4M14 4h6v6" />
      <path d="m3 13 8-8M11 21l8-8" />
    </>
  ),
  roller: (
    <>
      <circle cx="12" cy="12" r="5.5" />
      <circle cx="12" cy="12" r="1.6" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
    </>
  ),
  flurry: (
    <>
      <path d="M3 4 21 20M21 4 3 20M12 2v20" />
    </>
  ),
  pillars: (
    <>
      <path d="M5 21V11M12 21V3M19 21V8M2 21h20" />
      <path d="m9.5 6 2.5-3 2.5 3" />
    </>
  ),
  tornado: (
    <>
      <path d="M3 4h18M5 8.5h14M8 13h10M10 17h5M12 21h1" />
    </>
  ),
  blow: (
    <>
      <path d="M10 3h9v7c0 5-4.5 9-4.5 9S10 15 10 10z" />
      <path d="M2 8h5M2 12h6M2 16h5" />
    </>
  ),
  finisher: (
    <>
      <path d="M12 22 8.5 17V4L12 1.5 15.5 4v13z" />
      <path d="M5 17h14" />
    </>
  ),
  cross: (
    <>
      <path d="M12 2v17M6 7h12" />
      <path d="M3 21h18M7 19l-2 2M17 19l2 2" />
    </>
  ),
};
export const SkillIcon = ({
  kind,
  className,
}: {
  kind: StepKind;
  className?: string;
}) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {PATHS[kind]}
  </svg>
);

export const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-block min-w-6 rounded-sm border border-bone/30 bg-ink/70 px-1.5 py-0.5 text-center font-sans text-xs font-semibold text-bone">
    {children}
  </kbd>
);

export function GoldButton({
  quiet,
  className = "",
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { quiet?: boolean }) {
  const look = quiet
    ? "bg-ink/70 text-bone hover:bg-bone/15"
    : "bg-linear-to-b from-[#ffe6a6] via-gold to-[#c27a2a] text-[#2c1404] hover:brightness-110";
  return (
    <button
      type="button"
      className={`ribbon wide px-9 py-3 text-base font-bold transition active:scale-[0.98] ${look} ${className}`}
      {...p}
    />
  );
}

export const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
