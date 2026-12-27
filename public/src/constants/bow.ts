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
  /** How high a Sniper Stand arrow sends a foe; her other arrows only stagger. */
  lift: 6,
} as const;

/**
 * The Dodge Shot: a click during her dodge. The cartwheel lands in a diagonal lunge, where she stands
 * still and draws. The arrow throws her back in a flash into a deep side-on lunge
 * (art: archer01/draw.py, "Dodge shot", 32 frames: arrow at 13, side lunge at 16).
 */
export const DODGE_SHOT = {
  name: "Dodge Shot",
  clip: "DodgeShot",
  /** Seconds the clip takes, the point of it (0-1) at which the arrow leaves, and seconds until she can act again. */
  dur: 1.1,
  loose: 13 / 32,
  busy: 0.8,
  /** Metres behind the start of the dodge at which she ends, whichever way she dodged, and the point (0-1) at which she is there. */
  far: 5,
  there: 16 / 32,
  /** Seconds after the dodge in which the click still counts. */
  late: 0.25,
  /** The arrow: damage, speed (m/s) and size. */
  dmg: 110,
  speed: 42,
  size: 1.35,
} as const;

/**
 * The side salto: Shift again (or another double tap) during her dodge. She flips side-on, further, toward the keys held
 * (art: archer01/draw.py, "Salto left" and "Salto right").
 */
export const SALTO = {
  clip: "Salto",
  /** Seconds the clip takes, seconds until she can act again, and metres it carries her. */
  dur: 0.7,
  busy: 0.65,
  len: 5,
  /** How high she goes (m), and the points of the clip (0-1) at which her feet leave the floor and come back. */
  height: 1.1,
  off: 0.15,
  down: 0.85,
  /** Seconds after the dodge in which the second press still counts. */
  late: 0.25,
} as const;
