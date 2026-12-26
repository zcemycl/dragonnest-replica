import type { Hit, HitField, Monster, MoveGroup, Phases, Range } from "@/types";

export const CLIP_FPS = 30;
export const DEBUG_STORAGE_KEY = "awakening-arena.debug";

/** Moves by category; names are short because the category tab says the rest. The class's skills go in after Attacks. */
export const MOVE_GROUPS: readonly MoveGroup[] = [
  [
    "Attacks",
    [
      ["Attack 1", "Combo1"],
      ["Attack 2", "Combo2"],
      ["Attack 3", "Combo3"],
      ["Finisher", "Combo4"],
      ["Shield blow", "ShieldBlow"],
    ],
  ],
  [
    "Moving",
    [
      ["Idle", "IdleFight"],
      ["Run", "Run"],
      ["Walk", "WalkForward"],
      ["Back", "WalkBack"],
      ["Left", "WalkLeft"],
      ["Right", "WalkRight"],
      ["Dodge", "Dodge"],
      ["Jump", "Jump"],
    ],
  ],
  [
    "Weapon away",
    [
      ["Put away", "IdleSheathe"],
      ["Idle", "IdleUnarmed"],
      ["Run", "RunUnarmed"],
      ["Draw", "IdleDraw"],
    ],
  ],
  [
    "Guard",
    [
      ["Stance", "GuardHold"],
      ["Walk", "GuardForward"],
      ["Parry", "Parry"],
    ],
  ],
  [
    "Hit",
    [
      ["Hurt", "Hurt"],
      ["Stagger", "Stagger"],
      ["Knocked up", "Air"],
      ["Knocked down", "Down"],
      ["Get up", "Rise"],
    ],
  ],
];
export const SKILL_GROUP_AT = 1;
export const FIRST_TAB = "Skills";
/** A skill without a clip of its own that holds the shield up plays this one. */
export const GUARD_CLIP = "GuardHold";

const STRIKE = ["Wind-up", "Strike", "Recovery"];
const TO_HIP = "Mace to hip";
/** Phases of some moves (frames from the art scripts), shown under the speed graph. */
export const PHASES: Record<string, Phases> = {
  Combo1: { cuts: [7, 13], names: STRIKE },
  Combo2: { cuts: [7, 13], names: STRIKE },
  Combo3: { cuts: [7, 13], names: STRIKE },
  Combo4: { cuts: [13, 20], names: ["Wind-up", "Slam", "Recovery"] },
  S03_GroundFist: {
    cuts: [10, 29, 37],
    names: [TO_HIP, "Hand raised", "Cross falls", "Mace back"],
  },
  S07_AegisBrace: {
    cuts: [10, 24, 34],
    names: [TO_HIP, "Down", "Rise", "Mace back"],
  },
  IdleSheathe: { cuts: [13], names: [TO_HIP, "Hands down"] },
  IdleDraw: { cuts: [17], names: ["Step back, reach", "Mace up"] },
  Jump: { cuts: [7, 17], names: ["Take-off", "In the air", "Landing"] },
};

export const MONSTERS: readonly Monster[] = [
  ["Goblin", "grunt"],
  ["Goblin thrower", "thrower"],
  ["Pig", "brute"],
  ["Ox (boss)", "boss"],
];

export const NEW_HIT: Omit<Hit, "f"> = {
  r: 2.5,
  ahead: 1.2,
  arc: 120,
  dmg: 60,
  launch: 0,
  push: 3,
};
/** A hit this hard lands with the heavy hit's sound and shake. */
export const HEAVY_HIT_DMG = 120;

export const HIT_FIELDS: readonly HitField[] = [
  { key: "dmg", label: "Damage", range: { min: 0, max: 400, step: 5 } },
  {
    key: "r",
    label: "Size",
    range: { min: 0.3, max: 8, step: 0.1 },
    unit: "m",
  },
  {
    key: "ahead",
    label: "Ahead",
    range: { min: -2, max: 8, step: 0.1 },
    unit: "m",
  },
  {
    key: "arc",
    label: "Arc",
    range: { min: 10, max: 360, step: 5 },
    unit: "°",
  },
  { key: "launch", label: "Launch", range: { min: 0, max: 14, step: 0.5 } },
  { key: "push", label: "Push", range: { min: 0, max: 10, step: 0.5 } },
];

export const SPEED_RANGE: Range = { min: 0.1, max: 2, step: 0.05 };
export const BRIGHTNESS_RANGE: Range = { min: 0.3, max: 2.5, step: 0.05 };

/** Speed graph: pixel size, padding, and its log2 speed range (×0.1 to ×4). */
export const GRAPH = {
  w: 392,
  h: 150,
  pad: { l: 30, r: 8, t: 8, b: 18 },
  lo: Math.log2(0.1),
  hi: Math.log2(4),
  grid: [0.25, 0.5, 1, 2, 4],
  minSpeed: 0.1,
  maxSpeed: 4,
} as const;

export const XRAY_COLORS = {
  game: 0xffb040,
  mine: 0x40e0ff,
  muted: 0x8a8a8a,
  struck: 0xff3b3b,
  hero: 0x5cff7a,
  foe: 0xff8a30,
  shot: 0xfff060,
} as const;
