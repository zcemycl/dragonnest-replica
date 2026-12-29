import { ARCHER_HITS } from "./archer";
import { CLERIC_HITS } from "./cleric";
import type { Hits } from "./shared";

export { ARCHER_MOVES } from "./archer";
export { CLERIC_RIDES as MADE_RIDES } from "./cleric";
export { ANCHOR_SHAPES } from "./shared";

/** Every blow the hero lands, by move key, on what deals it. The fight, X-ray and the Collision window all read these. */
export const MADE_HITS: Hits = { ...CLERIC_HITS, ...ARCHER_HITS };
