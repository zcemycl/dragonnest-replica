import {
  BODY_NAMES,
  FOE_MOVE_NAMES,
  NEW_HURT_SHAPE,
  SHAPE_STEP,
  WEAPON_RANGE,
} from "@/constants";
import { bodyChanged, bodyDef, debug, resetBody, setBody } from "@/game";
import { useDebug } from "@/hooks";
import type { BodyDef, FoeMove } from "@/types";
import { NumSlider, PanelButton, Section } from "./controls";
import { ShapeRow } from "./ShapeRow";

/** A body's shapes: the one it bumps with, the ones blows land on, and a monster's own blows. They work at once. */
export function BodiesTab() {
  const kind = useDebug((s) => s.body),
    def = useDebug(() => bodyDef(kind)),
    changed = useDebug(() => bodyChanged(kind)),
    focus = useDebug((s) => s.focus);
  const edit = (next: BodyDef) => setBody(kind, next);
  const hurt = (i: number, d: BodyDef["hurt"][number] | null) =>
    edit({
      ...def,
      hurt: d
        ? def.hurt.map((h, j) => (j === i ? d : h))
        : def.hurt.filter((_, j) => j !== i),
    });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1">
        {BODY_NAMES.map(([name, k]) => (
          <PanelButton
            key={k}
            active={k === kind}
            onClick={() => debug.set({ body: k, focus: null })}
          >
            {name}
          </PanelButton>
        ))}
      </div>
      <Section label="Solid: bumps into other bodies">
        <ShapeRow
          id="solid"
          label="Solid"
          def={def.solid}
          onChange={(solid) => edit({ ...def, solid })}
        />
      </Section>
      <Section
        label="Hurt: where blows land"
        action={
          <PanelButton
            onClick={() =>
              edit({ ...def, hurt: [...def.hurt, NEW_HURT_SHAPE] })
            }
          >
            + Shape
          </PanelButton>
        }
      >
        {def.hurt.map((s, i) => (
          <ShapeRow
            key={i}
            id={`hurt:${i}`}
            label={`Hurt ${i + 1}`}
            def={s}
            onChange={(d) => hurt(i, d)}
            onRemove={def.hurt.length > 1 ? () => hurt(i, null) : undefined}
          />
        ))}
      </Section>
      {def.weapon !== undefined && (
        <Section label="Weapon: attacks 1-3 hit along the mace head's swing">
          <button
            type="button"
            className="text-left text-[10px] text-bone/45 hover:text-bone"
            onClick={() =>
              debug.set({ focus: focus === "weapon" ? null : "weapon" })
            }
          >
            {focus === "weapon"
              ? "Shown white on the mace"
              : "Show it on the mace"}
          </button>
          <NumSlider
            label="Radius"
            value={def.weapon}
            {...WEAPON_RANGE}
            step={SHAPE_STEP}
            unit="m"
            onChange={(weapon) => {
              edit({ ...def, weapon });
              debug.set({ focus: "weapon" });
            }}
          />
        </Section>
      )}
      {def.attacks && (
        <Section label="Its blows: what hurts you">
          {Object.entries(def.attacks).map(
            ([move, s]) =>
              s && (
                <ShapeRow
                  key={move}
                  id={move}
                  label={FOE_MOVE_NAMES[move as FoeMove]}
                  def={s}
                  onChange={(d) =>
                    edit({ ...def, attacks: { ...def.attacks, [move]: d } })
                  }
                />
              ),
          )}
        </Section>
      )}
      <div className="flex items-center gap-2">
        <span className="text-[10px] text-bone/45">
          {kind === "hero"
            ? "Shown on you."
            : "Shown on each one dropped below."}
        </span>
        <PanelButton
          className="ml-auto"
          disabled={!changed}
          onClick={() => resetBody(kind)}
        >
          Reset
        </PanelButton>
      </div>
    </div>
  );
}
