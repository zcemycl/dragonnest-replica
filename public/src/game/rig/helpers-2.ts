import type { Pose } from "./helpers-1";
import type { Action } from "./helpers-1";
import { ACTIONS_A } from "./actions-a";
import { ACTIONS_B } from "./actions-b";

export const ACTIONS: Record<Action, (p: Pose, k: number) => void> = {
  ...(ACTIONS_A as Record<Action, (p: Pose, k: number) => void>),
  ...(ACTIONS_B as Record<Action, (p: Pose, k: number) => void>),
};
