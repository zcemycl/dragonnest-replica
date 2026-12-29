import { lerp, smooth } from "../util";
import { Pose, whip, lunge, Action, bash } from "./helpers-1";

export const ACTIONS_A: Partial<Record<Action, (p: Pose, k: number) => void>> =
  {
    // One-handed weapon brought from high behind down to the front; the shield arm swings out to the left to make room.
    bashA: (p, k) => bash(p, k, 1),
    finish: (p, k) => {
      const s = whip(k, 0.35, 0.55, 1, -1);
      p.torso = [-s * 0.5, 0, 0];
      p.aR = [-1.7 - s * 1.25, 0.2, 0];
      p.aL = [-1.7 - s * 1.2, -0.3, 0];
      p.w = [0.9 - s * 0.5, 0, 0];
      lunge(p);
    },
    dodge: (p, k) => {
      lunge(p, Math.sin(k * Math.PI));
    },
    salto: (p, k) => ACTIONS_A.dodge!(p, k),
    bashB: (p, k) => bash(p, k, -1),
    skill: (p, k) => {
      const s = smooth(0, 0.25, k);
      p.aR = [-2.9 * s, 0, -0.2];
      p.w = [0.1, 0, 0];
      p.aL = [-0.5, 0, 0.9];
      p.torso = [-0.18 * s, 0, 0];
      p.head = [-0.3 * s, 0, 0];
      p.lL = [-0.2, 0, 0.12];
      p.lR = [0.25, 0, -0.12];
    },
    bashC: (p, k) => {
      const s = whip(k, 0.3, 0.5, -0.4, 1);
      p.aL = [-1.45 * Math.max(0, s), 0, 0.3];
      p.o = [1.5, 0, 0];
      p.torso = [0.2 * s, 0.35 * s, 0];
      p.aR = [0.3, 0, -0.3];
      lunge(p);
    },
    leap: (p, k) => {
      const s = smooth(0.45, 0.72, k);
      p.hips = [lerp(-0.35, 0.5, s), 0, 0];
      p.aR = [lerp(-3, -0.8, s), 0.2, 0];
      p.aL = [lerp(-3, -0.8, s), -0.2, 0];
      p.w = [lerp(0.1, 1.3, s), 0, 0];
      p.lL = [lerp(-1.1, -0.8, s), 0, 0];
      p.lR = [lerp(0.5, 0.6, s), 0, 0];
      p.y = k > 0.72 ? -0.14 : 0;
    },
  };
