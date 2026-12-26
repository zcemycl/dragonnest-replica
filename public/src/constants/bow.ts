/** The bow's plain shot: clip ArmsShot over whatever the legs do (art: archer01/draw.py, "Arms quick shot", 16 frames). */
export const BOW = {
  /** Length of the clip at x1, in seconds, and the points of it (0-1) at which the arrow leaves and the next one is in hand. */
  shot: 16 / 24,
  loose: 7 / 16,
  next: 11 / 16,
  /** Pace: held down, and the most that fast clicking gets out of her. */
  pace: 1.5,
  fastest: 3,
  /** Seconds the bow stays up after the last shot. */
  hold: 0.45,
  /** Walking speed with the bow up (m/s). */
  walk: 2.2,
  /** The arrow: speed (m/s), seconds it flies, damage. */
  speed: 34,
  life: 0.8,
  dmg: 46,
} as const;
