import type { GhostTrail } from "@/types";
import { EAGLE_DIVE } from "./archer-combat";
import { SALTO } from "./bow";

export const GHOST = { every: 0.1, life: 0.3 } as const;

const SALTO_GHOST: GhostTrail = { once: true, life: 0.5 };

/** Afterimages by clip name, or by move key ("clip@Skill name") for one skill only. */
export const GHOST_TRAILS: Record<string, GhostTrail> = {
  [EAGLE_DIVE.clip]: { every: EAGLE_DIVE.every, air: true },
  [SALTO.clip]: SALTO_GHOST,
  [`${SALTO.clip}Right`]: SALTO_GHOST,
};
