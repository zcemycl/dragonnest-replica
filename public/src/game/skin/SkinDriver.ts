import * as THREE from "three";
import { ArmsLayer } from "../arms-layer";
import { SkinModel, ClipRef, SkinProfile, SkinState } from "./helpers";
import { buildSkin } from "./build";
import {
  measureSoles,
  measureMount,
  has,
  clipNames,
  current,
  at,
  clipLengths,
  tintBow,
  clipOf,
  nodeWorld,
  hang,
  shieldFace,
  weaponTip,
} from "./methods-1";
import { weaponFrame, go, update } from "./methods-2";

export class SkinDriver {
  object!: THREE.Object3D;
  mixer!: THREE.AnimationMixer;
  clips = new Map<string, THREE.AnimationAction>();
  idle = "Idle";
  ahead = "Run";
  faces: THREE.Mesh[] = [];
  playing?: THREE.AnimationAction;
  was = "";
  yaw = 0;
  anger = 0;
  lift = new Map<THREE.AnimationAction, number>();
  baseY = 0;
  static HOLSTER: Record<string, [number, number]> = {
    S03_GroundFist: [10 / 46, 40 / 46],
    S07_AegisBrace: [10 / 39, 34 / 39],
    LightningBlast: [10 / 50, 43 / 50],
    IdleSheathe: [13 / 30, 2], // on the hip from frame 13, and kept there while sheathed
    IdleDraw: [0, 18 / 30], // still on the hip until the hand takes it at frame 18
  };
  weapon?: THREE.Object3D;
  hips?: THREE.Object3D;
  grip = {
    p: new THREE.Vector3(),
    q: new THREE.Quaternion(),
    s: new THREE.Vector3(),
  };
  static REGRIP: Record<
    string,
    { q: THREE.Quaternion; t: THREE.Vector3; keys: [number, number][] }
  > = {
    S08_BoltDrive: {
      q: new THREE.Quaternion(0.05606, 0, 0.7736, 0.63119).normalize(),
      t: new THREE.Vector3(-0.0977, -0.0203, 0.0071),
      keys: [
        [4 / 27, 0],
        [7 / 27, 1],
        [19 / 27, 1],
        [22 / 27, 0],
      ],
    },
    S09_Beacon: {
      q: new THREE.Quaternion(-0.09591, 0, 0.58696, 0.80391).normalize(),
      t: new THREE.Vector3(-0.0944, 0.0293, -0.0154),
      keys: [
        [5 / 30, 0],
        [8 / 30, 1],
        [22 / 30, 1],
        [25 / 30, 0],
      ],
    },
  };
  regripped = false;
  qa = new THREE.Quaternion();
  va = new THREE.Vector3();
  holster: THREE.Matrix4 | null = null;
  mount?: THREE.Matrix4;
  m4 = new THREE.Matrix4();
  arms?: ArmsLayer;
  bowParts: [THREE.MeshToonMaterial, THREE.Color][] = [];
  stride!: Record<string, number>;
  clipFor!: (action: string) => ClipRef | undefined;
  frac = 0;

  constructor(
    model: SkinModel,
    body: THREE.Object3D,
    material: (src: THREE.Material) => THREE.Material,
    readonly profile?: SkinProfile,
  ) {
    buildSkin(this, model, body, material, profile);
  }

  measureSoles(floor: number) {
    return measureSoles(this, floor);
  }
  measureMount() {
    return measureMount(this);
  }
  has(name: string) {
    return has(this, name);
  }
  get clipNames() {
    return clipNames(this);
  }
  get current() {
    return current(this);
  }
  get at() {
    return at(this);
  }
  get clipLengths() {
    return clipLengths(this);
  }
  tintBow(color: number, k: number) {
    return tintBow(this, color, k);
  }
  clipOf(action: string) {
    return clipOf(this, action);
  }
  nodeWorld(name: string, out: THREE.Vector3) {
    return nodeWorld(this, name, out);
  }
  hang(s: SkinState) {
    return hang(this, s);
  }
  shieldFace(out: THREE.Vector3, n?: THREE.Vector3) {
    return shieldFace(this, out, n);
  }
  weaponTip(out: THREE.Vector3) {
    return weaponTip(this, out);
  }
  weaponFrame(hand: "right" | "left", pos: THREE.Vector3, q: THREE.Quaternion) {
    return weaponFrame(this, hand, pos, q);
  }
  go(name: string, fade: number) {
    return go(this, name, fade);
  }
  update(dt: number, s: SkinState) {
    return update(this, dt, s);
  }
}
