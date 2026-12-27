import * as THREE from "three";
import type { Tint } from "../types";
import { ribbon, decal, warn, warnLane } from "./methods-4";
import { spikes, debris, ghost } from "./methods-5";
import { sparks, puff, motes, torch, sanctum } from "./methods-6";
import { shieldSign, redCrosses, rise } from "./methods-7";
import { cross, flash, hit, blast } from "./methods-8";
import { boom, gather, dashDust } from "./methods-9";
import type { Fx } from "./Fx";
import "./FxApi";

export function installFxRest(C: { prototype: Fx }) {
  C.prototype.ribbon = function (
    at: () => THREE.Vector3 | null,
    t: Tint,
    dur: number,
    phase = 0,
    keep = 0.4,
  ) {
    return ribbon(this, at, t, dur, phase, keep);
  };
  C.prototype.decal = function (
    kind: "crack" | "rune",
    p: THREE.Vector3,
    r: number,
    color: number,
    life: number,
    spin = 0,
  ) {
    return decal(this, kind, p, r, color, life, spin);
  };
  C.prototype.warn = function (p: THREE.Vector3, r: number, dur: number) {
    return warn(this, p, r, dur);
  };
  C.prototype.warnLane = function (
    p: THREE.Vector3,
    yaw: number,
    w: number,
    len: number,
    dur: number,
  ) {
    return warnLane(this, p, yaw, w, len, dur);
  };
  C.prototype.spikes = function (
    p: THREE.Vector3,
    r: number,
    n: number,
    t: Tint,
    rocky = false,
    size = 1,
  ) {
    return spikes(this, p, r, n, t, rocky, size);
  };
  C.prototype.debris = function (
    p: THREE.Vector3,
    n: number,
    power: number,
    color?: number,
  ) {
    return debris(this, p, n, power, color);
  };
  C.prototype.ghost = function (source: THREE.Object3D, t: Tint, life = 0.45) {
    return ghost(this, source, t, life);
  };
  C.prototype.sparks = function (
    p: THREE.Vector3,
    t: Tint,
    n: number,
    speed: number,
    up = 0.5,
  ) {
    return sparks(this, p, t, n, speed, up);
  };
  C.prototype.puff = function (
    p: THREE.Vector3,
    n: number,
    size: number,
    color = 0xc8b898,
    speed = 3,
    alpha = 0.5,
  ) {
    return puff(this, p, n, size, color, speed, alpha);
  };
  C.prototype.motes = function (
    p: THREE.Vector3,
    t: Tint,
    n: number,
    r: number,
    rise = 2,
  ) {
    return motes(this, p, t, n, r, rise);
  };
  C.prototype.torch = function (p: THREE.Vector3, t: Tint, size = 0.35) {
    return torch(this, p, t, size);
  };
  C.prototype.sanctum = function (
    p: THREE.Vector3,
    r: number,
    t: Tint,
    dur: number,
  ) {
    return sanctum(this, p, r, t, dur);
  };
  C.prototype.shieldSign = function (p: () => THREE.Vector3) {
    return shieldSign(this, p);
  };
  C.prototype.redCrosses = function (p: () => THREE.Vector3, n = 6, dur = 1.1) {
    return redCrosses(this, p, n, dur);
  };
  C.prototype.rise = function (
    p: THREE.Vector3,
    t: Tint,
    len = 1.1,
    w = 0.03,
    speed = 7,
  ) {
    return rise(this, p, t, len, w, speed);
  };
  C.prototype.cross = function (
    p: THREE.Vector3,
    yaw: number,
    t: Tint,
    life = 2.2,
    tilt = (20 * Math.PI) / 180,
  ) {
    return cross(this, p, yaw, t, life, tilt);
  };
  C.prototype.flash = function (p: THREE.Vector3, t: Tint, size: number) {
    return flash(this, p, t, size);
  };
  C.prototype.hit = function (p: THREE.Vector3, t: Tint, size = 1) {
    return hit(this, p, t, size);
  };
  C.prototype.blast = function (
    p: THREE.Vector3,
    r: number,
    t: Tint,
    life = 0.85,
  ) {
    return blast(this, p, r, t, life);
  };
  C.prototype.boom = function (p: THREE.Vector3, r: number, t: Tint) {
    return boom(this, p, r, t);
  };
  C.prototype.gather = function (
    p: THREE.Vector3,
    t: Tint,
    n: number,
    r: number,
  ) {
    return gather(this, p, t, n, r);
  };
  C.prototype.dashDust = function (p: THREE.Vector3, yaw: number, t: Tint) {
    return dashDust(this, p, yaw, t);
  };
}
