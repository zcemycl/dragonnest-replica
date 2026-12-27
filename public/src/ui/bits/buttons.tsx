import type { ButtonHTMLAttributes, ReactNode } from "react";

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
