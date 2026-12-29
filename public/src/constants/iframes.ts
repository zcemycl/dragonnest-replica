import type { ClassId, Span } from "@/types";
import { HANDSPRING } from "./bow";
import { artFrame } from "./clip";

/** The i-frame lane: his body's own colour in X-ray, and how long a new one is (frames). */
export const IFRAME = {
  name: "I-frame",
  hint: "Your body hitbox is gone: nothing can hit you.",
  css: "rgb(92 255 122)",
  frames: 6,
} as const;

/** When no blow reaches the hero, by move key. Anywhere else in a move he can be hit. */
const MADE_IFRAMES: Record<string, readonly Span[]> = {
  Dodge: [{ f: 0, to: 15 }],
  Salto: [{ f: 0, to: artFrame(18) }], // until her feet are back down
  Handspring: [{ f: 0, to: artFrame(HANDSPRING.land) }], // until she lands
  "S05_ThunderLeap@Thunder Leap": [{ f: 5, to: 24 }], // in the air
  Hurt: [{ f: 0, to: 17 }],
  Stagger: [{ f: 0, to: 28 }],
};

/** A class's own, on a move two of them share by name. */
const CLASS_IFRAMES: Partial<Record<ClassId, Record<string, readonly Span[]>>> =
  {
    // until her cartwheel has come all the way round (art: archer01/draw.py, "Cartwheel", frame 18 of 20)
    archer: { Dodge: [{ f: 0, to: artFrame(18) }] },
  };
/** The i-frames a class's move is made with, if any. */
export const madeIFramesOf = (id: ClassId, key: string) =>
  CLASS_IFRAMES[id]?.[key] ?? MADE_IFRAMES[key];
