import { lerp, smooth } from "../util";
import { Pose, whip, lunge, Action } from "./helpers-1";

export const ACTIONS_B: Partial<Record<Action, (p: Pose, k: number) => void>> =
  {
    shootA: (p, k) => {
      const s = Math.exp(-k * 7);
      p.aR = [-1.55 + s * 0.35, 0.1, 0];
      p.aL = [-1.5, -0.35, 0];
      p.w = [1.5 - s * 0.4, 0, 0];
      p.torso = [-s * 0.2, 0.35, 0];
      p.head = [0, -0.3, 0];
      lunge(p, 0.7);
    },
    shootB: (p, k) => {
      const s = whip(k, 0.3, 0.5, 1, -0.6);
      p.aR = [-1.6 - s * 0.9, 0.2, 0];
      p.aL = [-1.2, -0.4, 0];
      p.w = [1.3, 0, 0];
      p.torso = [-s * 0.3, -0.3, 0];
      lunge(p);
    },
    roll: (p, k) => {
      p.y = -0.12 + 0.33 * (1 - Math.cos(k * Math.PI * 2));
      p.aL = [-1.3, 0, 0];
      p.aR = [-1.3, 0, 0];
      p.lL = [-1.5, 0, 0];
      p.lR = [-1.5, 0, 0];
      p.head = [0.5, 0, 0];
    },
    hurt: (p, k) => {
      const s = Math.exp(-k * 3);
      p.torso = [-0.6 * s, 0.4 * s, 0];
      p.head = [-0.5 * s, 0, 0];
      p.aL = [-0.6 * s, 0, 1];
      p.aR = [-0.6 * s, 0, -1];
      p.lL = [-0.5 * s, 0, 0];
      p.lR = [0.3 * s, 0, 0];
    },
    air: (p, k) => {
      p.hips = [-1.2 - k * 2.2, 0, Math.sin(k * 6) * 0.4];
      p.aL = [-2.4, 0, 0.9];
      p.aR = [-2.2, 0, -0.9];
      p.lL = [-0.6 + Math.sin(k * 14) * 0.4, 0, 0.2];
      p.lR = [-0.3 - Math.sin(k * 14) * 0.4, 0, -0.2];
      p.torso = [-0.4, 0, 0];
    },
    down: (p) => {
      p.hips = [-1.5, 0, 0];
      p.y = -0.24;
      p.aL = [-0.4, 0, 1.4];
      p.aR = [-0.4, 0, -1.4];
      p.lL = [-0.2, 0, 0.3];
      p.lR = [0, 0, -0.3];
    },
    rise: (p, k) => {
      const s = 1 - smooth(0, 0.8, k);
      p.hips = [-1.4 * s, 0, 0];
      p.y = -0.24 * s;
      p.lL = [-1.2 * s, 0, 0];
    },
    cheer: (p, k) => {
      p.aR = [-2.9, 0, -0.35];
      p.w = [0, 0, 0];
      p.aL = [0.2, 0, 0.9];
      p.y = Math.abs(Math.sin(k * 9)) * 0.04;
      p.head = [-0.2, 0.2, 0.1];
      p.torso = [-0.1, -0.15, 0];
    },
    windup: (p, k) => {
      const s = smooth(0, 0.6, k);
      p.aR = [-2.9 * s, 0, -0.25];
      p.w = [0.2 - s * 0.6, 0, 0];
      p.torso = [-0.4 * s, -0.3 * s, 0];
      p.aL = [-0.8 * s, 0, 0.5];
      p.lR = [0.4 * s, 0, 0];
    },
    smash: (p, k) => {
      const s = smooth(0, 0.25, k);
      p.aR = [lerp(-2.9, -0.5, s), 0.1, 0];
      p.w = [lerp(-0.4, 1.4, s), 0, 0];
      p.torso = [lerp(-0.4, 0.65, s), 0, 0];
      p.aL = [0.4, 0, 0.8];
      p.lL = [-0.6, 0, 0];
      p.lR = [0.5, 0, 0];
      p.y = -0.06;
    },
    throw: (p, k) => {
      const s = whip(k, 0.5, 0.65, 1, -1);
      p.aR = [-1.9 - s * 1.1, 0, 0];
      p.torso = [-s * 0.35, -s * 0.4, 0];
      p.aL = [-1.2, 0, 0.4];
    },
    roar: (p, k) => {
      const s = smooth(0, 0.25, k) * (1 - smooth(0.85, 1, k));
      p.torso = [-0.5 * s, 0, Math.sin(k * 60) * 0.03 * s];
      p.head = [-0.6 * s, 0, 0];
      p.aL = [-0.5 * s, 0, 1.4 * s];
      p.aR = [-0.5 * s, 0, -1.4 * s];
      p.y = -0.05 * s;
    },
    charge: (p, k) => {
      const c = Math.sin(k * 40);
      p.hips = [0.7, 0, 0];
      p.head = [-0.2, 0, 0];
      p.lL = [c, 0, 0];
      p.lR = [-c, 0, 0];
      p.aL = [0.8, 0, 0.5];
      p.aR = [0.8, 0, -0.5];
    },
  };
