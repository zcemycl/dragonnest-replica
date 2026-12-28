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

/**
 * The handspring: Space with a direction during a dodge or a salto (it waits for the landing), or in a jump. A side-on dive onto one hand, the bow
 * in the other; legs together, the arm curls and fires her over, she twists to face the way she goes, flies lying along the arc and lands into her idle. Two clips, mirrored as
 * her cartwheel is (art: archer01/draw.py, "Forward handspring"). The clips stay on the spot without the flight's arc: the game
 * moves and raises her. Frames are the clips', the same as in draw.py.
 * While she is up an air skill can cut in: Eagle Dive (key or click), Whirl Dash (key or right click), Air Snipe (right click when the
 * Dash is off the page or cooling down), Air Rain (key or two clicks).
 */
export const HANDSPRING = {
  clip: "Handspring",
  clipRight: "HandspringRight",
  frames: 70,
  dur: 70 / 78,
  /** Frames at which her hand touches, she pushes off and she lands, the one from which she can act again, and the one at which she is standing. */
  hand: 10,
  push: 14,
  land: 58,
  free: 62,
  stood: 66,
  /** Metres the flight bows above the straight line. */
  high: 3.3,
  /** Called in a jump, the clip starts here: already flying, turned to face the way she goes. */
  air: 18,
  /** After a dodge it is played from here to `stood`: the run-up and the standing up are left out. */
  tuck: 7,
  /** Metres gone at each frame of each clip, as export.py printed them. */
  travel: [
    0, 0.01, 0.07, 0.14, 0.28, 0.45, 0.62, 0.79, 0.95, 1.12, 1.29, 1.49, 1.75,
    2, 2.18, 2.32, 2.47, 2.61, 2.75, 2.9, 3.04, 3.19, 3.33, 3.47, 3.62, 3.76,
    3.9, 4.05, 4.19, 4.34, 4.48, 4.62, 4.77, 4.91, 5.05, 5.2, 5.34, 5.49, 5.63,
    5.77, 5.92, 6.06, 6.2, 6.35, 6.49, 6.64, 6.78, 6.92, 7.07, 7.21, 7.36, 7.5,
    7.64, 7.79, 7.93, 8.07, 8.22, 8.36, 8.51, 8.51, 8.51, 8.51, 8.51, 8.51,
    8.51, 8.51, 8.51, 8.51, 8.51, 8.51, 8.51,
  ],
  travelRight: [
    0, 0.01, 0.07, 0.14, 0.28, 0.45, 0.62, 0.79, 0.95, 1.12, 1.29, 1.57, 1.85,
    2.08, 2.22, 2.36, 2.5, 2.64, 2.78, 2.92, 3.06, 3.2, 3.34, 3.48, 3.62, 3.76,
    3.9, 4.04, 4.18, 4.32, 4.46, 4.6, 4.74, 4.88, 5.02, 5.16, 5.3, 5.44, 5.58,
    5.72, 5.86, 6, 6.14, 6.27, 6.41, 6.55, 6.69, 6.83, 6.97, 7.11, 7.25, 7.39,
    7.53, 7.67, 7.81, 7.95, 8.09, 8.23, 8.37, 8.37, 8.37, 8.37, 8.37, 8.37,
    8.37, 8.37, 8.37, 8.37, 8.37, 8.37, 8.37,
  ],
} as const;
