import { MONSTERS } from "@/constants";
import { useDebug, useDebugPanel } from "@/hooks";
import { PanelButton } from "./controls";

export function Monsters() {
  const { game } = useDebugPanel(),
    moving = useDebug((s) => s.monstersMove),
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
    </div>
  );
}
