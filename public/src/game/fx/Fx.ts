import * as THREE from "three";
import type { Tint } from "../types";
import { Particles } from "../particles";
import { vfxGeometry, type GeoName } from "../vfx";
import { U } from "./helpers-1";
import { Live, SlashOpts } from "./helpers-2";
import {
  solid,
  add,
  meshFx,
  scatter,
  update,
  drop,
  clear,
  light,
  slash,
} from "./methods-1";
import { ring } from "./methods-1b";
import { burst, dome, pillar, bolt, fork, trail } from "./methods-2";
import { beam } from "./methods-2b";
import { vortex, orbit, tornado } from "./methods-3";
import { buildFx } from "./build";
import { installFxRest } from "./FxRest";
import "./FxApi";

export class Fx {
  readonly root = new THREE.Group();
  readonly dust = new Particles(1400, false);
  readonly fire = new Particles(160, false, 6);
  readonly glow = new Particles(5200, true);
  camera?: THREE.Camera;
  readonly earth = new THREE.Color(0x6a5a48);
  readonly live: Live[] = [];
  readonly lights: {
    l: THREE.PointLight;
    t: number;
    life: number;
    power: number;
  }[] = [];
  readonly beamGeo = vfxGeometry("column")
    .clone()
    .rotateX(Math.PI / 2);
  readonly beamRibbons = vfxGeometry("ribbons")
    .clone()
    .rotateX(Math.PI / 2);
  readonly c = new THREE.Color();
  readonly v = new THREE.Vector3();
  readonly d = new THREE.Object3D();

  constructor() {
    buildFx(this);
  }

  solid(color: THREE.ColorRepresentation) {
    return solid(this, color);
  }
  add(
    obj: THREE.Object3D,
    life: number,
    tick: Live["tick"],
    mats: Live["mats"] = [],
  ) {
    return add(this, obj, life, tick, mats);
  }
  meshFx(
    geo: THREE.BufferGeometry,
    mat: THREE.ShaderMaterial,
    life: number,
    tick: (k: number, m: THREE.Mesh, u: U, dt: number) => void,
    order = 4,
  ) {
    return meshFx(this, geo, mat, life, tick, order);
  }
  scatter(names: GeoName[], n: number, mat: THREE.Material, shadow = true) {
    return scatter(this, names, n, mat, shadow);
  }
  update(dt: number) {
    return update(this, dt);
  }
  drop(l: Live) {
    return drop(this, l);
  }
  clear(keep?: Live) {
    return clear(this, keep);
  }
  light(p: THREE.Vector3, color: number, power = 60, life = 0.35) {
    return light(this, p, color, power, life);
  }
  slash(p: THREE.Vector3, yaw: number, t: Tint, o: SlashOpts = {}) {
    return slash(this, p, yaw, t, o);
  }
  ring(p: THREE.Vector3, r: number, t: Tint, life = 0.5, y = 0.07) {
    return ring(this, p, r, t, life, y);
  }
  burst(p: THREE.Vector3, r: number, t: Tint, life = 0.28) {
    return burst(this, p, r, t, life);
  }
  dome(p: THREE.Vector3, r: number, t: Tint, life = 0.5) {
    return dome(this, p, r, t, life);
  }
  pillar(p: THREE.Vector3, r: number, h: number, t: Tint, life = 0.6) {
    return pillar(this, p, r, h, t, life);
  }
  bolt(p: THREE.Vector3, h: number, t: Tint, spread = 0.6, life = 0.22) {
    return bolt(this, p, h, t, spread, life);
  }
  fork(a: THREE.Vector3, b: THREE.Vector3, t: Tint, life = 0.22) {
    return fork(this, a, b, t, life);
  }
  trail(
    a: THREE.Vector3,
    yaw: number,
    len: number,
    w: number,
    t: Tint,
    life = 0.9,
  ) {
    return trail(this, a, yaw, len, w, t, life);
  }
  beam(
    aim: () => { p: THREE.Vector3; yaw: number },
    r: number,
    len: number,
    t: Tint,
    dur: number,
  ) {
    return beam(this, aim, r, len, t, dur);
  }
  vortex(p: THREE.Vector3, r: number, t: Tint, dur: number) {
    return vortex(this, p, r, t, dur);
  }
  orbit(n: number) {
    return orbit(this, n);
  }
  tornado(at: () => THREE.Vector3, r: number, h: number, t: Tint, dur: number) {
    return tornado(this, at, r, h, t, dur);
  }
}

installFxRest(Fx);
