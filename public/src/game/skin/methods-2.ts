import * as THREE from "three";
import { DODGE_SHOT, SNIPER } from "@/constants";
import { clamp, damp } from "../util";
import { SkinDriver } from "./SkinDriver";
import { GUARD, SHEATHED, SkinState } from "./helpers";

export function weaponFrame(
  self: SkinDriver,
  hand: "right" | "left",
  pos: THREE.Vector3,
  q: THREE.Quaternion,
) {
  const right = hand === "right",
    n = self.object.getObjectByName(right ? "Mace" : "Shield");
  if (!n) return false;
  n.updateWorldMatrix(true, false);
  n.localToWorld(right ? pos.set(0, 0.67, 0) : pos.set(0, 0.1, 0.02));
  n.getWorldQuaternion(q);
  return true;
}

export function go(self: SkinDriver, name: string, fade: number) {
  const next = self.clips.get(name) ?? self.clips.get(self.idle)!;
  if (next === self.playing) return next;
  next.reset().setEffectiveWeight(1).play();
  if (self.playing && fade > 0) next.crossFadeFrom(self.playing, fade, false);
  else self.playing?.stop();
  self.playing = next;
  return next;
}

export function update(self: SkinDriver, dt: number, s: SkinState) {
  let yaw = 0;
  self.arms?.lift(); // off, so the mixer goes on from its own pose
  const aiming = !!self.arms && typeof s.arms === "number";
  const rate = (n: string) => {
    const a = self.clips.get(n);
    return s.tempo && a
      ? s.tempo.rate(n, (a.time / a.getClip().duration) % 1)
      : 1;
  };
  if (s.action) {
    const ref =
      (s.action === "skill" ? s.clip : self.clipFor(s.action)) ?? "Cast";
    const [made, from, to] = typeof ref === "string" ? [ref, 0, 1] : ref,
      // a cartwheel has two sides: going right, her right leads, so she faces the fight over it
      name =
        (s.action === "dodge" || s.action === "salto") &&
        (Math.sin(s.heading) < -0.01 || Math.cos(s.heading) < -0.99) && // straight back too: her left side stays toward the fight, ready to shoot
        self.clips.has(`${made}Right`)
          ? `${made}Right`
          : made,
      fade = name === SNIPER.clip ? SNIPER.plant : 0.07,
      a = self.go(name, s.action + name !== self.was ? fade : 0);
    self.was = s.action + name;
    a.timeScale = 0;
    self.frac = clamp(s.k);
    a.time = (from + self.frac * (to - from)) * a.getClip().duration * 0.999; // the game sets the pace of every move
    if (s.action === "spin") yaw = s.k * Math.PI * 2 * 3;
    if (s.action === "roll" || s.action === "dodge" || s.action === "salto")
      yaw = name.endsWith("Right") ? -Math.abs(s.heading) : s.heading; // step toward where the dodge goes; back over her right side
  } else if (s.speed > 0.3) {
    // Ahead: run, turning toward the way the feet go. Otherwise keep facing ahead and step in guard: back, left or right.
    const run =
      self.profile?.runAt !== undefined &&
      s.speed >= self.profile.runAt &&
      self.clips.has("Run");
    const gd = s.guard && self.clips.has(GUARD.ahead),
      sh = s.sheathed && self.clips.has(SHEATHED.run),
      ahead = sh ? SHEATHED.run : gd ? GUARD.ahead : run ? "Run" : self.ahead,
      back = sh ? ahead : gd ? GUARD.back : "WalkBack",
      left = sh ? ahead : gd ? GUARD.left : "WalkLeft",
      right = sh ? ahead : gd ? GUARD.right : "WalkRight";
    const ang = Math.atan2(s.x, s.z),
      drawn = aiming && self.clips.has("LegsWalk");
    let q =
      Math.abs(ang) < 0.9
        ? ahead
        : Math.abs(ang) > 2.25
          ? back
          : s.x > 0
            ? left
            : right;
    const reverse = drawn && q === back; // side-on behind the bow, she backs off with the same steps
    if (drawn && (q === ahead || reverse)) q = "LegsWalk";
    if (!self.clips.has(q)) q = ahead; // no step that way: turn and go
    const toward =
      q === ahead || (q === "LegsWalk" && !reverse)
        ? 0
        : q === back || reverse
          ? Math.PI
          : q === left
            ? Math.PI / 2
            : -Math.PI / 2;
    yaw = Math.atan2(Math.sin(ang - toward), Math.cos(ang - toward)); // diagonals lean the body part of the way
    self.go(q, 0.15).timeScale =
      clamp(s.speed / (self.stride[q] ?? 1), 0.6, drawn ? 3 : 2.2) *
      rate(q) *
      (reverse ? -1 : 1);
  } else if (s.stance && aiming && self.clips.has(SNIPER.shot)) {
    const a = self.go(SNIPER.shot, 0.06); // the legs keep to the arms' shot
    a.timeScale = 0;
    a.time = clamp(s.arms!) * a.getClip().duration * 0.999;
  } else {
    const idle =
      s.stance && self.clips.has(s.stance)
        ? s.stance
        : s.guard && self.clips.has(GUARD.idle)
          ? GUARD.idle
          : s.sheathed && self.clips.has(SHEATHED.idle)
            ? SHEATHED.idle
            : self.idle;
    self.go(idle, 0.25).timeScale = rate(idle);
  }
  if (!s.action) {
    self.was = "";
    self.frac = 0;
  }
  const wheel =
    (s.action === "dodge" && self.clips.has("DodgeRight")) ||
    s.action === "salto" ||
    (s.action === "skill" &&
      (s.clip === DODGE_SHOT.clip || !!s.clip?.startsWith("Handspring"))); // it turns with the fade into the clip
  // spins and rolls snap, everything else turns smoothly
  self.yaw =
    s.action === "spin" || s.action === "roll"
      ? yaw
      : self.yaw +
        Math.atan2(Math.sin(yaw - self.yaw), Math.cos(yaw - self.yaw)) *
          (1 - Math.exp(-(wheel ? 45 : 14) * dt));
  self.object.rotation.y = self.yaw;
  self.mixer.update(dt);
  self.arms?.lay(dt, s.arms ?? null, self.yaw, s.action ? 45 : 12);
  self.hang(s);
  // sit the soles of whatever is playing (blended through crossfades) on the ground
  let w = 0,
    y = 0;
  for (const [a, l] of self.lift) {
    const e = a.isRunning() || a === self.playing ? a.getEffectiveWeight() : 0;
    if (e > 0) {
      w += e;
      y += e * l;
    }
  }
  if (w > 0)
    self.object.position.y = self.baseY - (y / w) * self.object.scale.y;
  self.anger = damp(
    self.anger,
    s.action && s.action !== "cheer" ? 1 : 0,
    10,
    dt,
  );
  for (const f of self.faces)
    f.morphTargetInfluences![f.morphTargetDictionary!.Fcl_ALL_Angry] =
      self.anger;
}
