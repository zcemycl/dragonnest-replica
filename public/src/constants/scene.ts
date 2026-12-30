import type { FoeKind } from "@/game";

/** Scene preview: walking the arena in first person. Metres and seconds. */
export const SCENE = {
  eye: 1.6,
  fov: 65,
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
