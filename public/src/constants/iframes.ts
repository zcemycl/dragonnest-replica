import type { Span } from "@/types";

/** The i-frame lane: his body's own colour in X-ray, and how long a new one is (frames). */
export const IFRAME = {
  name: "I-frame",
  hint: "Your body hitbox is gone: nothing can hit you.",
  css: "rgb(92 255 122)",
  frames: 6,
} as const;

/** When no blow reaches the hero, by move key. Anywhere else in a move he can be hit. */
export const MADE_IFRAMES: Record<string, readonly Span[]> = {
  Dodge: [{ f: 0, to: 15 }],
  Salto: [{ f: 0, to: 18 }],
  SaltoRight: [{ f: 0, to: 18 }],
  Handspring: [{ f: 0, to: 58 }], // until she lands
  HandspringRight: [{ f: 0, to: 58 }],
  "S05_ThunderLeap@Thunder Leap": [{ f: 5, to: 24 }], // in the air
  Hurt: [{ f: 0, to: 17 }],
  Stagger: [{ f: 0, to: 28 }],
};
