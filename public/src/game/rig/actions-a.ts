import { lerp, smooth } from "../util";
import { Pose, whip, lunge, Action, bash } from "./helpers-1";

export const ACTIONS_A: Partial<Record<Action, (p: Pose, k: number) => void>> =
  {
    swingA: (p, k) => {
      const s = whip(k, 0.22, 0.5, -1, 1);
      p.torso = [0.15, s * 0.95, 0];
      p.hips = [0, s * 0.35, 0];
      p.aR = [-1.5, s * 1.1, 0];
      p.w = [1.25, 0, 0];
      p.aL = [0.4, 0, 0.9];
      p.head = [0, -s * 0.6, 0];
      lunge(p);
    },
    // One-handed weapon brought from high behind down to the front; the shield arm swings out to the left to make room.
    bashA: (p, k) => bash(p, k, 1),
    finish: (p, k) => ACTIONS_A.over!(p, k),
    dodge: (p, k) => {
      lunge(p, Math.sin(k * Math.PI));
    },
    salto: (p, k) => ACTIONS_A.dodge!(p, k),
    bashB: (p, k) => bash(p, k, -1),
    // Shield push: draw it in, then drive it forward with a step.
    blow: (p, k) => ACTIONS_A.bashC!(p, k),
    skill: (p, k) => ACTIONS_A.raise!(p, k),
    bashC: (p, k) => {
      const s = whip(k, 0.3, 0.5, -0.4, 1);
      p.aL = [-1.45 * Math.max(0, s), 0, 0.3];
      p.o = [1.5, 0, 0];
      p.torso = [0.2 * s, 0.35 * s, 0];
      p.aR = [0.3, 0, -0.3];
      lunge(p);
    },
    swingB: (p, k) => {
      const s = whip(k, 0.22, 0.5, 1, -1.05);
      p.torso = [0.15, s * 0.95, 0];
      p.hips = [0, s * 0.35, 0];
      p.aR = [-1.45, s * 1.2, 0];
      p.w = [1.25, 0, 0];
      p.aL = [-0.9, 0.3 * s, 0.5];
      p.head = [0, -s * 0.6, 0];
      lunge(p);
    },
    over: (p, k) => {
      const s = whip(k, 0.35, 0.55, 1, -1);
      p.torso = [-s * 0.5, 0, 0];
      p.aR = [-1.7 - s * 1.25, 0.2, 0];
      p.aL = [-1.7 - s * 1.2, -0.3, 0];
      p.w = [0.9 - s * 0.5, 0, 0];
      lunge(p);
    },
    spin: (p, k) => {
      p.hips = [0, k * Math.PI * 2 * 3, 0];
      p.aR = [-1.5, -0.9, 0];
      p.aL = [-1.4, 0.9, 0];
      p.w = [1.5, 0, 0];
      p.o = [1.5, 0, 0];
      p.torso = [0.2, 0, 0];
      p.lL = [-0.35, 0, 0.35];
      p.lR = [0.35, 0, -0.35];
      p.y = -0.06;
    },
    dash: (p) => {
      p.hips = [0.75, 0, 0];
      p.head = [-0.6, 0, 0];
      p.aR = [-1.2, 0.1, 0];
      p.w = [1.5, 0, 0];
      p.aL = [1.2, 0, 0.5];
      p.lL = [0.9, 0, 0];
      p.lR = [0.3, 0, 0];
      p.y = -0.06;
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
    raise: (p, k) => {
      const s = smooth(0, 0.25, k);
      p.aR = [-2.9 * s, 0, -0.2];
      p.w = [0.1, 0, 0];
      p.aL = [-0.5, 0, 0.9];
      p.torso = [-0.18 * s, 0, 0];
      p.head = [-0.3 * s, 0, 0];
      p.lL = [-0.2, 0, 0.12];
      p.lR = [0.25, 0, -0.12];
    },
    channel: (p) => {
      p.aR = [-1.55, 0.15, 0];
      p.aL = [-1.5, -0.3, 0];
      p.w = [1.5, 0, 0];
      p.torso = [0.1, -0.1, 0];
      lunge(p, 0.8);
      p.y = -0.07 + Math.sin(performance.now() * 0.05) * 0.008;
    },
    burst: (p, k) => {
      const s = smooth(0.15, 0.35, k);
      p.aR = [lerp(-1.2, -0.6, s), 0, lerp(0.5, -1.5, s)];
      p.aL = [lerp(-1.2, -0.6, s), 0, lerp(-0.5, 1.5, s)];
      p.torso = [lerp(0.6, -0.35, s), 0, 0];
      p.head = [lerp(0.4, -0.4, s), 0, 0];
      p.y = lerp(-0.16, 0.08, s);
      p.lL = [-0.3, 0, 0.2];
      p.lR = [0.3, 0, -0.2];
    },
  };
