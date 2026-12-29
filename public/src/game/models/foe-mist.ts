import type { SkinProfile } from "../skin";

/**
 * The Mistwood's monsters (scripts/rig_monsters.py), with the clips and frame counts of the goblin,
 * pig and ox. The script prints the strides.
 */
const smallMoves = {
  hurt: "Stagger",
  air: ["LieDown", 5 / 30, 14 / 30],
  down: ["LieDown", 14 / 30, 1],
  rise: "GetUp",
  leap: ["Run", 0.38, 0.5],
} as const;

export const THORNLING: SkinProfile = {
  clips: {
    ...smallMoves,
    windup: ["Hit", 0, 8 / 32],
    smash: ["Hit", 8 / 32, 1],
  },
  stride: { WalkForward: 0.56, Run: 1.2 },
  runAt: 1.8,
  height: 1.3,
};

export const SPORECAP: SkinProfile = {
  clips: {
    ...smallMoves,
    windup: ["Throw", 0, 19 / 44],
    throw: ["Throw", 19 / 44, 1],
  },
  stride: { WalkForward: 0.4, Run: 0.86 },
  runAt: 1.8,
  height: 1.3,
};

export const MOSSBACK: SkinProfile = {
  clips: {
    hurt: "Stagger",
    air: ["LieDown", 5 / 30, 14 / 30],
    down: ["LieDown", 14 / 30, 1],
    rise: "GetUp",
    leap: "Leap",
    windup: ["Slam", 0, 24 / 48],
    smash: ["Slam", 24 / 48, 1],
  },
  stride: { WalkForward: 0.52, Run: 1.12 },
  runAt: 2.2,
  height: 1.75,
};

export const WARDEN: SkinProfile = {
  clips: {
    leap: "Leap",
    roar: "Roar",
    windup: ["Slam", 0, 24 / 48],
    smash: ["Slam", 24 / 48, 1],
    charge: "Charge",
    down: "Death",
  },
  stride: { WalkForward: 0.6, Run: 1.29 },
  runAt: 2.6,
  height: 1.85, // x the boss body scale 2.7: about 5 tall with the antlers
};
