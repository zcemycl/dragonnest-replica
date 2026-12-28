import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { SNIPER, fullUrl, modelUrl } from "@/constants";
import type { Tempo } from "@/types";

export interface SkinModel {
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
}

export const cache = new Map<string, Promise<SkinModel>>();

function parseSkin(data: ArrayBuffer) {
  return new Promise<Awaited<ReturnType<GLTFLoader["loadAsync"]>>>(
    (resolve, reject) => {
      new GLTFLoader().parse(data, "", resolve, reject);
    },
  );
}

export function loadSkin(path: string, data?: ArrayBuffer): Promise<SkinModel> {
  const url = modelUrl(path);
  if (!cache.has(url)) {
    const get = (from: string) =>
        data ? parseSkin(data) : new GLTFLoader().loadAsync(from),
      model = get(url)
        .catch(() => get(fullUrl(url))) // once more: a dropped connection, or no low copy
        .then((g) => ({ scene: g.scene, clips: g.animations }));
    model.catch(() => cache.delete(url)); // and afresh the next time it is asked for
    cache.set(url, model);
  }
  return cache.get(url)!;
}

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

export const CLIP: Record<string, string> = {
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

export const HEIGHT = 1.6;

export type ClipRef =
  string | readonly [clip: string, from: number, to: number];

export interface SkinProfile {
  clips: Partial<Record<string, ClipRef>>;
  stride: Record<string, number>;
  runAt?: number;
  height?: number;
}

export const IDLES = ["IdleFight", "Idle"];

export const GUARD = {
  idle: "GuardHold",
  ahead: "GuardForward",
  back: "GuardBack",
  left: "GuardLeft",
  right: "GuardRight",
};

export const SHEATHED = { idle: "IdleUnarmed", run: "RunUnarmed" };

export const LOOPS = new Set([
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

export const STRIDE: Record<string, number> = {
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
