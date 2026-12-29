import type { Hit, ShapeDef } from "@/types";
import { AERIAL_STEP } from "../aerial-step";
import { AIR_RAIN, ARROW_SHOWER } from "../air-rain";
import {
  AIR_SNIPE,
  EAGLE_DIVE,
  RISING_SPIN,
  WHIRL_DASH,
} from "../archer-combat";
import { BOW, DODGE_SHOT } from "../bow";
import { box, capsule, SHOT_RADIUS, sphere } from "../collision";
import { artFrame } from "../clip";
import { FLIP_KICK } from "../flip-kick";
import { FAINT_KICK, WHEEL_KICK } from "../kicks";
import { SNIPER } from "../sniper";
import { float, type Hits, lifted, stagger } from "./shared";

/** Where her damage is: the move's key, which her code and the debug windows read it by. */
export const ARCHER_MOVES = {
  shot: "ArmsShot",
  dodgeShot: DODGE_SHOT.clip,
  airSnipe: AIR_SNIPE.clip,
  sniper: "SniperStand@Sniper Stand",
  rain: "AirRain@Air Rain",
  shower: "ArrowShower@Arrow Shower",
  whirl: "WhirlDash@Whirl Dash",
  eagle: "EagleDive@Eagle Dive",
  spin: "RisingSpin@Rising Spin",
  flip: "FlipKick@Flip Kick",
  tread: AERIAL_STEP.clip,
  wheel: WHEEL_KICK.clip,
  faint: FAINT_KICK.clip,
} as const;

/** An arrow of her own: the ball is its burst where it stops, or for one that goes through, what it touches on the way. */
const arrow = (
  f: number,
  dmg: number,
  r: number,
  rest?: Partial<Hit>,
): Hit => ({
  type: "projectile",
  cue: "arrow",
  f: artFrame(f),
  dmg,
  ...stagger,
  power: 2,
  on: "left",
  shape: sphere(r, 0),
  ...rest,
});
/** A blow of her body. */
const strikes = (
  cue: string,
  f: number,
  dmg: number,
  shape: ShapeDef,
  rest?: Partial<Hit>,
): Hit => ({
  type: "physical",
  cue,
  f: artFrame(f),
  dmg,
  ...stagger,
  power: 1,
  on: "body",
  shape,
  ...rest,
});
const through = SHOT_RADIUS.hero;

/** Her code fires each of these by its cue, when and where the move has her: f is only where the windows show it. */
export const ARCHER_HITS: Hits = {
  [ARCHER_MOVES.shot]: [arrow(BOW.loose * BOW.shot * 24, 46, 0.9)],
  [ARCHER_MOVES.dodgeShot]: [arrow(DODGE_SHOT.loose * 32, 110, 0.9)],
  [ARCHER_MOVES.airSnipe]: [arrow(AIR_SNIPE.loose, 300, through)],
  [ARCHER_MOVES.sniper]: [
    arrow(SNIPER.draw * 24, 60, through, { ...float(6.5), lift: true }),
  ],
  [ARCHER_MOVES.rain]: [arrow(AIR_RAIN.first, 35, 1.2)],
  [ARCHER_MOVES.shower]: [arrow(ARROW_SHOWER.first, 25, 1.1)],
  [ARCHER_MOVES.whirl]: [
    strikes(
      "drill",
      WHIRL_DASH.dive,
      18,
      // along her legs, from the hips to past the feet
      { ...capsule(0.85, 2.93, 0.775, 0.6), pitch: -90 },
      {
        tick: {
          every: 0.1,
          secs: WHIRL_DASH.spring + WHIRL_DASH.drill + WHIRL_DASH.land,
        },
      },
    ),
    strikes("stamp", WHIRL_DASH.plant, 110, capsule(2.2, 8.4, 1, 1), {
      ...lifted(8),
      power: 3,
      heavy: true,
    }),
  ],
  [ARCHER_MOVES.eagle]: [
    strikes("drill", EAGLE_DIVE.off, 18, capsule(0.9, 3.3, 0.95), {
      tick: { every: 0.1, secs: 1.4 },
    }),
    strikes("stamp", EAGLE_DIVE.hit, 130, capsule(2.6, 9.2, 1), {
      ...float(6.5),
      power: 2,
      heavy: true,
    }),
  ],
  [ARCHER_MOVES.spin]: [
    // its lower end is drawn down to the floor, where the foe comes up from
    strikes("spin", RISING_SPIN.off, 12, capsule(1.5, 4.5, 0.75), {
      ...lifted(10),
      tick: { every: 0.048, secs: 0.78 },
    }),
  ],
  [ARCHER_MOVES.flip]: [
    strikes("ram", FLIP_KICK.hit, 160, capsule(1.4, 6.8, 1, 1), {
      power: 3,
      heavy: true,
    }),
    arrow(FLIP_KICK.first, 60, through),
    arrow(
      FLIP_KICK.first + FLIP_KICK.every * (FLIP_KICK.arrows - 1),
      60,
      through,
      { cue: "last", ...lifted(8) },
    ),
  ],
  // her kicks have no cue: they land by themselves, as the Cleric's do. The first holds the foe there for the second
  [ARCHER_MOVES.wheel]: [
    {
      type: "physical",
      f: artFrame(WHEEL_KICK.swing - 1),
      to: artFrame(WHEEL_KICK.swing + 2),
      dmg: 140,
      ...stagger,
      power: 3,
      on: "body",
      shape: sphere(0.9, 1.4, 1),
    },
  ],
  [ARCHER_MOVES.faint]: [
    {
      type: "physical",
      f: artFrame(FAINT_KICK.swing - 1),
      to: artFrame(FAINT_KICK.swing + 3),
      // light, and it never kills (strikeFoe): the foe has to live to be seen fainted
      dmg: 40,
      ...stagger,
      push: FAINT_KICK.push,
      debuff: "faint",
      power: 3,
      on: "body",
      shape: sphere(0.9, 1.3, 1),
    },
  ],
  [ARCHER_MOVES.tread]: [
    // its width also picks which foes she can step on
    strikes("tread", AERIAL_STEP.tread, 40, box(1, 1, 1, 0), {
      ...lifted(5),
      power: 2,
    }),
  ],
};
