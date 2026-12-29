import * as THREE from "three";
import type { Tempo } from "@/types";
import type { RigSpec } from "../models";
import { SkinDriver } from "../skin";
import { base, AHEAD, Action } from "./helpers-1";
import { RigGlow } from "./helpers-3";
import {
  play,
  skill,
  scrub,
  stop,
  playing,
  clipName,
  moveKey,
  tintBow,
  clipOf,
  secondsTo,
  clipNames,
  clipLengths,
  currentClip,
  currentAt,
  hasClip,
  weaponTip,
  nodeWorld,
  weaponFrame,
  shieldFace,
} from "./methods-1";
import { update, dispose } from "./methods-2";
import { buildRig } from "./build";

export class Rig {
  root = new THREE.Group();
  body = new THREE.Group();
  glow: RigGlow = {
    uRim: { value: new THREE.Color(0.12, 0.12, 0.14) },
    uFlash: { value: 0 },
    uShock: { value: 0 },
  };
  weapon = new THREE.Group();
  hips = new THREE.Group();
  torso = new THREE.Group();
  head = new THREE.Group();
  aL = new THREE.Group();
  aR = new THREE.Group();
  lL = new THREE.Group();
  lR = new THREE.Group();
  off = new THREE.Group();
  blob!: THREE.Mesh;
  mat!: THREE.Material;
  faceMat?: THREE.Material;
  skin?: SkinDriver;
  skinMats: THREE.Material[] = [];
  cur = base();
  action: Action | null = null;
  t = 0;
  dur = 1;
  hold = false;
  phase = Math.random() * 9;
  heading = 0;
  clip: string | null = null;
  guard = false;
  stance: string | null = null;
  sheathed = false;
  tempo: Tempo | null = null;
  arms: number | null = null;
  key = "";

  constructor(readonly spec: RigSpec) {
    buildRig(this, spec);
  }

  /** Pitches the drawn body about a height on it (degrees, nose down is positive) and lowers it, over what the clip does. */
  lean(deg = 0, at = 0, drop = 0) {
    const a = THREE.MathUtils.degToRad(deg),
      s = this.body.scale.y,
      h = at * s;
    this.body.rotation.x = a;
    this.body.position.set(
      0,
      h * (1 - Math.cos(a)) - drop * s,
      -h * Math.sin(a),
    );
  }

  play(a: Action, dur: number, hold = false, heading = 0) {
    this.lean();
    return play(this, a, dur, hold, heading);
  }
  skill(clip: string, dur: number, key = clip) {
    this.lean();
    return skill(this, clip, dur, key);
  }
  scrub(k: number) {
    return scrub(this, k);
  }
  stop() {
    this.lean();
    return stop(this);
  }
  get playing() {
    return playing(this);
  }
  get clipName() {
    return clipName(this);
  }
  get moveKey() {
    return moveKey(this);
  }
  tintBow(color: number, k: number) {
    return tintBow(this, color, k);
  }
  clipOf(a: Action) {
    return clipOf(this, a);
  }
  secondsTo(frac: number) {
    return secondsTo(this, frac);
  }
  get clipNames() {
    return clipNames(this);
  }
  get clipLengths() {
    return clipLengths(this);
  }
  get currentClip() {
    return currentClip(this);
  }
  get currentAt() {
    return currentAt(this);
  }
  hasClip(name: string) {
    return hasClip(this, name);
  }
  weaponTip(out: THREE.Vector3) {
    return weaponTip(this, out);
  }
  nodeWorld(name: string, out: THREE.Vector3) {
    return nodeWorld(this, name, out);
  }
  weaponFrame(hand: "right" | "left", pos: THREE.Vector3, q: THREE.Quaternion) {
    return weaponFrame(this, hand, pos, q);
  }
  shieldFace(out: THREE.Vector3, n?: THREE.Vector3) {
    return shieldFace(this, out, n);
  }
  update(dt: number, speed: number, y = 0, steps = AHEAD, moveDt = dt) {
    return update(this, dt, speed, y, steps, moveDt);
  }
  dispose() {
    return dispose(this);
  }
}
