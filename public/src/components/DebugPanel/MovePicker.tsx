import { areHitsDirty, debug, isSet, isTimingDirty } from "@/game";
import { useDebug, useDebugPanel, useMoveGroups } from "@/hooks";
import type { MoveChipProps, MoveTabProps } from "@/types";
import { PanelButton, TabButton } from "./controls";

function MoveChip({ move }: MoveChipProps) {
  const [name, key] = move,
    { game } = useDebugPanel(),
    picked = useDebug((s) => s.pick?.[1] === key),
    set = useDebug(() => isSet(key)),
    dirty = useDebug(() => isTimingDirty(key) || areHitsDirty(key));
  return (
    <PanelButton active={picked} onClick={() => game.debugTools.pick(move)}>
      {name}
      {set && <span className={`ml-1 ${picked ? "" : "text-gold"}`}>✓</span>}
      {dirty && <span className="ml-1 text-[9px] opacity-70">●</span>}
    </PanelButton>
  );
}

function MoveTab({ group: [name, moves] }: MoveTabProps) {
  const tab = useDebug((s) => s.moveTab),
    anySet = useDebug(() => moves.some(([, k]) => isSet(k)));
  return (
    <TabButton
      active={tab === name}
      onClick={() => debug.set({ moveTab: name })}
    >
      {name}
      {anySet && <span className="ml-1 text-gold">✓</span>}
    </TabButton>
  );
}

/** One move category at a time. */
export function MovePicker() {
  const groups = useMoveGroups(),
    { game } = useDebugPanel(),
    pick = useDebug((s) => s.pick),
    tab = useDebug((s) => s.moveTab),
    [, moves] = groups.find(([g]) => g === tab) ?? groups[0] ?? ["", []];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap border-b border-bone/15">
        {groups.map((g) => (
          <MoveTab key={g[0]} group={g} />
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {moves.map((m) => (
          <MoveChip key={m[1]} move={m} />
        ))}
      </div>
      <div className="flex min-h-6 items-center justify-between gap-2">
        {pick ? (
          <>
            <span>
              Only <b className="text-gold">{pick[0]}</b> works now
            </span>
            <PanelButton onClick={() => game.debugTools.unpick()}>
              Use all moves
            </PanelButton>
          </>
        ) : (
          <span className="text-bone/60">Pick a move to test it alone</span>
        )}
      </div>
      <div className="text-[10px] text-bone/45">
        ✓ changed from the original · ● not set yet
      </div>
    </div>
  );
}
