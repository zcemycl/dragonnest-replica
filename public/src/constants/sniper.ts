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
  /** Seconds the afterimage of each release lasts. */
  ghost: 0.5,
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
