import type { ArenaDef } from "./types";

export const ARENAS: ArenaDef[] = [
  {
    id: "valley",
    name: "Hollowmere",
    sub: "An abandoned village the goblins moved into",
    village: true,
    sky: [0x3f5379, 0xb98b86, 0xf3c58c],
    sun: 0xffd09a,
    sunPower: 3,
    sunDir: [0.6, 0.55, -0.45],
    hemi: [0xb9c6e8, 0x5c5238, 1.35],
    fog: [0xb59e93, 36, 125],
    ground: [0x5f6b34, 0x87843c, 0x7d6a48],
    rock: [0x9a9484, 0x625c50],
    grass: [0x56652c, 0xb9ae55],
    grassCount: 9000,
    grassHeight: 0.3,
    tree: "oak",
    floor: "path",
    ambient: "leaves",
    foe: { skin: 0x7c6a3c, cloth: 0xa82a26, accent: 0x3c3430 },
    boss: "Ghorrak the Campbreaker",
  },
];
