import type { ClassId, Phases } from "@/types";
import { artFrame } from "./clip";

const STRIKE = ["Wind-up", "Strike", "Recovery"];
const TO_HIP = "Mace to hip";
const JUMP: Phases = {
  cuts: [7, 17],
  names: ["Take-off", "In the air", "Landing"],
};

/** Phases of some moves (frames from the art scripts), shown under the speed graph, by class and clip. */
export const PHASES: Record<ClassId, Record<string, Phases>> = {
  cleric: {
    Combo1: { cuts: [7, 13], names: STRIKE },
    Combo2: { cuts: [7, 13], names: STRIKE },
    Combo3: { cuts: [7, 13], names: STRIKE },
    Combo4: { cuts: [13, 20], names: ["Wind-up", "Slam", "Recovery"] },
    KickRight: { cuts: [11, 15], names: ["Spin", "Strike", "Deep landing"] },
    KickLeft: { cuts: [9, 15], names: ["Spring", "Strike", "Ready"] },
    S03_GroundFist: {
      cuts: [10, 29, 37],
      names: [TO_HIP, "Hand raised", "Cross falls", "Mace back"],
    },
    LightningBlast: {
      cuts: [10, 18, 23, 34],
      names: [TO_HIP, "Turn back", "Wound", "Blast", "Mace back"],
    },
    LightningExplosion: {
      cuts: [12, 22, 34],
      names: ["Shield up", "Swing round", "Burst", "Shield back"],
    },
    S07_AegisBrace: {
      cuts: [10, 24, 34],
      names: [TO_HIP, "Down", "Rise", "Mace back"],
    },
    IdleSheathe: { cuts: [13], names: [TO_HIP, "Hands down"] },
    IdleDraw: { cuts: [17], names: ["Step back, reach", "Mace up"] },
    Jump: JUMP,
  },
  archer: {
    ArmsShot: {
      cuts: [7, 11].map(artFrame),
      names: ["Draw", "Release", "Next arrow"],
    },
    DodgeShot: {
      cuts: [5, 16, 20, 28].map(artFrame),
      names: ["Land", "Draw, still", "Thrown back", "Side lunge", "Ready"],
    },
    Handspring: {
      cuts: [10, 14, 58].map(artFrame),
      names: ["Run-up", "Arm curls", "Flight", "Landing"],
    },
    AirRain: {
      cuts: [3, 10, 27, 32].map(artFrame),
      names: ["Crouch", "Spring", "Arrows", "Fall", "Landing"],
    },
    AirSnipe: {
      cuts: [5, 29, 63, 79].map(artFrame),
      names: ["Crouch", "Five saltos", "Aim", "Fall", "Landing"],
    },
    ArrowShower: {
      cuts: [6, 14, 134].map(artFrame),
      names: ["Lunge", "Draw", "Arrows", "Ready"],
    },
    FlipKick: {
      cuts: [12, 15, 23, 34].map(artFrame),
      names: ["Charge", "Hit", "Back handspring", "Five arrows", "Ready"],
    },
    WheelKick: {
      cuts: [10, 15].map(artFrame),
      names: ["Spin up", "Strike", "Round and down"],
    },
    FaintKick: {
      cuts: [10, 15, 24].map(artFrame),
      names: ["Turn", "Strike", "Set down", "Step round"],
    },
    Jump: JUMP,
  },
};
