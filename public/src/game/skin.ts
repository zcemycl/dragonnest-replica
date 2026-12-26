import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { DODGE_SHOT, SNIPER, modelUrl } from "@/constants";
import { ArmsLayer } from "./arms-layer";
import type { Tempo } from "@/types";
import { clamp, damp } from "./util";

/** A skinned character exported from Blender (art/characters/<name>/export.py), with its keyframed clips. */
export interface SkinModel {
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
}

const cache = new Map<string, Promise<SkinModel>>();
export function loadSkin(path: string): Promise<SkinModel> {
  const url = modelUrl(path);
  if (!cache.has(url)) {
    const get = () => new GLTFLoader().loadAsync(url),
      model = get()
        .catch(get) // a dropped connection: once more
        .then((g) => ({ scene: g.scene, clips: g.animations }));
    model.catch(() => cache.delete(url)); // and afresh the next time it is asked for
    cache.set(url, model);
  }
  return cache.get(url)!;
}

/** A costume's model; clips it lacks come from the class's own model, which has the same skeleton. */
export async function loadCostume(path: string, own = path) {
  const m = await loadSkin(path);
  if (path === own) return m;
  const base = await loadSkin(own).catch(() => null),
    has = new Set(m.clips.map((c) => c.name)),
    more = base?.clips.filter((c) => !has.has(c.name)) ?? [];
  // the class's own model may have bones this one does not (coat tails)
  const fit = more.map((c) => {
    const f = c.clone();
    f.tracks = c.tracks.filter((t) =>
      m.scene.getObjectByName(t.name.split(".")[0]),
    );
    return f;
  });
  return { ...m, clips: [...m.clips, ...fit] };
}

/** Which clip plays each rig action (names as made by art/characters/anime_male/animate.py). */
const CLIP: Record<string, string> = {
  bashA: "Combo1",
  bashB: "Combo2",
  bashC: "Combo3",
  finish: "Combo4",
  blow: "ShieldBlow",
  swingA: "Attack1",
  swingB: "Attack2",
  shootA: "Attack1",
  shootB: "Attack2",
  throw: "Attack2",
  over: "Smash",
  smash: "Smash",
  spin: "Spin",
  dash: "Dash",
  charge: "Dash",
  leap: "Leap",
  roll: "Roll",
  raise: "Cast",
  windup: "Cast",
  cheer: "Cheer",
  channel: "Channel",
  burst: "Burst",
  roar: "Burst",
  hurt: "Hurt",
  dodge: "Dodge",
  salto: "Salto",
  air: "Air",
  down: "Down",
  rise: "Rise",
};
const HEIGHT = 1.6; // game units, crown to sole

/** A clip by name, or the part of it between two fractions (0-1), so one keyed move can serve a wind-up and its strike. */
export type ClipRef =
  string | readonly [clip: string, from: number, to: number];
/**
 * How a model other than the Cleric maps the rig's actions onto its own clips.
 * stride: ground speed (the model's own metres per second, as its export records) at which each cycle's planted foot keeps still.
 * runAt: game speed from which the run plays instead of the walk. height: crown to sole in game units.
 * Without side or back steps the body turns toward the way it goes and plays the walk or run.
 */
export interface SkinProfile {
  clips: Partial<Record<string, ClipRef>>;
  stride: Record<string, number>;
  runAt?: number;
  height?: number;
}

/** What the rig is doing this frame. k runs 0..1 through the action; x/z is the step direction (x to its left). */
/** Standing still: the hand-made IdleFight from Blender when the model has it, else the generated Idle. */
const IDLES = ["IdleFight", "Idle"];
/** Shield guard skill: the stance and guarded steps that stand in for the idle and the walks while it lasts (combo.py shield_guard). */
const GUARD = {
  idle: "GuardHold",
  ahead: "GuardForward",
  back: "GuardBack",
  left: "GuardLeft",
  right: "GuardRight",
};
/** Mace away (Tab, art: sheathe.py): the idle and the run with it on the left hip; the run turns the body the way it goes. */
const SHEATHED = { idle: "IdleUnarmed", run: "RunUnarmed" };
const LOOPS = new Set([
  ...IDLES,
  ...Object.values(SHEATHED),
  "WalkForward",
  "Run",
  "WalkBack",
  "WalkLeft",
  "WalkRight",
  "LegsWalk",
  SNIPER.clip,
  ...Object.values(GUARD),
]);
/** Ground speed (m/s) at which each cycle's planted foot keeps still; the cycle plays faster or slower to match. */
const STRIDE: Record<string, number> = {
  WalkForward: 1.5,
  Run: 2.6,
  WalkBack: 0.7,
  WalkLeft: 1.6,
  WalkRight: 1.6,
  GuardForward: 1.1,
  GuardBack: 1.1,
  GuardLeft: 1.1,
  GuardRight: 1.1,
  LegsWalk: 0.72,
  RunUnarmed: 3.5, // sheathe.py RUN_STRIDE: a longer, looser stride than Run
};

export interface SkinState {
  action: string | null;
  clip: string | null;
  k: number;
  speed: number;
  x: number;
  z: number;
  heading: number;
  guard?: boolean;
  /** The mace is on the hip: it stays there (outside the clips that move it), and the unarmed idle and run play. */
  sheathed?: boolean;
  /** A clip to stand in, in place of the idle. */
  stance?: string | null;
  /** The loops' timing; null: as made. */
  tempo?: Tempo | null;
  /** How far through the bow's shot the arms are (0-1); null: they play the same clip as the legs. */
  arms?: number | null;
}

/** Plays the model's own clips for whatever the rig is doing, crossfading so nothing pops. */
export class SkinDriver {
  readonly object: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips = new Map<string, THREE.AnimationAction>();
  private idle = "Idle";
  private ahead = "Run";
  private readonly faces: THREE.Mesh[] = [];
  private playing?: THREE.AnimationAction;
  private was = "";
  private yaw = 0;
  private anger = 0;
  /** How far each clip's soles sit above the T-pose's (model units): subtracted so the feet touch the ground. */
  private readonly lift = new Map<THREE.AnimationAction, number>();
  private baseY = 0;
  /** Clips in which the hand sets the weapon down on the hip and leaves it there between two points of the clip (0-1). */
  private static readonly HOLSTER: Record<string, [number, number]> = {
    S03_GroundFist: [10 / 46, 40 / 46],
    S07_AegisBrace: [10 / 39, 34 / 39],
    IdleSheathe: [13 / 30, 2], // on the hip from frame 13, and kept there while sheathed
    IdleDraw: [0, 18 / 30], // still on the hip until the hand takes it at frame 18
  };
  private weapon?: THREE.Object3D;
  private hips?: THREE.Object3D;
  private readonly grip = {
    p: new THREE.Vector3(),
    q: new THREE.Quaternion(),
    s: new THREE.Vector3(),
  };
  /**
   * Clips that grip the shaft on the diagonal, like a heavy sword pointed at the enemy: the weapon turns about its grip
   * by q and slides t (its own glTF space), weighted by keys [clip fraction, weight]. Art: combo.py regrip_setup prints q, t.
   */
  private static readonly REGRIP: Record<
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
  private regripped = false;
  private readonly qa = new THREE.Quaternion();
  private readonly va = new THREE.Vector3();
  private holster: THREE.Matrix4 | null = null;
  /** The weapon on the hip as IdleSheathe leaves it, for a hero who starts with it put away. */
  private mount?: THREE.Matrix4;
  private readonly m4 = new THREE.Matrix4();

  private readonly arms?: ArmsLayer;
  /** Her bow and arrow: each material (her own, not shared) with the colour it was made. */
  private readonly bowParts: [THREE.MeshToonMaterial, THREE.Color][] = [];
  private readonly stride: Record<string, number>;
  private readonly clipFor: (action: string) => ClipRef | undefined;

  constructor(
    model: SkinModel,
    body: THREE.Object3D,
    material: (src: THREE.Material) => THREE.Material,
    private readonly profile?: SkinProfile,
  ) {
    const o = (this.object = clone(model.scene));
    o.traverse((n) => {
      if (!(n instanceof THREE.Mesh)) return;
      n.castShadow = true;
      n.frustumCulled = false;
      n.material = Array.isArray(n.material)
        ? n.material.map(material)
        : material(n.material);
      if (n.morphTargetDictionary?.Fcl_ALL_Angry !== undefined)
        this.faces.push(n);
      // a part of several materials is a group named for it, with a mesh for each
      if ([n.name, n.parent?.name].some((s) => s === "Bow" || s === "Arrow"))
        for (const m of [n.material].flat() as THREE.MeshToonMaterial[])
          this.bowParts.push([m, m.color.clone()]);
    });
    const box = new THREE.Box3().setFromObject(o);
    o.scale.setScalar((profile?.height ?? HEIGHT) / (box.max.y - box.min.y));
    o.position.y = this.baseY = -box.min.y * o.scale.y;
    body.add(o);
    // A profile's strides are in model metres: turn them into game units at this size.
    const k = o.scale.y * body.scale.y;
    this.stride = profile
      ? Object.fromEntries(
          Object.entries(profile.stride).map(([n, v]) => [n, v * k]),
        )
      : STRIDE;
    this.clipFor = profile ? (a) => profile.clips[a] : (a) => CLIP[a];
    this.weapon = o.getObjectByName("Mace");
    this.hips = o.getObjectByName("J_Bip_C_Hips");
    if (this.weapon) {
      this.grip.p.copy(this.weapon.position);
      this.grip.q.copy(this.weapon.quaternion);
      this.grip.s.copy(this.weapon.scale);
    }
    this.mixer = new THREE.AnimationMixer(o);
    const shot = model.clips.find((c) => c.name === ArmsLayer.CLIP);
    if (shot) this.arms = new ArmsLayer(o, shot);
    for (const c of model.clips) {
      if (c === shot) continue;
      const a = this.mixer.clipAction(c);
      if (!LOOPS.has(c.name)) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      this.clips.set(c.name, a);
    }
    this.measureSoles(box.min.y);
    this.measureMount();
    this.idle = IDLES.find((n) => this.clips.has(n)) ?? "Idle";
    this.ahead = this.clips.has("WalkForward") ? "WalkForward" : "Run"; // your hand-made walk when the model has it
    this.go(this.idle, 0);
  }

  /** Poses each clip and finds its lowest foot vertex: over the whole cycle for loops, at the start for one-shot moves
   *  (they begin standing, and a jump must keep its height). Only the body's lowest vertices are skinned, so it is quick. */
  private measureSoles(floor: number) {
    const o = this.object,
      v = new THREE.Vector3(),
      feet: [THREE.SkinnedMesh, number[]][] = [];
    o.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(),
      m = new THREE.Matrix4();
    o.traverse((n) => {
      if (!(n instanceof THREE.SkinnedMesh) || !/^(Body|Boot_)/.test(n.name))
        return;
      const pos = n.geometry.attributes.position,
        idx: number[] = [];
      for (let i = 0; i < pos.count; i++)
        if (
          v
            .fromBufferAttribute(pos, i)
            .applyMatrix4(m.multiplyMatrices(inv, n.matrixWorld)).y <
          floor + 0.25 / o.scale.y
        )
          idx.push(i);
      if (idx.length) feet.push([n, idx]);
    });
    const low = () => {
      o.updateMatrixWorld(true);
      let mn = Infinity;
      for (const [n, idx] of feet) {
        m.multiplyMatrices(inv, n.matrixWorld);
        for (const i of idx)
          mn = Math.min(mn, n.getVertexPosition(i, v).applyMatrix4(m).y);
      }
      return mn;
    };
    for (const [name, a] of this.clips) {
      const T = a.getClip().duration,
        steps = LOOPS.has(name) ? 12 : 1;
      let mn = Infinity;
      a.reset().setEffectiveWeight(1).play();
      for (let k = 0; k < steps; k++) {
        a.time = (k / steps) * T;
        this.mixer.update(0);
        mn = Math.min(mn, low());
      }
      a.stop();
      this.lift.set(a, Number.isFinite(mn) ? mn - floor : 0);
    }
  }

  private measureMount() {
    const a = this.clips.get("IdleSheathe"),
      { weapon: w, hips: h } = this;
    if (!a || !w || !h) return;
    a.reset().setEffectiveWeight(1).play();
    a.time = SkinDriver.HOLSTER.IdleSheathe[0] * a.getClip().duration;
    this.mixer.update(0);
    this.object.updateMatrixWorld(true);
    this.mount = h.matrixWorld.clone().invert().multiply(w.matrixWorld);
    a.stop();
  }

  has(name: string) {
    return this.clips.has(name);
  }
  get clipNames() {
    return [...this.clips.keys()];
  }
  /** The clip playing now (the one faded in last), and how far through it is (0-1). */
  get current() {
    return this.playing?.getClip().name ?? "";
  }
  get at() {
    const a = this.playing;
    return a ? (a.time / a.getClip().duration) % 1 : 0;
  }
  get clipLengths() {
    return Object.fromEntries(
      [...this.clips].map(([n, a]) => [n, a.getClip().duration]),
    );
  }
  /** Where the move's clip is (0-1), after its timing: the holster and regrip windows go by it. */
  private frac = 0;
  /** Turns the bow and arrow to `color`, k of the way (0: as made), with a little light of its own. */
  tintBow(color: number, k: number) {
    for (const [m, made] of this.bowParts) {
      m.color.set(color).lerp(made, 1 - k);
      m.emissive.set(color).multiplyScalar(0.8 * k);
    }
  }
  clipOf(action: string) {
    const ref = this.clipFor(action) ?? "Cast";
    return typeof ref === "string" ? ref : ref[0];
  }
  /** World position of a named node of the model (a bone, say), or null. */
  nodeWorld(name: string, out: THREE.Vector3) {
    const n = this.object.getObjectByName(name);
    if (!n) return null;
    this.object.updateMatrixWorld(true);
    return n.getWorldPosition(out);
  }

  /** While a holster clip has the hand away, or the mace is sheathed, keep the weapon on the hip; give it back after. */
  private hang(s: SkinState) {
    const w = this.weapon,
      h = this.hips,
      win =
        s.action === "skill" && s.clip ? SkinDriver.HOLSTER[s.clip] : undefined,
      on = win
        ? this.frac >= win[0] && this.frac < win[1]
        : !s.action && !!s.sheathed;
    if (!w || !h || !w.parent) return;
    if (on) {
      this.object.updateMatrixWorld(true);
      if (!this.holster)
        this.holster =
          !win && this.mount
            ? this.mount
            : h.matrixWorld.clone().invert().multiply(w.matrixWorld); // the weapon, as seen from the hips
      this.m4
        .multiplyMatrices(h.matrixWorld, this.holster)
        .premultiply(this.m4.clone().copy(w.parent.matrixWorld).invert());
      this.m4.decompose(w.position, w.quaternion, w.scale);
    } else if (this.holster) {
      this.holster = null;
      w.position.copy(this.grip.p);
      w.quaternion.copy(this.grip.q);
      w.scale.copy(this.grip.s);
    }
    const rg =
      s.action === "skill" && s.clip ? SkinDriver.REGRIP[s.clip] : undefined;
    if (rg) {
      const ks = rg.keys;
      let e = 0;
      for (let i = 0; i < ks.length - 1; i++)
        if (this.frac >= ks[i][0] && this.frac <= ks[i + 1][0])
          e =
            ks[i][1] +
            (ks[i + 1][1] - ks[i][1]) *
              ((this.frac - ks[i][0]) / (ks[i + 1][0] - ks[i][0]));
      this.qa.identity().slerp(rg.q, e);
      w.quaternion.copy(this.grip.q).multiply(this.qa);
      this.va
        .copy(rg.t)
        .multiplyScalar(e)
        .multiply(this.grip.s)
        .applyQuaternion(this.grip.q);
      w.position.copy(this.grip.p).add(this.va);
      this.regripped = true;
    } else if (this.regripped) {
      this.regripped = false;
      w.position.copy(this.grip.p);
      w.quaternion.copy(this.grip.q);
    }
  }
  /** Where the head of the held weapon is in the world, or null when the model holds none (the Mace head sits 0.67 along its mesh). */
  /** The middle of the shield's face in the world, and (into n) which way the face points; null without a shield. */
  shieldFace(out: THREE.Vector3, n?: THREE.Vector3) {
    const s = this.object.getObjectByName("Shield");
    if (!s) return null;
    s.localToWorld(out.set(0, 0.1, 0.02));
    if (n) {
      s.updateWorldMatrix(true, false);
      n.setFromMatrixColumn(s.matrixWorld, 1).normalize();
    }
    return out;
  }
  weaponTip(out: THREE.Vector3) {
    const m = this.object.getObjectByName("Mace");
    return m ? m.localToWorld(out.set(0, 0.67, 0)) : null;
  }
  /** A hand's weapon in the world: the mace head or the middle of the shield's face, and its turn; false without one. */
  weaponFrame(hand: "right" | "left", pos: THREE.Vector3, q: THREE.Quaternion) {
    const right = hand === "right",
      n = this.object.getObjectByName(right ? "Mace" : "Shield");
    if (!n) return false;
    n.updateWorldMatrix(true, false);
    n.localToWorld(right ? pos.set(0, 0.67, 0) : pos.set(0, 0.1, 0.02));
    n.getWorldQuaternion(q);
    return true;
  }

  private go(name: string, fade: number) {
    const next = this.clips.get(name) ?? this.clips.get(this.idle)!;
    if (next === this.playing) return next;
    next.reset().setEffectiveWeight(1).play();
    if (this.playing && fade > 0) next.crossFadeFrom(this.playing, fade, false);
    else this.playing?.stop();
    this.playing = next;
    return next;
  }

  update(dt: number, s: SkinState) {
    let yaw = 0;
    this.arms?.lift(); // off, so the mixer goes on from its own pose
    const aiming = !!this.arms && typeof s.arms === "number";
    const rate = (n: string) => {
      const a = this.clips.get(n);
      return s.tempo && a
        ? s.tempo.rate(n, (a.time / a.getClip().duration) % 1)
        : 1;
    };
    if (s.action) {
      const ref =
        (s.action === "skill" ? s.clip : this.clipFor(s.action)) ?? "Cast";
      const [made, from, to] = typeof ref === "string" ? [ref, 0, 1] : ref,
        // a cartwheel has two sides: going right, her right leads, so she faces the fight over it
        name =
          (s.action === "dodge" || s.action === "salto") &&
          (Math.sin(s.heading) < -0.01 || Math.cos(s.heading) < -0.99) && // straight back too: her left side stays toward the fight, ready to shoot
          this.clips.has(`${made}Right`)
            ? `${made}Right`
            : made,
        fade = name === SNIPER.clip ? SNIPER.plant : 0.07,
        a = this.go(name, s.action + name !== this.was ? fade : 0);
      this.was = s.action + name;
      a.timeScale = 0;
      this.frac = clamp(s.k);
      a.time = (from + this.frac * (to - from)) * a.getClip().duration * 0.999; // the game sets the pace of every move
      if (s.action === "spin") yaw = s.k * Math.PI * 2 * 3;
      if (s.action === "roll" || s.action === "dodge" || s.action === "salto")
        yaw = name.endsWith("Right") ? -Math.abs(s.heading) : s.heading; // step toward where the dodge goes; back over her right side
    } else if (s.speed > 0.3) {
      // Ahead: run, turning toward the way the feet go. Otherwise keep facing ahead and step in guard: back, left or right.
      const run =
        this.profile?.runAt !== undefined &&
        s.speed >= this.profile.runAt &&
        this.clips.has("Run");
      const gd = s.guard && this.clips.has(GUARD.ahead),
        sh = s.sheathed && this.clips.has(SHEATHED.run),
        ahead = sh ? SHEATHED.run : gd ? GUARD.ahead : run ? "Run" : this.ahead,
        back = sh ? ahead : gd ? GUARD.back : "WalkBack",
        left = sh ? ahead : gd ? GUARD.left : "WalkLeft",
        right = sh ? ahead : gd ? GUARD.right : "WalkRight";
      const ang = Math.atan2(s.x, s.z),
        drawn = aiming && this.clips.has("LegsWalk");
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
      if (!this.clips.has(q)) q = ahead; // no step that way: turn and go
      const toward =
        q === ahead || (q === "LegsWalk" && !reverse)
          ? 0
          : q === back || reverse
            ? Math.PI
            : q === left
              ? Math.PI / 2
              : -Math.PI / 2;
      yaw = Math.atan2(Math.sin(ang - toward), Math.cos(ang - toward)); // diagonals lean the body part of the way
      this.go(q, 0.15).timeScale =
        clamp(s.speed / (this.stride[q] ?? 1), 0.6, drawn ? 3 : 2.2) *
        rate(q) *
        (reverse ? -1 : 1);
    } else if (s.stance && aiming && this.clips.has(SNIPER.shot)) {
      const a = this.go(SNIPER.shot, 0.06); // the legs keep to the arms' shot
      a.timeScale = 0;
      a.time = clamp(s.arms!) * a.getClip().duration * 0.999;
    } else {
      const idle =
        s.stance && this.clips.has(s.stance)
          ? s.stance
          : s.guard && this.clips.has(GUARD.idle)
            ? GUARD.idle
            : s.sheathed && this.clips.has(SHEATHED.idle)
              ? SHEATHED.idle
              : this.idle;
      this.go(idle, 0.25).timeScale = rate(idle);
    }
    if (!s.action) {
      this.was = "";
      this.frac = 0;
    }
    const wheel =
      (s.action === "dodge" && this.clips.has("DodgeRight")) ||
      s.action === "salto" ||
      (s.action === "skill" && s.clip === DODGE_SHOT.clip); // it turns with the fade into the clip
    // spins and rolls snap, everything else turns smoothly
    this.yaw =
      s.action === "spin" || s.action === "roll"
        ? yaw
        : this.yaw +
          Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) *
            (1 - Math.exp(-(wheel ? 45 : 14) * dt));
    this.object.rotation.y = this.yaw;
    this.mixer.update(dt);
    this.arms?.lay(dt, s.arms ?? null, this.yaw, s.action ? 45 : 12);
    this.hang(s);
    // sit the soles of whatever is playing (blended through crossfades) on the ground
    let w = 0,
      y = 0;
    for (const [a, l] of this.lift) {
      const e =
        a.isRunning() || a === this.playing ? a.getEffectiveWeight() : 0;
      if (e > 0) {
        w += e;
        y += e * l;
      }
    }
    if (w > 0)
      this.object.position.y = this.baseY - (y / w) * this.object.scale.y;
    this.anger = damp(
      this.anger,
      s.action && s.action !== "cheer" ? 1 : 0,
      10,
      dt,
    );
    for (const f of this.faces)
      f.morphTargetInfluences![f.morphTargetDictionary!.Fcl_ALL_Angry] =
        this.anger;
  }
}
