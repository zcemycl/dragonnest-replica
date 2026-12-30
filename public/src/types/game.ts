/** A run of the arena: the real fight, the skill preview (no foes, free camera), debug mode (no health lost), or the scene preview (a first-person look round, no fight). */
export type RunMode = "fight" | "practice" | "debug" | "scene";
/** Fight difficulty: Normal is the current waves; Abyss doubles every foe. */
export type FightMode = "normal" | "abyss";

/** Whose volume slider a sound of the fight is under. */
export type SoundOwner = "hero" | "foe";
