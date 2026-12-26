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
  /** Every arrow of hers sends what it hits into the air (m/s upward); bosses alone stand firm. */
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

/**
 * Sniper Stand: she holds one spot, feet planted in a long lunge, until her arrows are spent. Every shot goes back and forth:
 * her weight starts on the left leg and goes back onto the right one as she draws, stays for the release, then comes forward again (art: archer01/draw.py, "Sniper stand"
 * and "Sniper shot"; the arms are the plain shot's, laid over it). How many arrows and their damage: the skill's step.
 */
export const SNIPER = {
  /** Waiting with her weight on the left leg, and one shot, as long as the plain one. */
  clip: "SniperStand",
  shot: "SniperShot",
  /** Her shots here against the plain ones: slower, so that the shift of her weight can be seen. */
  pace: 2 / 3,
  /** How hard the draw speeds up into the release (1: even; higher: slow to start, then a whip), and seconds after it to be back at the start of the next draw. */
  snap: 2.6,
  back: 0.1,
  /** Seconds she takes to sink into the lunge. */
  plant: 0.2,
  /** Metres ahead at which the arrow's way meets the crosshair's, or at the aimed spot when that is farther. */
  meet: 30,
  /** The arrow: speed (m/s), size and seconds it flies, through everything in its way. */
  speed: 120,
  size: 1.35,
  life: 0.4,
  /** Its dark green: the bow and arrow as she draws, her aura, and the aim sign over her head (light, main, dark). */
  tint: [0xd8ffc8, 0x2fae4a, 0x06401c],
  green: 0x0b5a22,
} as const;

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
