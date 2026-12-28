/** [white-hot core, main hue, deep shade] */
export type Tint = readonly [number, number, number];

export type ClassId = "cleric" | "archer";

export type StepKind =
  | "spin"
  | "charge"
  | "leap"
  | "waves"
  | "beam"
  | "meteor"
  | "nova"
  | "vortex"
  | "volley"
  | "roller"
  | "flurry"
  | "pillars"
  | "tornado"
  | "finisher"
  | "blow"
  | "cross"
  | "fan"
  | "explode"
  | "sanctum"
  | "channel"
  | "beacon"
  | "ward"
  | "guard"
  | "sniper"
  | "rain"
  | "shower"
  | "drill"
  | "dive"
  | "soar"
  | "flipkick";

/** What falling, flying or rolling things look like. */
export type Missile =
  | "rock"
  | "ice"
  | "arrow"
  | "sword"
  | "orb"
  | "rocket"
  | "duck"
  | "gear"
  | "lance";

export interface Step {
  kind: StepKind;
  /** Seconds after the cast begins. */
  at?: number;
  dmg: number;
  /** Number of hits or projectiles. */
  n?: number;
  /** Radius in metres. */
  r?: number;
  dur?: number;
  /** Travel distance in metres. */
  len?: number;
  launch?: number;
  /** How hard each hit lands: 1 light, 2 hard, 3 crushing. Decides what big foes do (see Foe.hit); worked out from launch and push when left out. */
  power?: 1 | 2 | 3;
  /** Seconds between the step and its blast, where the kind has a wind-up (nova: 0.14 by default). */
  lag?: number;
  /** channel: the beam runs while the skill's key is held, at least `min` and at most `dur` seconds. */
  min?: number;
  /** beacon: health given back to the caster. */
  heal?: number;
  missile?: Missile;
  tint?: Tint;
}

export interface Skill {
  name: string;
  ribbon: string;
  desc: string;
  cd: number;
  tint: Tint;
  steps: Step[];
  /** A clip of the skinned model to play for the whole cast, in place of the steps' own poses. */
  anim?: string;
  /** The row of the bar it sits on, for a class that switches between rows with Z (see barRows). */
  row?: number;
}

export type WeaponKind =
  | "greatsword"
  | "staff"
  | "bow"
  | "mace"
  | "cannon"
  | "chakram"
  | "daggers"
  | "lance"
  | "gauntlets"
  | "katana";

export type HairStyle =
  "spiky" | "long" | "twintail" | "bob" | "bun" | "ponytail";
export type HatStyle =
  | "none"
  | "witch"
  | "beret"
  | "circlet"
  | "goggles"
  | "ears"
  | "veil"
  | "scarf"
  | "wings"
  | "leaf";

export interface Look {
  skin: number;
  hair: number;
  eye: string;
  main: number;
  trim: number;
  dark: number;
  metal: number;
  glow: number;
  hairStyle: HairStyle;
  hat: HatStyle;
  outfit: "coat" | "dress" | "armor" | "light";
}

export interface Costume {
  id: string;
  name: string;
  /** One line under the name on the ready stage. */
  note: string;
  /** Skinned model under public/. */
  model: string;
  /** Swatch colours for the picker: main, trim. */
  swatch: [number, number];
}

export interface ClassDef {
  id: ClassId;
  name: string;
  blurb: string;
  ranged: boolean;
  weapon: WeaponKind;
  tint: Tint;
  look: Look;
  /** Skinned model under public/, used in place of the primitive body. */
  model?: string;
  /** Seconds the clip that takes the weapon in hand lasts when a run starts (LOBBY_START.draw when left out). */
  draw?: number;
  /** Her dodge, when it is not the fencing step: seconds its clip lasts, seconds until she can act, and metres it carries her. */
  dodge?: { dur: number; busy: number; len: number };
  /** Outfits to pick from on the ready stage, each its own model with the same rig and clips; the first is the default. */
  costumes?: Costume[];
  /** On the bar in order: keys 1-0, - and = on page one, Z flips to the next twelve. */
  skills: Skill[];
  /** What the rows of the bar are called, where Z switches between them. */
  modes?: string[];
  /** The awakening on R, if the class has one. */
  awakening?: Skill;
}

export type TreeKind = "oak" | "amber" | "dead" | "pine" | "blossom";

export interface ArenaDef {
  id: string;
  name: string;
  sub: string;
  sky: [number, number, number];
  sun: number;
  sunPower: number;
  sunDir: [number, number, number];
  hemi: [number, number, number];
  fog: [number, number, number];
  ground: [number, number, number];
  rock: [number, number];
  grass: [number, number] | null;
  grassCount: number;
  grassHeight: number;
  tree: TreeKind;
  floor: "none" | "tiles" | "lava" | "path" | "ice";
  ambient: "pollen" | "leaves" | "fireflies" | "embers" | "snow";
  foe: { skin: number; cloth: number; accent: number };
  boss: string;
  /** Ringed by the abandoned village rather than cliffs. */
  village?: boolean;
}
