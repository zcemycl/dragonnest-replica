import {
  CLASS_DEBUFFS,
  DEBUFF_CHOICES,
  HIT_EFFECTS,
  HIT_FIELDS,
  THROW_FIELDS,
  ZONE_EFFECTS,
} from "@/constants";
import { useDebug } from "@/hooks";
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
    name = HIT_EFFECTS[effect].name.toLowerCase(),
    classId = useDebug((s) => s.classId),
    // one it already carries stays, to be taken off
    debuffs = DEBUFF_CHOICES.filter(
      ([, d]) => !d || d === hit.debuff || CLASS_DEBUFFS[classId].includes(d),
    );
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
        onChange={(e) =>
          edit({ ...HIT_EFFECTS[e].made, lift: undefined, power: undefined })
        }
      />
      {debuffs.length > 1 && (
        <Choice
          label="Debuff"
          value={hit.debuff ?? null}
          options={debuffs}
          hint="What it leaves on the monster."
          onChange={(v) => edit({ debuff: v ?? undefined })}
        />
      )}
      {hit.type === "physical" && !hit.cue && (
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
