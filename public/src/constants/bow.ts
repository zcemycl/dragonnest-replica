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
 * Sniper Stand: she holds one spot, feet planted in a long lunge, until her arrows are spent. Every shot goes back and forth:
 * her weight starts on the left leg and goes back onto the right one as she draws, stays for the release, then comes forward again (art: archer01/draw.py, "Sniper stand"
 * and "Sniper shot"; the arms are the plain shot's, laid over it). How many arrows and their damage: the skill's step.
 */
export const SNIPER = {
  /** Waiting with her weight on the left leg, and one shot, as long as the plain one. */
  clip: "SniperStand",
  shot: "SniperShot",
  /**
   * Her own rhythm, no click needed: seconds from the start of a draw to the full draw, of which the last `snap` are the whole
   * move there (she waits in the lunge before it), and after the release seconds to be back.
   */
  draw: 1,
  snap: 0.5,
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
