import type { SkinProfile } from "../skin";

export type FoeKind = "grunt" | "thrower" | "brute" | "boss";

/**
 * The goblin (art/characters/goblin): one model for the grunt, who rakes with its claws, and the thrower, who scoops up and
 * hurls a rock. Frame numbers are the clips' own, 30 fps (animate.py). Being launched plays the fall of LieDown, landing the rest of it.
 */
const GOBLIN_STRIDE = { WalkForward: 0.41, Run: 2.27 }; // animate.py prints these (STRIDE)
const goblinMoves = {
  hurt: "Stagger",
  air: ["LieDown", 5 / 30, 14 / 30],
  down: ["LieDown", 14 / 30, 1],
  rise: "GetUp",
  leap: ["Run", 0.38, 0.5],
} as const;
export const GOBLIN_MODEL = "models/goblin.glb";
export const GOBLIN: Record<"grunt" | "thrower", SkinProfile> = {
  grunt: {
    clips: {
      ...goblinMoves,
      windup: ["Hit", 0, 8 / 32],
      smash: ["Hit", 8 / 32, 1],
    },
    stride: GOBLIN_STRIDE,
    runAt: 1.8,
    height: 1.25,
  },
  thrower: {
    clips: {
      ...goblinMoves,
      windup: ["Throw", 0, 19 / 44],
      throw: ["Throw", 19 / 44, 1],
    },
    stride: GOBLIN_STRIDE,
    runAt: 1.8,
    height: 1.25,
  },
};
/** The rock leaves the hand at frame 24 of Throw, 5 frames into the 19-44 stretch the throw plays. */
export const GOBLIN_RELEASE = { at: 5 / 25, node: "Rock" };

// The brute is the pig monster (art/characters/pig). Slam: wind-up to frame 24, fists hit the ground at 28 of 48.
export const PIG_MODEL = "models/pig.glb";
export const PIG: SkinProfile = {
  clips: {
    hurt: "Stagger",
    air: ["LieDown", 5 / 30, 14 / 30],
    down: ["LieDown", 14 / 30, 1],
    rise: "GetUp",
    leap: "Leap",
    windup: ["Slam", 0, 24 / 48],
    smash: ["Slam", 24 / 48, 1],
  },
  stride: { WalkForward: 0.62, Run: 1.96 }, // animate.py prints these (STRIDE)
  runAt: 2.2,
  height: 1.7, // x the brute body scale 1.45: about 2.5 tall
};

// The final boss is the ox monster (art/characters/ox). Its one wind-up (Slam to frame 24) leads into all three moves:
// the slam (fists hit at 28 of 48), the charge and the roar that brings the rocks down. Death holds its last frame.
export const OX_MODEL = "models/ox.glb";
export const OX: SkinProfile = {
  clips: {
    leap: "Leap",
    roar: "Roar",
    windup: ["Slam", 0, 24 / 48],
    smash: ["Slam", 24 / 48, 1],
    charge: "Charge",
    down: "Death",
  },
  stride: { WalkForward: 0.73, Run: 2.5 }, // animate.py prints these (STRIDE)
  runAt: 2.6,
  height: 1.7, // x the boss body scale 2.7: about 4.6 tall
};
