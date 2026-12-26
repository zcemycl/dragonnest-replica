import type {
  NumSliderProps,
  PanelButtonProps,
  SectionProps,
  SpeedSliderProps,
} from "@/types";

export function PanelButton({
  active = false,
  className = "",
  ...props
}: PanelButtonProps) {
  return (
    <button
      type="button"
      className={`px-2 py-1 disabled:opacity-40 ${active ? "bg-gold text-ink" : "bg-bone/10 hover:text-gold"} ${className}`}
      {...props}
    />
  );
}

export function TabButton({
  active = false,
  className = "",
  ...props
}: PanelButtonProps) {
  return (
    <button
      type="button"
      className={`-mb-px border-b-2 px-2 py-1 ${active ? "border-gold text-gold" : "border-transparent text-bone/60 hover:text-bone"} ${className}`}
      {...props}
    />
  );
}

/** A labelled group of rows, with an optional button on the label's line. */
export function Section({ label, action, children }: SectionProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-6 items-center justify-between text-bone/70">
        {label}
        {action}
      </div>
      {children}
    </div>
  );
}

/** A ×speed slider with a reset to ×1. */
export function SpeedSlider({
  label,
  value,
  range,
  onChange,
}: SpeedSliderProps) {
  return (
    <label className="grid grid-cols-[minmax(0,1fr)_8rem_3.2rem_1.2rem] items-center gap-2 py-0.5">
      <span className="truncate">{label}</span>
      <input
        type="range"
        className="accent-gold"
        {...range}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="text-right tabular-nums">×{value.toFixed(2)}</span>
      <button
        type="button"
        className={value === 1 ? "invisible" : "text-bone/70 hover:text-gold"}
        title="Back to ×1"
        onClick={() => onChange(1)}
      >
        ↺
      </button>
    </label>
  );
}

export function NumSlider({
  label,
  value,
  min,
  max,
  step,
  unit = "",
  onChange,
}: NumSliderProps) {
  return (
    <label className="grid grid-cols-[4.2rem_minmax(0,1fr)_3.4rem] items-center gap-2">
      <span className="text-bone/70">{label}</span>
      <input
        type="range"
        className="accent-cyan-300"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="text-right tabular-nums">
        {value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}
        {unit}
      </span>
    </label>
  );
}
