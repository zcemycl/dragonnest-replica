import type { ClassDef } from "@/types";
import { T } from "./class-tints";

export const ARCHER: ClassDef = {
  // Her model and clips: art/characters/archer01 (draw.py, export.py).
  id: "archer",
  name: "Archer",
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
};
