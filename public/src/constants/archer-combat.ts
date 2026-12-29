/**
 * Whirl Dash: she lifts off by half her height, drills at the foe feet first, spinning, the right leg straight and the left knee at 50
 * degrees, and lands in a diagonal lunge that stamps with the straight right leg
 * Everything of the move hits, from the lift to standing again, and the drill carries her two body lengths.
 * A right click in or just after a dodge calls it, on its row of the bar (art: archer01/draw.py, "Whirl dash"). The clip holds the pose only; the game moves her. Frames are the clip's, the same as in draw.py.
 * The stamp's damage: the skill's step; the other hits': here.
 */
export const WHIRL_DASH = {
  clip: "WhirlDash",
  frames: 40,
  /** Frames: the dive starts, its spinning part ends (it loops until she lands), and the lunge is planted. */
  dive: 8,
  loop: 20,
  plant: 23,
  /** Seconds to spring up, to dive the whole way, and to stamp and stand again. */
  spring: 0.18,
  drill: 0.4,
  land: 0.65,
  /** Metres up (half her height), and degrees below level at which she dives: together they set how far the drill goes. */
  up: 0.85,
  angle: 14.5,
  /** Turns of the clip's spin frames a second (one pass of dive..loop is two turns). */
  rate: 4.5,
  /** Seconds between the hits all through the move, their damage, and the reach round her body and legs (m). */
  every: 0.1,
  tick: 18,
  r: 0.85,
  /** Metres ahead of her the stamp lands, and its reach. */
  ahead: 1,
  burst: 2.2,
  /** The stamp sends them straight up this fast (m/s). */
  lift: 8,
} as const;

/**
 * Eagle Dive (combat mode): she springs up turning a front somersault, opens into a Y (arms spread up, both legs straight to the ground),
 * dives, and on hitting the floor flips back off it (art: archer01/draw.py, "Eagle dive"). The whole move hits.
 * A click in a jump calls it, on its row of the bar. The clip holds the pose only; the game moves her. Frames are the clip's, the same as in draw.py.
 * The stamp's damage: the skill's step; the other hits': here.
 */
export const EAGLE_DIVE = {
  clip: "EagleDive",
  frames: 40,
  /** Frames: her feet leave the floor, she is at the top in the Y, she hits the floor, she leaves it again, and her feet are back down. */
  off: 3,
  top: 12,
  hit: 18,
  bounce: 21,
  down: 32,
  /** Seconds to each of those from the one before, and to stand again. */
  spin: 0.4,
  drop: 0.22,
  plant: 0.1,
  flip: 0.45,
  stand: 0.25,
  /** Metres up at the top (more when called high in a jump), and at the top of the backflip. */
  up: 3,
  hop: 1.3,
  /** Metres ahead she goes in the somersault and in the dive, and back in the backflip. */
  ahead: 2.3,
  dive: 1,
  back: 2,
  /** Seconds between the hits all through the move, their damage, and the reach round her (m). */
  every: 0.1,
  tick: 18,
  r: 0.9,
  /** Reach of the stamp where she lands (m). */
  burst: 2.6,
} as const;

/**
 * Rising Spin (combat mode): five backward somersaults, body stretched in a Y, climbing as she goes, then she lands
 * (art: archer01/draw.py, "Rising spin"). Only against a foe close by that is staggered, or in the air without being thrown:
 * a right click, or its key. It hits all the way, and while she is up an air attack can cut in. The clip holds the pose only; the game raises her. Frames are the clip's, the same as in draw.py.
 * Its damage: the skill's step, each hit.
 */
export const RISING_SPIN = {
  clip: "RisingSpin",
  frames: 61,
  /** Frames: her feet leave the floor, the last somersault is done, she is down. */
  off: 4,
  top: 39,
  touch: 50,
  /** Somersaults, the seconds of each, and the metres each takes her up. */
  turns: 5,
  turn: 0.12,
  /** 0.6 of her height (1.65 m). */
  step: 0.99,
  /** Seconds to crouch, to fall, and to stand again. */
  crouch: 0.05,
  fall: 0.25,
  land: 0.1,
  /** How near a foe's body has to be to call it (m), and how fast over the ground it may be going before it counts as thrown (m/s). */
  near: 1,
  thrown: 2.5,
  /** Seconds between hits, how high she must be for an air attack to cut in (m), the hits' reach (m), and how hard they float the foe up after her. */
  every: 0.06,
  follow: 0.5,
  r: 1.5,
  lift: 10,
} as const;

/**
 * Air Snipe: a right click in or just after any dodge. She springs up, turns five backward saltos in a second, hangs up to 1.5 s while
 * she aims, looses one arrow that goes through everything (on a click, or by itself at the end), and lands (art: archer01/draw.py, "Air snipe").
 * The clip holds the pose only; the game raises her. Frames are the clip's, the same as in draw.py.
 */
export const AIR_SNIPE = {
  name: "Air Snipe",
  clip: "AirSnipe",
  frames: 89,
  dur: 89 / 24,
  /** Frames at which her feet leave the floor, she is at the top, the arrow goes, she starts to fall and she is down. */
  off: 5,
  top: 29,
  loose: 63,
  fall: 65,
  touch: 79,
  /** Metres the saltos carry her, the way the dodge before them went. */
  shift: 5,
  /** Metres up at the top, and how many of them she sinks while she hangs. */
  up: 4.5,
  sink: 0.2,
  /** Seconds after the dodge in which the right click still counts. */
  late: 0.25,
  /** The arrow: damage, speed (m/s), size, seconds it flies, and the height (m) at which a falling one levels off. */
  dmg: 300,
  speed: 90,
  size: 1.8,
  life: 6,
  level: 1,
} as const;
