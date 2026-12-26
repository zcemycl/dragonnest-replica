import {
  BLOW_STRENGTHS,
  BODY_NAMES,
  FOE_MOVE_NAMES,
  NEW_HURT_SHAPE,
} from "@/constants";
import {
  bodyChanged,
  bodyDef,
  debug,
  isBodyDirty,
  resetBody,
  setBody,
  setBodyLive,
  stopsHim,
} from "@/game";
import { useDebug } from "@/hooks";
import type { BlowDef, BodyDef, FoeMove } from "@/types";
import { Choice } from "./Choice";
import { PanelButton, Section } from "./controls";
import { SetButton } from "./SetButton";
import { ShapeRow } from "./ShapeRow";

/** A body's shapes: the one it bumps with, the ones blows land on, and a monster's own blows. */
export function BodiesTab() {
  const kind = useDebug((s) => s.body),
    def = useDebug(() => bodyDef(kind)),
    changed = useDebug(() => bodyChanged(kind)),
    dirty = useDebug(() => isBodyDirty(kind)),
    [name] = BODY_NAMES.find(([, k]) => k === kind)!;
  const edit = (next: BodyDef) => setBody(kind, next);
  const blow = (move: string, d: BlowDef) =>
    edit({ ...def, attacks: { ...def.attacks, [move]: d } });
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
      {def.attacks && (
        <Section label="Its blows: what hurts you">
          {Object.entries(def.attacks).map(
            ([move, s]) =>
              s && (
                <div key={move} className="flex flex-col gap-1">
                  <ShapeRow
                    id={move}
                    label={FOE_MOVE_NAMES[move as FoeMove]}
                    def={s}
                    onChange={(d) => blow(move, { ...d, stops: s.stops })}
                  />
                  <Choice
                    label="Strength"
                    value={stopsHim(kind, move as FoeMove)}
                    options={BLOW_STRENGTHS}
                    onChange={(stops) => blow(move, { ...s, stops })}
                  />
                </div>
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
          ↺ As made
        </PanelButton>
      </div>
      <SetButton name={name} dirty={dirty} commit={() => setBodyLive(kind)} />
    </div>
  );
}
