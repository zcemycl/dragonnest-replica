/** Generated scenery GLBs. Loaded from the Christmas bucket `models/` prefix. */
export const PROP_MODELS = [
  "oak",
  "amber-tree",
  "dead-tree",
  "pine",
  "boulder",
  "ice-boulder",
  "lava-rock",
  "tent",
  "cage",
  "crates",
  "banner",
  "campfire",
  "fence",
  "column",
  "arch",
  "crystal-purple",
  "crystal-lava",
  "crystal-ice",
  "mushroom",
  "log",
  "lantern",
  "bush",
  "sign",
  "totem",
  "abyss-crystal",
  "village-cobble",
  "village-cottage",
  "village-ruin",
  "village-windmill",
  "village-chapel",
  "village-well",
  "village-cart",
  "village-gate",
  "village-stall",
  "village-tree",
  "village-snag",
  "village-wall",
  "village-lamp",
  "village-graves",
  "village-scarecrow",
  "village-barrels",
  "village-ferns",
  "village-rocks",
  "village-pine",
  "village-grove",
  "village-campfire",
  "village-bench",
  "mist-oak",
  "mist-pine",
  "mist-snag",
  "mist-roots",
  "mist-stone",
  "mist-shrine",
  "mist-glowcaps",
  "mist-log",
] as const;

export type PropId = (typeof PROP_MODELS)[number];

export const propFile = (id: PropId) => `prop-${id}.glb`;

/** The lobby and the village arena: these load with the game. */
export const VILLAGE_PROPS = PROP_MODELS.filter((id) =>
  id.startsWith("village-"),
);

/** The foggy forest's own scenery. It loads when a fight there needs it. */
export const MIST_PROPS = PROP_MODELS.filter((id) => id.startsWith("mist-"));

/** For arenas that are neither. These load when a fight needs them. */
export const OUTSIDE_PROPS = PROP_MODELS.filter(
  (id) => !id.startsWith("village-") && !id.startsWith("mist-"),
);

/** What the abyss fight adds to the village. */
export const ABYSS_PROPS: PropId[] = ["abyss-crystal", "totem"];

export const TREE_PROP: Record<string, PropId> = {
  oak: "oak",
  amber: "amber-tree",
  dead: "dead-tree",
  pine: "pine",
  blossom: "oak",
};

export const ROCK_PROP: Record<string, PropId> = {
  valley: "boulder",
  amber: "boulder",
  ruins: "boulder",
  caldera: "lava-rock",
  frost: "ice-boulder",
};

export const CRYSTAL_PROP: Record<string, PropId> = {
  tiles: "crystal-purple",
  lava: "crystal-lava",
  ice: "crystal-ice",
};
