/** A run of the arena: the real fight, the skill preview (no foes, free camera), or debug mode (no health lost). */
export type RunMode = "fight" | "practice" | "debug";
/** Fight difficulty: Normal is the current waves; Abyss doubles every foe. */
export type FightMode = "normal" | "abyss";
