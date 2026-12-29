import { MONSTERS } from "@/constants";
import { classById, useHud } from "@/game";
import { useDebug, useDebugPanel } from "@/hooks";
import { Choice } from "./Choice";
import { PanelButton } from "./controls";

const WARD = [
  ["Off", false],
  ["On", true],
] as const;

/** What stands against the hero; and for a class with a ward, whether it is up. */
export function Monsters() {
  const { game } = useDebugPanel(),
    moving = useDebug((s) => s.monstersMove),
    ward = useHud((s) => s.ward > 0),
    classId = useDebug((s) => s.classId),
    canWard = classById(classId).skills.some((s) =>
      s.steps.some((k) => k.kind === "ward"),
    ),
    tools = game.debugTools;
  return (
    <div className="flex flex-col gap-1.5 border-t border-bone/15 pt-2">
      <div className="text-bone/70">Monsters</div>
      <div className="flex flex-wrap gap-1">
        {MONSTERS.map(([name, kind]) => (
          <PanelButton key={kind} onClick={() => tools.drop(kind)}>
            + {name}
          </PanelButton>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <PanelButton
          active={!moving}
          onClick={() => tools.setMonstersMove(false)}
        >
          Standing still
        </PanelButton>
        <PanelButton
          active={moving}
          onClick={() => tools.setMonstersMove(true)}
        >
          Moving and attacking
        </PanelButton>
        <PanelButton className="ml-auto" onClick={() => tools.clearMonsters()}>
          Clear all
        </PanelButton>
      </div>
      {canWard && (
        <Choice
          label="Ward"
          value={ward}
          options={WARD}
          hint={
            ward
              ? "Parries every hit; a parry cuts the move you are in."
              : undefined
          }
          onChange={(on) => game.setWard(on)}
        />
      )}
    </div>
  );
}
