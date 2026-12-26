import { REACH } from "@/constants";
import type { HitReachProps } from "@/types";
import { Choice } from "./Choice";
import { NumSlider } from "./controls";

/** How far off a projectile lands: one number, or a range to aim within. */
export function HitReach({ reach, onChange }: HitReachProps) {
  const one = typeof reach === "number",
    [near, far] = one ? [reach, reach] : reach,
    half = Math.round(far) / 2;
  return (
    <>
      <Choice
        label="Distance"
        value={!one}
        options={[
          ["One number", false],
          ["Range", true],
        ]}
        hint={
          one
            ? "Always lands this far ahead."
            : "Lands where you aim, between the two. Aimed past Max, it goes for the most enemies in front."
        }
        onChange={(v) => onChange(v ? [half, far] : far)}
      />
      {one ? (
        <NumSlider
          label="Lands"
          value={reach}
          unit="m"
          {...REACH}
          onChange={onChange}
        />
      ) : (
        <>
          <NumSlider
            label="Min"
            value={near}
            unit="m"
            {...REACH}
            onChange={(v) => onChange([v, Math.max(v, far)])}
          />
          <NumSlider
            label="Max"
            value={far}
            unit="m"
            {...REACH}
            onChange={(v) => onChange([Math.min(near, v), v])}
          />
        </>
      )}
    </>
  );
}
