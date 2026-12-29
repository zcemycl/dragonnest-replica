/**
 * Flip Kick (combat mode): she charges in upright with shadows behind her and rams the foe like a train, bounces back off it in a backward
 * handspring and lands in a diagonal lunge that looses five arrows (art: archer01/draw.py, "Flip kick"). The clip stays on the spot over
 * the ground, with her height in it: the game moves her. Frames are the clip's, the same as in draw.py, 24 to a second.
 * The hit's damage: the skill's step; the arrows': here.
 */
export const FLIP_KICK = {
  clip: "FlipKick",
  frames: 36,
  /** By clip frame: the second she is there, and the metres forward of where she began. The way back is draw.py's FK_BACK: her hand stays put by it. */
  path: [
    { f: 0, t: 0, at: 0 },
    { f: 12, t: 0.5, at: 4.95 }, // the charge: three of her height (1.65 m)
    { f: 13, t: 13 / 24, at: 4.95 }, // the hit; from here to the end is 1 s
    { f: 15, t: 0.625, at: 4.5 }, // her feet leave the floor
    { f: 17, t: 17 / 24, at: 3.7 }, // the hand is down
    { f: 19, t: 19 / 24, at: 3.1 },
    { f: 21, t: 0.875, at: 2.4 }, // the feet are down
    { f: 23, t: 23 / 24, at: 1.95 },
    { f: 36, t: 1.5, at: 1.95 }, // the lunge and the arrows
  ],
  /** The frame at which she hits, and those at which she comes down, on her hand and then her feet. */
  hit: 12,
  touches: [17, 21],
  /** Metres ahead the hit lands, and its reach. */
  ahead: 1,
  r: 1.4,
  /** Seconds between the shadows on the charge. */
  ghost: 0.07,
  /** The first arrow's frame, the frames between them, how many, and each one's damage. */
  first: 25,
  every: 2,
  arrows: 5,
  dmg: 60,
  /** The last arrow sends them straight up this fast (m/s). */
  lift: 8,
} as const;
