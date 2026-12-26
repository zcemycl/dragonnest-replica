import { useMemo } from "react";
import { GUARD_CLIP, MOVE_GROUPS, SKILL_GROUP_AT } from "@/constants";
import { baseClip, classById, skillKey, useHud } from "@/game";
import type { Move, MoveGroup } from "@/types";
import { useDebug } from "./useDebug";

/** Moves the hero's model can play, by their game names, with the class's skills each timed on its own. */
export function useMoveGroups(): MoveGroup[] {
  const clips = useDebug((s) => s.clips),
    classId = useHud((s) => s.classId);
  return useMemo(() => {
    const def = classById(classId),
      has = new Set(clips),
      skills: Move[] = [];
    for (const s of [...def.skills, ...(def.awakening ? [def.awakening] : [])])
      if (s.anim) skills.push([s.name, skillKey(s.anim, s.name)]);
      else if (s.steps.some((x) => x.kind === "guard"))
        skills.push([s.name, GUARD_CLIP]);
    const groups = [...MOVE_GROUPS];
    groups.splice(SKILL_GROUP_AT, 0, ["Skills", skills]);
    const seen = new Set<string>(); // a move two categories share is listed once, in the first
    return groups
      .map(
        ([g, ms]) =>
          [
            g,
            ms.filter(([, k]) => {
              if (seen.has(k) || !has.has(baseClip(k))) return false;
              seen.add(k);
              return true;
            }),
          ] as const,
      )
      .filter(([, ms]) => ms.length > 0);
  }, [clips, classId]);
}
