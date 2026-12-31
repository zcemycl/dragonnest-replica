import type { FoeKind } from "@/game";

/** Scene preview: walking the arena in first person. Metres and seconds. */
export const SCENE = {
  eye: 1.6,
  fov: 65,
  /** third person: how far behind, what height it turns about, and its field of view */
  back: 4.8,
  chest: 1.45,
  backFov: 58,
  /** X-ray view: this near to the eye, things stay whichever way you face */
  keep: 4,
  walk: 4.5,
  run: 10,
  /** how far you can look up or down, radians */
  tilt: 1.3,
  /** your own width, kept out of walls and monsters */
  body: 0.4,
  /** monsters closer than this turn to watch you */
  notice: 12,
  /** where you start in the village */
  startZ: -9,
  /** monsters to a row, and the space between them across and back */
  row: 5,
  gap: [2.6, 3.2],
  /** the village's line-up; the Mistwood shows each clearing's own group */
  village: [
    "grunt",
    "grunt",
    "grunt",
    "grunt",
    "grunt",
    "thrower",
    "thrower",
    "brute",
    "brute",
    "boss",
  ] as FoeKind[],
};

/** The scene preview's X-ray view from above. Metres. */
export const SCENE_MAP = {
  fov: 45,
  /** how far the overhead eye stands off: at first, at its nearest and farthest */
  distance: 48,
  near: 10,
  far: 220,
  /** its tilt down, radians: at first, and the range a right drag allows */
  pitch: 0.85,
  flattest: 0.35,
  steepest: 1.5,
  /** radians of turn to a pixel dragged */
  turn: 0.006,
  /** how solid the scenery stays, so you can see the ground through it */
  fade: 0.55,
  /** the side map: its width in pixels, and the ground it shows as [x from, x to, z from, z to] */
  width: 250,
  trail: [-46, 48, -24, 268],
  circle: [-48, 48, -48, 48],
  /** a drag shorter than this, in pixels, is a click */
  click: 6,
  dots: {
    grunt: "#ff6a4a",
    thrower: "#ffb03a",
    brute: "#e8437a",
    boss: "#c07bff",
  },
};
