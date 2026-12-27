import type { FoeKind } from "../models";

export type Weight = "small" | "big" | "boss";

export type Reaction =
  "flinch" | "launch" | "juggle" | "stagger" | "knockdown" | "armor" | "kill";

export const AIR_MAX = 2.4,
  FLOAT_DELAY = 0.14;

export const WEIGHT: Record<FoeKind, Weight> = {
  grunt: "small",
  thrower: "small",
  brute: "big",
  boss: "boss",
};

export const HERO_MASS = 1;

export const MASS: Record<FoeKind, number> = {
  grunt: 0.35,
  thrower: 0.3,
  brute: Infinity,
  boss: Infinity,
};

export type State =
  | "enter"
  | "move"
  | "windup"
  | "strike"
  | "charge"
  | "air"
  | "down"
  | "rise"
  | "stagger"
  | "dead";

export const STATS: Record<
  FoeKind,
  {
    hp: number;
    speed: number;
    range: number;
    dmg: number;
    radius: number;
    rest: [number, number];
  }
> = {
  grunt: {
    hp: 270,
    speed: 3.5,
    range: 1.75,
    dmg: 55,
    radius: 0.4,
    rest: [1.4, 3],
  },
  thrower: {
    hp: 190,
    speed: 3,
    range: 11,
    dmg: 70,
    radius: 0.4,
    rest: [2.6, 4.5],
  },
  brute: {
    hp: 1250,
    speed: 2.5,
    range: 2.9,
    dmg: 120,
    radius: 0.85,
    rest: [1.6, 2.8],
  },
  boss: {
    hp: 12500,
    speed: 3,
    range: 4.6,
    dmg: 170,
    radius: 1.75,
    rest: [1, 2],
  },
};
