/** The debug windows' clock, and the hit table's: frames a second. */
export const CLIP_FPS = 30;

/** Her art runs at 24 frames a second: one of its frames on that clock. */
export const artFrame = (f: number) => Math.round((f * CLIP_FPS) / 24);
