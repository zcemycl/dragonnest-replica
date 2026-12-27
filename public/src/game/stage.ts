import * as THREE from "three";
import { LOBBY, LOBBY_START } from "@/constants";
import { sfx } from "./audio";
import { Lobby } from "./lobby";
import { heroSpec } from "./models";
import { Rig } from "./rig";
import { loadCostume } from "./skin";
import type { ClassDef } from "./types";
import { damp } from "./util";

/** Camera: in the lobby, and closer in while he draws. x, y: its place; at: the height it looks at. */
const VIEW = {
  lobby: { d: 6.9, x: 0, y: 0.95, at: 1.24 },
  narrow: { d: 7.2, x: -0.5, y: 1, at: 0.2 },
  start: { d: 4.1, x: 0, y: 1, at: 0.98 },
};

/** The lobby: the hero idles under the tree with his weapon put away, and draws it when a run starts. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 400);
  private readonly lobby = new Lobby(this.scene);
  private readonly view = { ...VIEW.lobby };
  private rig?: Rig;
  private def?: ClassDef;
  private model?: string;
  private loading = false;
  private time = 0;
  /** Resolves once the weapon is out. */
  private onArmed: (() => void) | null = null;
  private starting = false;
  private readonly readyWaiters: (() => void)[] = [];

  /** Show a class; model picks its costume (the class's own model when left out). */
  setHero(def: ClassDef, model = def.model) {
    if (this.def === def && this.model === model) return;
    const sameClass = this.def === def,
      current = () => this.def === def && this.model === model; // no other class or costume picked while it loaded
    this.def = def;
    this.model = model;
    const show = (spec: ReturnType<typeof heroSpec>) => {
      if (this.rig) {
        this.scene.remove(this.rig.root);
        this.rig.dispose();
      }
      this.rig = new Rig(spec);
      this.rig.glow.uRim.value.set(LOBBY.rim).multiplyScalar(0.3);
      this.rig.sheathed = this.rig.hasClip("IdleUnarmed");
      this.rig.root.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) o.receiveShadow = true; // the tree's shade falls on him too
      });
      this.scene.add(this.rig.root);
      if (this.starting) this.draw();
      this.markReady();
    };
    if (!model) return show(heroSpec(def));
    if (!sameClass && this.rig) this.rig.root.visible = false; // a costume change keeps the old outfit up until the new one loads
    this.loading = true;
    void loadCostume(model, def.model)
      .then((m) => ({ ...heroSpec(def), model: m }))
      .catch(() => heroSpec(def))
      .then((spec) => {
        if (!current()) return;
        this.loading = false;
        show(spec);
      });
  }

  /** Resolves once the lobby hero is in the scene. */
  whenReady() {
    if (this.rig && !this.loading) return Promise.resolve();
    return new Promise<void>((done) => this.readyWaiters.push(done));
  }
  private markReady() {
    this.readyWaiters.splice(0).forEach((done) => done());
  }

  /** He draws his weapon and stands ready; resolves when it is in his hand. */
  start() {
    this.starting = true;
    return new Promise<void>((done) => {
      this.onArmed = done;
      if (!this.loading) this.draw();
    });
  }
  private draw() {
    const rig = this.rig;
    if (!rig?.sheathed || !rig.hasClip("IdleDraw")) return this.armed();
    rig.sheathed = false;
    rig.skill("IdleDraw", this.def?.draw ?? LOBBY_START.draw);
    this.lobby.blow();
    sfx.gust();
  }
  private armed() {
    this.onArmed?.();
    this.onArmed = null;
  }
  /** Back in the lobby: the weapon is on his hip again. */
  rest() {
    this.starting = false;
    this.armed();
    Object.assign(this.view, VIEW.lobby);
    if (!this.rig) return;
    this.rig.stop();
    this.rig.sheathed = this.rig.hasClip("IdleUnarmed");
  }

  update(dt: number, aspect: number) {
    this.time += dt;
    const rig = this.rig;
    if (rig) {
      rig.root.rotation.y = 0.12;
      rig.update(dt, 0);
      if (this.onArmed && !this.loading && !rig.playing) this.armed();
    }
    const to = this.starting
        ? VIEW.start
        : aspect < 1
          ? VIEW.narrow
          : VIEW.lobby,
      v = this.view;
    v.d = damp(v.d, to.d, 2, dt);
    v.x = damp(v.x, to.x, 2, dt);
    v.y = damp(v.y, to.y, 2, dt);
    v.at = damp(v.at, to.at, 2, dt);
    this.camera.position.set(
      v.x + Math.sin(this.time * 0.22) * 0.12,
      v.y + Math.sin(this.time * 0.31) * 0.03,
      v.d,
    );
    this.camera.aspect = aspect;
    this.camera.lookAt(v.x, v.at, 0);
    this.camera.updateProjectionMatrix();
    this.lobby.update(dt, this.camera.position);
  }
}
