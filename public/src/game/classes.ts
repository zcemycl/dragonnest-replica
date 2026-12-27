import type { ClassDef, Costume, Tint } from "./types";

const T = {
  azure: [0xeafaff, 0x45b4ff, 0x1440c8],
  fire: [0xfff2c0, 0xff6a1e, 0xb01408],
  ice: [0xf2ffff, 0x6fdcff, 0x2a6ce0],
  void: [0xffe2ff, 0xa63cff, 0x3a0a9a],
  gold: [0xfffbe0, 0xffc83a, 0xc06a08],
  leaf: [0xf4ffd8, 0x66ee4a, 0x0c8a42],
  teal: [0xe8fffa, 0x2fe6c4, 0x0a7a8a],
  rose: [0xffeaf4, 0xff5aa8, 0x9a1468],
  blood: [0xffe4d8, 0xff2c3a, 0x860820],
  wind: [0xf4fdff, 0x8ccdf0, 0x3f74b8],
  amber: [0xfff6d0, 0xff9a24, 0xb83c08],
} satisfies Record<string, Tint>;

export const CLASSES: ClassDef[] = [
  {
    id: "cleric",
    name: "Cleric",
    epithet: "Hammer of the Morning",
    ranged: false,
    weapon: "mace",
    tint: T.gold,
    model: "models/cleric.glb",
    blurb: "Shield first, sermon second, lightning third.",
    look: {
      skin: 0xffdfc8,
      hair: 0xece2c4,
      eye: "#4a78d0",
      main: 0xf2f0ea,
      trim: 0xe6b03c,
      dark: 0x28406e,
      metal: 0xe9d79c,
      glow: 0xffe27a,
      hairStyle: "bob",
      hat: "beret",
      outfit: "coat",
    },
    skills: [
      // The user's skills, keys 1-8. Their blows are in MADE_HITS; the steps do the rest.
      {
        name: "Lightning Lunge",
        ribbon: "Bolt",
        desc: "Charge behind the shield like a train, then spin and shove the line away.",
        cd: 6,
        tint: T.ice,
        anim: "S02_LightningLunge",
        steps: [
          {
            kind: "charge",
            at: 0.15,
            dmg: 0,
            len: 8,
            dur: 0.7,
          },
        ],
      }, // a 0.7 s shield-first run, then a spinning shield shove
      {
        name: "Saint Cross",
        ribbon: "Holy",
        desc: "Set the mace on the hip, raise a hand and let a great cross fall on the foe.",
        cd: 8,
        tint: T.gold,
        anim: "S03_GroundFist",
        steps: [
          {
            kind: "cross",
            at: 1.0,
            dmg: 0,
            r: 3.4,
            len: 8,
          },
        ],
      },
      {
        name: "Ward",
        ribbon: "Aegis",
        desc: "Raise the mace overhead: a shield sign lights above you and parries the next 10 hits, which take no health (30 s).",
        cd: 20,
        tint: T.azure,
        anim: "S09_Beacon",
        steps: [{ kind: "ward", at: 0.28, dmg: 0, n: 10, dur: 30 }],
      },
      {
        name: "Thunder Leap",
        ribbon: "Bolt",
        desc: "Leap and bring the mace down in a thunderclap.",
        cd: 9,
        tint: T.ice,
        anim: "S05_ThunderLeap",
        steps: [
          {
            kind: "leap",
            at: 0.1,
            dmg: 0,
            r: 5.5,
            len: 6,
          },
        ],
      },
      {
        name: "Aegis Brace",
        ribbon: "Aegis",
        desc: "Set the mace on the hip, raise a hand, then drop to one knee and touch the ground: a holy circle opens ahead of him and beams of light rise from it, burning every foe inside.",
        cd: 10,
        tint: T.gold,
        anim: "S07_AegisBrace",
        steps: [
          {
            kind: "sanctum",
            at: 0.75,
            dmg: 0,
            r: 4.5,
            dur: 5,
          },
        ],
      }, // the hand meets the floor at frame 24 of 39 (0.8 s)
      {
        name: "Bolt Drive",
        ribbon: "Bolt",
        desc: "Hold the key: raise the mace ahead and pour a great beam of lightning down the line until you let go (up to 3 s).",
        cd: 12,
        tint: T.azure,
        anim: "S08_BoltDrive",
        steps: [
          {
            kind: "channel",
            at: 0.25,
            dmg: 0,
            r: 0.8,
            dur: 3,
            min: 0.4,
            len: 20,
          },
        ],
      },
      {
        name: "Beacon",
        ribbon: "Holy",
        desc: "Raise the mace overhead like a torch: holy light heals you and bursts out, burning every foe around you.",
        cd: 12,
        tint: T.gold,
        anim: "S09_Beacon",
        steps: [
          {
            kind: "beacon",
            at: 0.28,
            dmg: 0,
            r: 5,
            heal: 250,
          },
        ],
      },
      {
        name: "Shield Wall",
        ribbon: "Aegis",
        desc: "Raise the shield before your face and lean in behind it for 5 s: walk with WASD while every hit lands on the shield for no damage.",
        cd: 15,
        tint: T.azure,
        steps: [{ kind: "guard", at: 0.05, dmg: 0, dur: 5 }],
      },
    ],
  },
  {
    // Her model and clips: art/characters/archer01 (draw.py, export.py).
    id: "archer",
    name: "Archer",
    epithet: "Arrow of the Greenwood",
    ranged: true,
    modes: ["Arrow", "Combat"],
    weapon: "bow",
    tint: T.leaf,
    model: "models/archer01.glb",
    draw: 1.45, // she reaches behind her for the bow
    dodge: { dur: 0.58, busy: 0.5, len: 3 }, // a cartwheel
    blurb:
      "Shoots on the move: her legs keep walking while the arrows fly. The faster you click, the faster she draws. Click during a dodge for a Dodge Shot, or dodge again to salto further.",
    look: {
      skin: 0xffe2cc,
      hair: 0xf0c83c,
      eye: "#3aa0a0",
      main: 0x3f9a18,
      trim: 0xc8642a,
      dark: 0x2c3020,
      metal: 0xb8b098,
      glow: 0x58c8ff,
      hairStyle: "long",
      hat: "circlet",
      outfit: "light",
    },
    skills: [
      {
        name: "Sniper Stand",
        ribbon: "Shot",
        desc: "Hold your ground and shoot 20 arrows: she draws by herself, and each goes when you let go of the attack. Each goes through every foe in its way. You stay on the spot until they are spent; press the key again or dodge to leave early.",
        cd: 18,
        tint: T.leaf,
        anim: "SniperStand",
        steps: [{ kind: "sniper", at: 0, dmg: 60, n: 20 }],
      },
      {
        name: "Air Rain",
        ribbon: "Shot",
        desc: "Spring high into the air and rain 20 arrows on the ground ahead. Each bursts where it comes down. Also from a jump: press the key, or click twice.",
        cd: 16,
        tint: T.leaf,
        anim: "AirRain",
        steps: [{ kind: "rain", at: 0, dmg: 35, n: 20 }],
      },
      {
        name: "Arrow Shower",
        ribbon: "Shot",
        desc: "Lunge, lean back and pour 100 arrows into the sky in 5 s. They rain over a wide circle 15 m ahead. Dodge to break off.",
        cd: 20,
        tint: T.leaf,
        anim: "ArrowShower",
        steps: [{ kind: "shower", at: 0, dmg: 25, n: 100 }],
      },
      {
        name: "Whirl Dash",
        ribbon: "Wind",
        desc: "Lift off and drill into the foe feet first, then stamp down in a lunge; the whole move hits. A big foe stops the drill. Also from a dodge: right click.",
        cd: 2,
        tint: T.wind,
        anim: "WhirlDash",
        row: 1,
        steps: [{ kind: "drill", at: 0, dmg: 110 }],
      },
      {
        name: "Eagle Dive",
        ribbon: "Wind",
        desc: "Somersault up, dive feet first in a Y and flip back off the ground; the whole move hits. Also from a jump: click.",
        cd: 2,
        tint: T.wind,
        anim: "EagleDive",
        row: 1,
        steps: [{ kind: "dive", at: 0, dmg: 130 }],
      },
      {
        name: "Rising Spin",
        ribbon: "Wind",
        desc: "Right click by a foe that is staggered or in the air: five backward somersaults, hitting all the way, carry it up with you. An air attack can cut in.",
        cd: 2,
        tint: T.leaf,
        anim: "RisingSpin",
        row: 1,
        steps: [{ kind: "soar", at: 0, dmg: 12 }],
      },
    ],
  },
];

/**
 * The rows of a class's bar, each the indices of its skills: by Skill.row where the class switches rows,
 * else twelve at a time.
 */
export function barRows({ skills }: ClassDef, size = 12) {
  const rows: number[][] = [];
  skills.forEach((s, i) =>
    (rows[s.row ?? Math.floor(i / size)] ??= []).push(i),
  );
  return rows;
}

export const classById = (id: string) =>
  CLASSES.find((c) => c.id === id) ?? CLASSES[0];

/** The costume picked for a class (its first when the pick is unknown), or undefined when it has none. */
export const costumeOf = (def: ClassDef, id: string): Costume | undefined =>
  def.costumes?.find((c) => c.id === id) ?? def.costumes?.[0];

/** The model to load for a class in the picked costume. */
export const modelOf = (def: ClassDef, costume: string) =>
  costumeOf(def, costume)?.model ?? def.model;
