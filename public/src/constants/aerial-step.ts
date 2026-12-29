/**
 * Aerial Step: Space, with no direction held, while a foe is off the floor. She goes straight up, never along the ground: the foe is
 * drawn in under her feet, whatever else floats beside it comes up too, she treads it with both legs straight and it floats up after
 * her as she springs off folded again (art: archer01/draw.py, "Aerial step"). Each Space takes her higher. Space with a direction is
 * the handspring instead. The clip is one tread, level and on the spot: the game raises her.
 */
export const AERIAL_STEP = {
  clip: "AerialStep",
  /** The clip's frames, and the one at which her feet are on the head; 24 to a second, as in draw.py. */
  frames: 12,
  tread: 6,
  /** Seconds to get onto the head, and from there to the clip's end. */
  leap: 0.25,
  hop: 0.25,
  /** The most seconds the folded pose is held on the way down. */
  hold: 12,
  /**
   * The side of the step's hit box, a cube (m). A foe in the air is stepped on only if its body reaches into the box's footprint
   * round her, at any height; others go up with it only if they reach into the cube round it. None further off is drawn in.
   */
  box: 1,
  /** Where her toes go: this much of the foe's scale above where it is. In the clip they are `toe` metres under her own floor. */
  head: 1.6,
  toe: 0.09,
  /** Metres higher each tread is than the one before, at least; and how far the leap bows above that. */
  climb: 1,
  arc: 0.6,
  /** The speed up (m/s) the tread gives the foe, and the one it gives her: less for it, so it stays under her. */
  lift: 5,
  rise: 7.5,
  dmg: 40,
} as const;
