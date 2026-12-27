import type { Rhythm } from "@/types";

/** The speeds the moves are made with, by move key; any other plays its clip at ×1 throughout. */
export const MADE_RHYTHM: Rhythm = {
  speed: {},
  warp: {
    "S05_ThunderLeap@Thunder Leap": {
      points: [
        [0, 1],
        [4, 1.45],
        [15, 0.7],
        [18, 0.7],
        [28, 1.6],
        [32, 1],
      ],
    },
    "S07_AegisBrace@Aegis Brace": {
      points: [
        [0, 1],
        [13, 0.65],
        [23, 0.55],
        [40, 1],
      ],
    },
  },
};
