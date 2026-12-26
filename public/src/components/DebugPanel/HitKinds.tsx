import { PROJECTILES } from "@/constants";
import { asKind } from "@/game";
import type { HitPartProps } from "@/types";
import { PanelButton } from "./controls";

/** Projectiles to start from; everything they set can be changed below. */
export function HitKinds({ moveKey, hit, edit }: HitPartProps) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-14 shrink-0 py-1 text-bone/60">Start as</span>
      <div className="flex flex-wrap gap-1">
        {PROJECTILES.map((kind) => (
          <PanelButton
            key={kind.name}
            title={kind.hint}
            onClick={() =>
              edit({
                to: undefined,
                fly: undefined,
                tick: undefined,
                ...asKind(moveKey, hit, kind),
              })
            }
          >
            {kind.name}
          </PanelButton>
        ))}
      </div>
    </div>
  );
}
