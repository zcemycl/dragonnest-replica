import { WINDOWS } from "@/constants";
import { debug } from "@/game";
import { useDebug } from "@/hooks";
import type { CollideTab } from "@/types";
import { BodiesTab } from "./BodiesTab";
import { TabButton } from "./controls";
import { Hits } from "./Hits";
import { Monsters } from "./Monsters";
import { DebugWindow } from "./Window";
import { XrayLegend, XrayToggle } from "./XrayToggle";

const TABS: readonly (readonly [CollideTab, string])[] = [
  ["attack", "Attack points"],
  ["bodies", "Bodies"],
];

function AttackTab() {
  const pick = useDebug((s) => s.pick);
  return pick ? (
    <Hits moveKey={pick[1]} />
  ) : (
    <div className="text-bone/45">Pick a move in Animations.</div>
  );
}

/** Window 3: X-ray, the picked move's hit shapes, every body's shapes, and monsters to try them on. */
export function CollideWindow() {
  const tab = useDebug((s) => s.collideTab),
    pick = useDebug((s) => s.pick);
  return (
    <DebugWindow
      id="collide"
      title="Collision"
      w={WINDOWS.collide.w}
      extra={<XrayToggle />}
    >
      <XrayLegend />
      <div className="flex border-b border-bone/15">
        {TABS.map(([id, label]) => (
          <TabButton
            key={id}
            active={tab === id}
            onClick={() => debug.set({ collideTab: id, focus: null })}
          >
            {label}
            {id === "attack" && pick && (
              <span className="ml-1 text-bone/50">· {pick[0]}</span>
            )}
          </TabButton>
        ))}
      </div>
      {tab === "attack" ? <AttackTab /> : <BodiesTab />}
      <Monsters />
    </DebugWindow>
  );
}
