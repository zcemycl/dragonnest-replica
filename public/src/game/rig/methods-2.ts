import * as THREE from "three";
import { clamp, damp, lerp } from "../util";
import { Rig } from "./Rig";
import { V, JOINTS, base, AHEAD, stride } from "./helpers-1";
import { ACTIONS } from "./helpers-2";

export function update(
  self: Rig,
  dt: number,
  speed: number,
  y = 0,
  steps = AHEAD,
  moveDt = dt,
) {
  const p = base(),
    run = clamp(speed / 5),
    turning = run > 0.05 ? 0 : clamp(Math.abs(steps.turn) / 3);
  // Going backwards plays the stride in reverse, so the lifted foot is always the one travelling.
  self.phase +=
    dt *
    (speed > 0.3
      ? (5 + speed * 1.15) * (steps.z < -0.1 ? -1 : 1)
      : lerp(2.2, 11, turning));
  const c = Math.sin(self.phase),
    d = Math.cos(self.phase),
    b = Math.cos(self.phase * 2);
  if (run > 0.05) {
    stride(p, c, run, steps);
    p.y = Math.abs(b) * 0.05 * run;
    p.lift = [Math.max(0, d) * 0.07 * run, Math.max(0, -d) * 0.07 * run, 0];
  } else {
    p.torso[0] = c * 0.03;
    p.y = c * 0.008;
    p.aL[2] += c * 0.04;
    p.aR = [-0.62, -0.1, -0.3 - c * 0.03];
    p.w = [-0.75, 0, 0.12];
    p.o = [-0.3, 0, 0];
    p.lL = [-0.12, 0, 0.1];
    p.lR = [0.14, 0, -0.1];
    p.head[1] = steps.look * 0.7;
    p.torso[1] = steps.look * 0.25;
    if (turning > 0.1) {
      const a = Math.sign(steps.turn) * turning;
      p.lL = [-c * 0.35 * turning, a * 0.3 * c, 0.12];
      p.lR = [c * 0.35 * turning, -a * 0.3 * c, -0.12];
      p.lift = [
        Math.max(0, d) * 0.08 * turning,
        Math.max(0, -d) * 0.08 * turning,
        0,
      ];
    }
  }
  let rate = 16;
  if (self.action) {
    self.t = self.tempo
      ? self.tempo.after(self.key, self.t / self.dur, moveDt / self.dur) *
        self.dur
      : self.t + moveDt;
    const k = clamp(self.t / self.dur);
    ACTIONS[self.action](p, k);
    rate = 34;
    if (self.t >= self.dur && !self.hold) {
      if (self.action === "spin" || self.action === "roll") {
        self.cur.hips = [0, 0, 0];
      }
      self.action = null;
    }
  }
  const m = self.cur;
  m.y = damp(m.y, p.y, rate, dt);
  for (const key of JOINTS)
    for (let i = 0; i < 3; i++)
      m[key][i] = damp(m[key][i], p[key][i], rate, dt);
  if (self.action === "spin" || self.action === "roll") {
    m.hips = p.hips;
    m.y = p.y;
  }
  const set = (g: THREE.Group, v: V) => g.rotation.set(v[0], v[1], v[2]);
  set(self.hips, m.hips);
  set(self.torso, m.torso);
  set(self.head, m.head);
  set(self.aL, m.aL);
  set(self.aR, m.aR);
  set(self.lL, m.lL);
  set(self.lR, m.lR);
  set(self.weapon, [m.w[0], m.w[1], m.w[2]]);
  set(self.off, [m.o[0], m.o[1], m.o[2]]);
  // A roll tumbles toward where it is going while the body keeps its facing.
  if (self.action === "roll")
    self.hips.quaternion.setFromAxisAngle(
      self.axis.set(Math.cos(self.heading), 0, -Math.sin(self.heading)),
      clamp(self.t / self.dur) * Math.PI * 2,
    );
  self.lL.position.y = m.lift[0];
  self.lR.position.y = m.lift[1];
  self.hips.position.y = self.spec.dims.hip + m.y;
  self.skin?.update(dt, {
    action: self.action,
    clip: self.clip,
    k: clamp(self.t / self.dur),
    speed,
    x: steps.x,
    z: steps.z,
    heading: self.heading,
    guard: self.guard,
    sheathed: self.sheathed,
    stance: self.stance,
    tempo: self.tempo,
    arms: self.arms,
  });
  self.glow.uFlash.value = damp(self.glow.uFlash.value, 0, 14, dt);
  self.blob.position.y = 0.04 - y;
  (self.blob as THREE.Mesh).visible = y < 6;
}

export function dispose(self: Rig) {
  self.mat.dispose();
  self.faceMat?.dispose();
  self.skinMats.forEach((m) => m.dispose());
}
