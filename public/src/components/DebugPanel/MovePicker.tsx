import { isDirty, isSet } from "@/game";
import { useDebug, useDebugPanel, useMoveGroups } from "@/hooks";
import type { MoveChipProps, MoveTabProps } from "@/types";
import { PanelButton } from "./controls";

function MoveChip({ move }: MoveChipProps) {
  const [name, key] = move,
    { choose } = useDebugPanel(),
    set = useDebug(() => isSet(key)),
    dirty = useDebug(() => isDirty(key));
  return (
    <PanelButton onClick={() => choose(move)}>
      {name}
      {set && <span className="ml-1 text-gold">✓</span>}
      {dirty && <span className="ml-1 text-[9px] text-bone/70">●</span>}
    </PanelButton>
  );
}

function MoveTab({ group: [name, moves] }: MoveTabProps) {
  const { tab, setTab } = useDebugPanel(),
    anySet = useDebug(() => moves.some(([, k]) => isSet(k)));
  return (
    <button
      type="button"
      className={`-mb-px border-b-2 px-2 py-1 ${tab === name ? "border-gold text-gold" : "border-transparent text-bone/60 hover:text-bone"}`}
      onClick={() => setTab(name)}
    >
      {name}
      {anySet && <span className="ml-1 text-gold">✓</span>}
    </button>
  );
}

/** One move category at a time; picking a move opens its editor in place of this list. */
export function MovePicker() {
  const groups = useMoveGroups(),
    { tab } = useDebugPanel(),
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
      <div className="text-[10px] text-bone/45">✓ set · ● changed, not set</div>
    </div>
  );
}
