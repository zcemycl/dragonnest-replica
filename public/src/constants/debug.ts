import type {
  Hit,
  HitEffect,
  HitField,
  Monster,
  MoveGroup,
  Phases,
  Range,
  Throw,
  TickField,
  WindowId,
  WindowPos,
} from "@/types";

export const CLIP_FPS = 30;
/** Pause between two goes of the looping move (s). */
export const LOOP_GAP = 0.5;
export const DEBUG_STORAGE_KEY = "awakening-arena.debug";
/** Written into every save; one without it is from before Saint Cross fell where he aims. */
export const SAVE_REV = 1;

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
      ["Dodge Shot", "DodgeShot"],
      ["Air Snipe", "AirSnipe"],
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
  DodgeShot: {
    cuts: [5, 16, 20, 28],
    names: ["Land", "Draw, still", "Thrown back", "Side lunge", "Ready"],
  },
  AirRain: {
    cuts: [3, 10, 27, 32],
    names: ["Crouch", "Spring", "Arrows", "Fall", "Landing"],
  },
  AirSnipe: {
    cuts: [5, 29, 63, 79],
    names: ["Crouch", "Five saltos", "Aim", "Fall", "Landing"],
  },
  ArrowShower: {
    cuts: [6, 14, 134],
    names: ["Lunge", "Draw", "Arrows", "Ready"],
  },
  Jump: { cuts: [7, 17], names: ["Take-off", "In the air", "Landing"] },
};

export const MONSTERS: readonly Monster[] = [
  ["Goblin", "grunt"],
  ["Goblin thrower", "thrower"],
  ["Pig", "brute"],
  ["Ox (boss)", "boss"],
];

/** The hit effects: name, what the monster does, and the speeds each starts with. */
export const HIT_EFFECTS: Record<
  HitEffect,
  { name: string; hint: string; made: Throw }
> = {
  stagger: {
    name: "Stagger",
    hint: "Reels, stays where it is",
    made: { effect: "stagger", launch: 0, push: 0 },
  },
  float: {
    name: "Float",
    hint: "Reels, then goes up; hardly moves back",
    made: { effect: "float", launch: 6.5, push: 0.6 },
  },
  blow: {
    name: "Blow away",
    hint: "Flies far back",
    made: { effect: "blow", launch: 6, push: 16 },
  },
};

/** A hit marked on a move that has none; what the move hits with gives it a shape (ANCHOR_SHAPES). */
export const NEW_HIT: Omit<Hit, "type" | "f" | "on" | "shape"> = {
  dmg: 60,
  ...HIT_EFFECTS.stagger.made,
};
/** A hit this hard lands with the heavy hit's sound and shake. */
export const HEAVY_HIT_DMG = 120;

export const HIT_FIELDS: readonly HitField[] = [
  { key: "dmg", label: "Damage", range: { min: 0, max: 400, step: 5 } },
];
/** For a hit that keeps striking. */
export const TICK_FIELDS: readonly TickField[] = [
  { key: "every", label: "Every", range: { min: 0.05, max: 1, step: 0.01 } },
  { key: "secs", label: "Duration", range: { min: 0.2, max: 10, step: 0.1 } },
];
/** For the effects that throw the monster. */
export const THROW_FIELDS: readonly HitField[] = [
  { key: "launch", label: "Height", range: { min: 2, max: 14, step: 0.5 } },
  { key: "push", label: "Push", range: { min: 0, max: 25, step: 0.2 } },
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

/** The hit timeline, in the speed graph's units: its height, where its lanes start, and how tall each is: one per type, then i-frames. */
export const TIMELINE = { h: 119, top: 14, lane: 21 } as const;

export const XRAY_COLORS = {
  /** A body a blow landed on. */
  struck: 0xff3b3b,
  hero: 0x5cff7a,
  foe: 0xff8a30,
  foeBlow: 0xff3a8a,
  solid: 0x7a9cff,
  shot: 0xfff060,
  /** The shape open in the Collision window. */
  focus: 0xffffff,
} as const;

/** Each window's width (px) and first place; x below 0 counts from the right edge; under: the window it stacks on. */
export const WINDOWS: Record<
  WindowId,
  WindowPos & { w: number; under?: WindowId }
> = {
  moves: { x: 16, y: 16, w: 380, shut: false },
  rhythm: { x: 16, y: null, w: 400, shut: false, under: "moves" },
  collide: { x: -16, y: 16, w: 360, shut: false },
};
export const WINDOW_MARGIN = 8;
