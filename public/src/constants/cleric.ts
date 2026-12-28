import type { ClassDef } from "@/types";
import { T } from "./class-tints";

export const CLERIC: ClassDef = {
  id: "cleric",
  name: "Cleric",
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
    // The user's skills, keys 1-9. Their blows are in MADE_HITS; the steps do the rest.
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
    {
      name: "Lightning Blast",
      ribbon: "Bolt",
      desc: "Set the mace on the hip, point a flat hand ahead, give the body a short twist: lightning bursts out ahead in a fan. Those it hits turn dark blue for 10 s: every 2 s a strike stops their move and jumps along the ground to another foe.",
      cd: 10,
      tint: T.ice,
      anim: "LightningBlast",
      steps: [{ kind: "fan", at: 0.82, dmg: 0, r: 9 }],
    }, // the twist that lets it go is frames 23-27 of 50
    {
      name: "Lightning Explosion",
      ribbon: "Bolt",
      desc: "Raise the shield to shoulder height, then swing the arm round straight ahead: lightning explodes before you, throwing back every foe around the blast. Every foe under Lightning Blast's shock loses it to a great thunder, however far off.",
      cd: 12,
      tint: T.ice,
      anim: "LightningExplosion",
      steps: [{ kind: "explode", at: 0.72, dmg: 0, r: 4, len: 2.5 }],
    }, // the shield is up at frame 12 of 46, the arm straight ahead at 22, and it bursts at 23
  ],
};
