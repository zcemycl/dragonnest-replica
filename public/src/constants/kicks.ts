/**
 * The Cleric's right-click normal attack, one kick a click, in turn: a 180 wheel kick with the right leg that lands
 * deep, then a spring forward into a 360 wheel kick with the left (art: anime_male/kicks.py, cut in two by
 * kicks_export.py). The clips turn on the spot; the game moves him.
 */
export const KICKS = {
  /** Seconds after a kick ends in which the next click still throws the other leg. */
  window: 0.7,
  /** Seconds a click made during a kick waits for it to end. */
  wait: 0.5,
  /** Metres kept between him and a foe ahead, so he does not spring through it. */
  stop: 1.1,
  each: [
    {
      clip: "KickRight",
      /** Seconds it takes in play: the 21 frames as made are 0.7 s. */
      dur: 0.45,
      /** Clip frame at which the leg swings past, for its streak. */
      swing: 12,
      /** Metres forward at each frame of the clip, as taken out of it (model size). */
      travel: [
        0.0, 0.019, 0.106, 0.24, 0.312, 0.317, 0.317, 0.314, 0.308, 0.302,
        0.295, 0.288, 0.279, 0.266, 0.243, 0.213, 0.185, 0.171, 0.181, 0.269,
        0.482, 0.647,
      ],
    },
    {
      clip: "KickLeft",
      /** The 32 frames as made are 1.07 s. */
      dur: 0.68,
      swing: 11,
      travel: [
        0.0, 0.017, 0.057, 0.097, 0.124, 0.337, 0.795, 1.399, 1.778, 2.016,
        2.191, 2.304, 2.35, 2.358, 2.366, 2.383, 2.396, 2.4, 2.399, 2.394,
        2.386, 2.375, 2.363, 2.354, 2.35, 2.353, 2.36, 2.366, 2.37, 2.359,
        2.336, 2.313, 2.303,
      ],
    },
  ],
} as const;

/**
 * The Archer's right click: one clockwise turn on the left foot, the right leg striking dead ahead halfway round, then drawn in
 * and held so until she is back (art: archer01/draw.py, "Wheel kick"). It stays on the spot.
 */
export const WHEEL_KICK = {
  clip: "WheelKick",
  /** The 29 frames as made are 1.21 s. */
  dur: 0.5,
  /** Clip frame at which the leg is straight ahead. */
  swing: 10,
  travel: Array<number>(30).fill(0), // one a frame: the swing is timed against them
} as const;

/** Each hero's right-click kicks, thrown in turn; it has those whose first clip its model holds. */
export const KICK_SETS = [KICKS.each, [WHEEL_KICK]] as const;
