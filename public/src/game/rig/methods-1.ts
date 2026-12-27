import * as THREE from "three";
import { clamp } from "../util";
import { Rig } from "./Rig";
import { Action } from "./helpers-1";

export function play(
  self: Rig,
  a: Action,
  dur: number,
  hold = false,
  heading = 0,
) {
  if (self.action === "skill" && self.t < self.dur) return; // a skill's own clip runs to the end
  self.action = a;
  if (a !== "skill") self.key = self.clipOf(a);
  self.dur = dur;
  self.t = 0;
  self.hold = hold;
  self.heading = heading;
}

export function skill(self: Rig, clip: string, dur: number, key = clip) {
  self.action = null;
  self.key = key;
  self.play("skill", dur);
  self.clip = clip;
}

export function scrub(self: Rig, k: number) {
  if (self.action !== "skill") return;
  self.t = clamp(k) * self.dur;
  if (k >= 1) self.action = null;
}

export function stop(self: Rig) {
  self.action = null;
}

export function playing(self: Rig) {
  return self.action;
}

export function clipName(self: Rig) {
  return self.action === "skill" ? self.clip : null;
}

export function moveKey(self: Rig) {
  return self.action && self.key ? self.key : null;
}

export function tintBow(self: Rig, color: number, k: number) {
  self.skin?.tintBow(color, k);
}

export function clipOf(self: Rig, a: Action) {
  return self.skin?.clipOf(a) ?? "";
}

export function secondsTo(self: Rig, frac: number) {
  if (!self.action) return null;
  const at = self.t / self.dur;
  return ((frac - at) * self.dur) / (self.tempo?.rate(self.key, at) ?? 1);
}

export function clipNames(self: Rig) {
  return self.skin?.clipNames ?? [];
}

export function clipLengths(self: Rig) {
  return self.skin?.clipLengths ?? {};
}

export function currentClip(self: Rig) {
  if (self.action === "skill") return self.clip ?? "";
  return (self.action && self.clipOf(self.action)) || self.skin?.current || "";
}

export function currentAt(self: Rig) {
  return self.action ? clamp(self.t / self.dur) : (self.skin?.at ?? 0);
}

export function hasClip(self: Rig, name: string) {
  return self.skin?.has(name) ?? false;
}

export function weaponTip(self: Rig, out: THREE.Vector3) {
  return self.skin?.weaponTip(out) ?? null;
}

export function nodeWorld(self: Rig, name: string, out: THREE.Vector3) {
  return self.skin?.nodeWorld(name, out) ?? null;
}

export function weaponFrame(
  self: Rig,
  hand: "right" | "left",
  pos: THREE.Vector3,
  q: THREE.Quaternion,
) {
  return self.skin?.weaponFrame(hand, pos, q) ?? false;
}

export function shieldFace(self: Rig, out: THREE.Vector3, n?: THREE.Vector3) {
  return self.skin?.shieldFace(out, n) ?? null;
}
