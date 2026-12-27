import type { ArenaDef } from "./types";

export const ARENAS: ArenaDef[] = [
  {
    id: "valley",
    name: "Verdant Valley",
    sub: "Goblin camp below the cliffs",
    sky: [0x5b86b8, 0xc4d3cf, 0xe9dcb4],
    sun: 0xfff0cc,
    sunPower: 3.1,
    sunDir: [0.55, 0.8, -0.35],
    hemi: [0xbfd8f0, 0x5a6a30, 1.25],
    fog: [0xb4c2b0, 34, 112],
    ground: [0x7c9e30, 0xa2b840, 0x9a8248],
    rock: [0xb4a88e, 0x786f5c],
    grass: [0x749630, 0xc8e054],
    grassCount: 15000,
    grassHeight: 0.34,
    tree: "oak",
    floor: "path",
    ambient: "pollen",
    foe: { skin: 0x7c6a3c, cloth: 0xa82a26, accent: 0x3c3430 },
    boss: "Ghorrak the Campbreaker",
  },
];
