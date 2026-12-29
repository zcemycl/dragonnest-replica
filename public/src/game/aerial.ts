import { MADE_AERIAL, OWN_PATH_STEPS } from "@/constants";
import { CLASSES } from "./classes";
import { debug, put } from "./debug-store";
import { skillMove } from "./rhythm";

export const madeAerial = (key: string) => !!MADE_AERIAL[key];
/** Whether the move is an air attack in the Collision window: its draft, or as made. */
export const aerialOf = (key: string) =>
  debug.get().aerial[key] ?? madeAerial(key);
/** Whether it is one in the fight: as hitsInPlay. */
export const aerialInPlay = (key: string) =>
  debug.get().pick?.[1] === key
    ? aerialOf(key)
    : (debug.get().live.aerial[key] ?? madeAerial(key));

export const setAerial = (key: string, on: boolean) =>
  debug.set({
    aerial: put(
      debug.get().aerial,
      key,
      on === madeAerial(key) ? undefined : on,
    ),
  });

/** Whether the move is a skill that can be set either way. */
export const canBeAerial = (key: string) =>
  CLASSES.some((c) =>
    c.skills.some(
      (s) =>
        skillMove(s) === key &&
        s.steps.every((x) => !OWN_PATH_STEPS.includes(x.kind)),
    ),
  );
