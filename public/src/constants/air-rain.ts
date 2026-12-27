/**
 * Air Rain: she springs three of her own heights up and scatters arrows over the ground ahead, all inside a second and a half (art: archer01/draw.py, "Air rain").
 * The clip holds the pose only; the game raises her along the arc, so her body and the camera go with her. Frames are the clip's, the same as in draw.py.
 * How many arrows and their damage: the skill's step.
 */
export const AIR_RAIN = {
  clip: "AirRain",
  /** Length of the clip in frames, and in seconds. */
  frames: 35,
  dur: 35 / 24,
  /** Frames at which her feet leave the floor, she is at the top, the last arrow has gone and she is down again. */
  off: 3,
  top: 10,
  end: 27,
  touch: 32,
  /** The frame of the first arrow; the rest follow evenly until `end`. */
  first: 11,
  /** Metres up at the top, and how many of them she has sunk by the last arrow. */
  up: 4.95,
  sink: 0.3,
  /** Where the arrows come down: from near to far metres ahead of her, and this far to each side. */
  near: 3,
  far: 9,
  side: 3,
  /** The arrow: speed (m/s), size, and the reach of its burst where it comes down (m). */
  speed: 30,
  size: 1.35,
  burst: 1.2,
  /** Seconds within which two clicks in a jump call it. */
  double: 0.35,
} as const;

/**
 * Arrow Shower: in the diagonal lunge, bent back toward the sky, she pours arrows up, 20 to a second, and they come down
 * all over a big circle ahead (art: archer01/draw.py, "Arrow shower"). Frames are the clip's, the same as in draw.py.
 * How many arrows and their damage: the skill's step.
 */
export const ARROW_SHOWER = {
  clip: "ArrowShower",
  /** Length of the clip in frames, and in seconds. */
  frames: 150,
  dur: 150 / 24,
  /** The first arrow's frame, and the frames from one arrow to the next (several to each pump of the string). */
  first: 14,
  every: 1.2,
  /** Metres ahead to the middle of the circle, and its radius. */
  range: 15,
  spread: 6,
  /** The arrow: seconds in the air, how fast it falls (m/s²), size, and the reach of its burst where it lands (m). */
  flight: 1.6,
  gravity: 20,
  size: 1.2,
  burst: 1.1,
} as const;
