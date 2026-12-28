import * as THREE from "three";
import type { Tint } from "../types";
import { BOW } from "@/constants";
import type { Throw } from "@/types";
import { throwOf } from "../effects";

export const SEEK = { step: 1 / 60, max: 900 };

export const POP_ROWS = { gap: 0.6, max: 6, height: 30 };

export const HELD: Throw = { effect: "stagger", launch: 0, push: 0 };

export const FOLLOW_REACH = 3;

export const EMBER: Tint = [0xfff0c0, 0xff7a20, 0x901800];

export const CUT_IN = 1.15;

export const UP = new THREE.Vector3(0, 1, 0);

export const LOOK = { side: 1.05, up: 0.6, down: 0.3 };

export const RUSH_TURN = 5;

export const TILT = { step: 0.00035, max: 0.5 };

/** The camera with her in the air: above `from` metres it rises with her all the way and backs off, `back` metres to a metre, `most` at most. */
export const CAM_AIR = { from: 1.5, back: 0.6, most: 4.5 };

export const SNIPE_DOWN = 0.9;

export const SHOULDER = 0.2;

export const MOUSE_STEP = 0.00015;

export const TOUCH_STEP = 0.00026;

export const PACE = { ahead: 6.4, side: 5.6, back: 4.4 };

export const GUARD_PACE = 2.4;

export const STEP_ASIDE = { dur: 0.36, busy: 0.3, len: 2 };

export const ARROW_STAGGER: Throw = { effect: "stagger", launch: 0, push: 0 };

export const ARROW_THROW: Throw = { ...throwOf(BOW.lift, 3), lift: true };

export const DOUBLE_TAP = 180;

export const WALK_KEYS = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowLeft",
  "ArrowDown",
  "ArrowRight",
];

export const EXPOSURE = 1.12;

export const SHEATHE_TIME = 1,
  DRAW_TIME = 0.8;

export const BREAK_DMG = 100;

export const STAGGER_HITS = 3,
  STAGGER_WINDOW = 2.5,
  STAGGER_TIME = 0.9;
