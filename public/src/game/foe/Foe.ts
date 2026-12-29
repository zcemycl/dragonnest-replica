import * as THREE from "three";
import type { Throw, ZoneEffect, DebuffId } from "@/types";
import type { FoeKind } from "../models";
import type { RigSpec } from "../models";
import type { Game } from "../game";
import { Rig } from "../rig";
import { forward, rand } from "../util";
import { Reaction, MASS, State, STATS } from "./helpers";
import {
  alive,
  heavy,
  weight,
  attacking,
  center,
  go,
  stand,
  carriable,
  hold,
  suffer,
  pace,
  fly,
  hit,
} from "./methods-1";
import { drag } from "./methods-2";
import { update } from "./methods-3";
import { keepIn, pickWander, rested, begin, strike, sync } from "./methods-4";

export class Foe {
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  rig!: Rig;
  radius!: number;
  mass!: number;
  maxHp!: number;
  hp!: number;
  immortal = false;
  still = false;
  held = false;
  spell: ZoneEffect | null = null;
  spellT = 0;
  /** Each debuff on it: seconds it has been on, and when it next strikes. */
  debuffs: Partial<Record<DebuffId, { t: number; next: number }>> = {};
  spot = new THREE.Vector3();
  state: State = "enter";
  gone = false;
  yaw = 0;
  hpShown = 0;
  t = 0;
  rest = rand(0.4, 2);
  strafe = Math.random() < 0.5 ? -1 : 1;
  wander = {
    mode: "dart" as "pause" | "creep" | "side" | "dart",
    k: 1,
    a: 0,
    t: 0,
  };
  was = new THREE.Vector3();
  steps = { x: 0, z: 1, turn: 0, look: 0 };
  move: "slam" | "charge" | "rocks" = "slam";
  landed = true;
  rise = new THREE.Vector3();
  airT = 0;
  swung = false;
  adds = 0;

  constructor(
    readonly kind: FoeKind,
    spec: RigSpec,
    at: THREE.Vector3,
    readonly power: number,
    hpMul = 1,
    toward = new THREE.Vector3(),
  ) {
    this.rig = new Rig(spec);
    this.radius = STATS[kind].radius;
    this.mass = MASS[kind];
    this.maxHp = this.hp = STATS[kind].hp * power * hpMul;
    this.pos.copy(at);
    this.yaw = Math.atan2(toward.x - at.x, toward.z - at.z);
    const f = forward(this.yaw, rand(5, 8));
    this.vel.set(f.x, rand(6, 9), f.z); // leap in from the edge
    if (kind === "boss") {
      this.vel.set(f.x * 1.1, 13, f.z * 1.1);
      this.pos.y = 5;
    }
    this.rig.play("leap", 1.1);
    this.sync();
  }

  get alive() {
    return alive(this);
  }
  get heavy() {
    return heavy(this);
  }
  get weight() {
    return weight(this);
  }
  get attacking() {
    return attacking(this);
  }
  center(out = new THREE.Vector3()) {
    return center(this, out);
  }
  go(s: State) {
    return go(this, s);
  }
  stand(at = this.spot, yaw = this.yaw) {
    return stand(this, at, yaw);
  }
  carriable(power: number) {
    return carriable(this, power);
  }
  hold(on: boolean, secs = 0) {
    return hold(this, on, secs);
  }
  suffer(effect: ZoneEffect, middle: THREE.Vector3, dt: number) {
    return suffer(this, effect, middle, dt);
  }
  get pace() {
    return pace(this);
  }
  fly(v: THREE.Vector3) {
    return fly(this, v);
  }
  hit(
    dmg: number,
    dx: number,
    dz: number,
    { effect, launch, push, lift }: Throw,
    power: 1 | 2 | 3 = 1,
  ): Reaction {
    return hit(this, dmg, dx, dz, { effect, launch, push, lift }, power);
  }
  drag(to: THREE.Vector3, force: number, dt: number, lift = 0) {
    return drag(this, to, force, dt, lift);
  }
  update(real: number, g: Game) {
    return update(this, real, g);
  }
  keepIn() {
    return keepIn(this);
  }
  pickWander(dist: number) {
    return pickWander(this, dist);
  }
  rested(k = 1) {
    return rested(this, k);
  }
  begin(g: Game, dist: number) {
    return begin(this, g, dist);
  }
  strike(g: Game) {
    return strike(this, g);
  }
  sync() {
    return sync(this);
  }
}
