import {
  HIT_EFFECTS,
  HIT_FIELDS,
  THROW_FIELDS,
  ZONE_EFFECTS,
} from "@/constants";
import type { HitEffect, HitPartProps } from "@/types";
import { Choice } from "./Choice";
import { NumSlider } from "./controls";

const EFFECTS = Object.entries(HIT_EFFECTS).map(
  ([k, { name }]) => [name, k as HitEffect] as const,
);

/** What a hit does to a monster: damage, how it reels, whether it is carried along, and what an area does to those in it. */
export function HitDoes({ hit, n, edit }: HitPartProps) {
  const { f, to = f, tick, carry, effect } = hit,
    carries = carry !== undefined,
    name = HIT_EFFECTS[effect].name.toLowerCase();
  return (
    <>
      {[...HIT_FIELDS, ...(effect === "stagger" ? [] : THROW_FIELDS)].map(
        ({ key, label, range, unit }) => (
          <NumSlider
            key={key}
            label={label}
            value={hit[key]}
            unit={unit}
            {...range}
            onChange={(v) => edit({ [key]: v })}
          />
        ),
      )}
      <Choice
        label="Effect"
        value={effect}
        options={EFFECTS}
        hint={HIT_EFFECTS[effect].hint}
        onChange={(e) => edit({ ...HIT_EFFECTS[e].made, power: undefined })}
      />
      {hit.type === "physical" && (
        <Choice
          label="Enemy"
          value={carries}
          options={[
            ["Detach", false],
            ["Carry in front", true],
          ]}
          hint={
            carries
              ? `Held in front of you, then: ${name}. A later hit takes it over.`
              : `Let go at once: ${name} right away.`
          }
          onChange={(on) =>
            edit(
              on
                ? { carry: Math.min(n, to + 5), power: undefined }
                : { carry: undefined },
            )
          }
        />
      )}
      {carries && !tick && (
        <NumSlider
          label="Let go"
          value={carry}
          min={to}
          max={n}
          step={1}
          onChange={(v) => edit({ carry: v })}
        />
      )}
      {hit.type === "magic" && tick && (
        <Choice
          label="Inside"
          value={hit.inside ?? null}
          options={ZONE_EFFECTS}
          hint="What the area does to monsters standing in it."
          onChange={(v) => edit({ inside: v ?? undefined })}
        />
      )}
    </>
  );
}
