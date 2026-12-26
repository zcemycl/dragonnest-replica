import { NEW_TICK, TICK_FIELDS, ZONE_EFFECTS } from "@/constants";
import type { HitLandingProps } from "@/types";
import { Choice } from "./Choice";
import { NumSlider } from "./controls";

/** What becomes of the area where a projectile landed: gone at once, or it stays and keeps striking. */
export function HitLanding({ land, onChange }: HitLandingProps) {
  const { tick, inside, shape } = land;
  return (
    <>
      <Choice
        label="Then"
        value={!!tick}
        options={[
          ["Gone", false],
          ["Stays", true],
        ]}
        onChange={(v) => onChange({ shape, tick: v ? NEW_TICK : undefined })}
      />
      {tick && (
        <>
          {TICK_FIELDS.map(({ key, label, range }) => (
            <NumSlider
              key={key}
              label={label}
              value={tick[key]}
              unit="s"
              {...range}
              onChange={(v) =>
                onChange({ ...land, tick: { ...tick, [key]: v } })
              }
            />
          ))}
          <Choice
            label="Inside"
            value={inside ?? null}
            options={ZONE_EFFECTS}
            hint="What the area does to monsters standing in it."
            onChange={(v) => onChange({ ...land, inside: v ?? undefined })}
          />
        </>
      )}
    </>
  );
}
