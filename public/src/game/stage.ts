import * as THREE from "three";
import { LOBBY, LOBBY_START } from "@/constants";
import { sfx } from "./audio";
import { CLASSES, classById } from "./classes";
import { Lobby } from "./lobby";
import { heroSpec } from "./models";
import { Rig } from "./rig";
import { loadCostume } from "./skin";
import {
  VIEW,
  draw,
  frontOf,
  park,
  pickHero,
  retreat,
  standOf,
  stepLobby,
  type Cast,
} from "./stage-cast";
import type { ClassDef, ClassId } from "./types";

/** The lobby: every class stands under the tree; a pick draws, walks up, and the last pick walks back. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 400);
  private readonly lobby = new Lobby(this.scene);
  private readonly view = { ...VIEW.lobby };
  private readonly cast = new Map<ClassId, Cast>();
  private rig?: Rig;
  private def?: ClassDef;
  private chosen: ClassId | null = null;
  private time = 0;
  private onArmed: (() => void) | null = null;
  private starting = false;
  private readonly readyWaiters: (() => void)[] = [];

  setHero(def: ClassDef, model = def.model) {
    this.def = def;
    this.rig = this.cast.get(def.id)?.rig;
    for (const c of CLASSES) this.ensure(c, c.id === def.id ? model : c.model);
    this.place();
    if (this.ready()) this.markReady();
  }

  /** Draw, then walk toward the camera. The previous pick walks back and sheathes. */
  choose(id: ClassId) {
    if (this.starting) return;
    const slot = this.cast.get(id);
    if (!slot?.rig) {
      this.chosen = id;
      this.def = classById(id);
      return;
    }
    if (this.chosen === id && slot.act !== "back" && slot.act !== "sheathe")
      return;
    if (this.chosen && this.chosen !== id) {
      const prev = this.cast.get(this.chosen);
      if (prev) retreat(prev);
    }
    this.chosen = id;
    this.def = slot.def;
    this.rig = slot.rig;
    draw(slot);
    this.place();
  }

  private ensure(def: ClassDef, model = def.model) {
    const slot = this.cast.get(def.id) ?? { def, act: "wait" as const };
    this.cast.set(def.id, slot);
    if (slot.rig && slot.model === model) return;
    if (slot.loading === model) return;
    const show = (spec: ReturnType<typeof heroSpec>) => {
      if (slot.rig) {
        this.scene.remove(slot.rig.root);
        slot.rig.dispose();
      }
      const rig = new Rig(spec);
      rig.sheathed = rig.hasClip("IdleUnarmed");
      rig.root.userData.classId = def.id;
      rig.root.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) o.receiveShadow = true;
      });
      park(rig, standOf(def.id));
      rig.update(0, 0);
      this.scene.add(rig.root);
      slot.rig = rig;
      slot.model = model;
      slot.loading = undefined;
      if (this.chosen === def.id) {
        this.rig = rig;
        draw(slot);
      }
      if (this.def?.id === def.id) this.rig = rig;
      this.place();
      if (this.starting && this.def?.id === def.id) this.drawWeapon();
      if (this.ready()) this.markReady();
    };
    if (!model) return show(heroSpec(def));
    slot.loading = model;
    void loadCostume(model, def.model)
      .then((m) => ({ ...heroSpec(def), model: m }))
      .catch(() => heroSpec(def))
      .then((spec) => {
        if (slot.loading !== model) return;
        show(spec);
      });
  }

  private ready() {
    return CLASSES.every((c) => this.cast.get(c.id)?.rig);
  }

  whenReady() {
    return this.ready()
      ? Promise.resolve()
      : new Promise<void>((done) => this.readyWaiters.push(done));
  }
  private markReady() {
    this.readyWaiters.splice(0).forEach((done) => done());
  }

  /** Which class stands under this canvas point, if any. */
  pick(clientX: number, clientY: number, canvas: HTMLCanvasElement) {
    const roots = [...this.cast.values()]
      .map((s) => s.rig?.root)
      .filter((r): r is THREE.Group => !!r?.visible);
    return pickHero(this.camera, roots, clientX, clientY, canvas);
  }

  /** He draws his weapon and stands ready; resolves when it is in his hand. */
  start() {
    this.starting = true;
    if (this.chosen) this.rig = this.cast.get(this.chosen)?.rig ?? this.rig;
    this.place();
    return new Promise<void>((done) => {
      this.onArmed = done;
      if (this.rig) this.drawWeapon();
    });
  }
  private drawWeapon() {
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
  /** Back in the lobby: weapons on the hip again, and every class in view. */
  rest() {
    this.starting = false;
    this.armed();
    this.chosen = null;
    Object.assign(this.view, VIEW.lobby);
    for (const slot of this.cast.values()) {
      if (!slot.rig) continue;
      slot.act = "wait";
      slot.rig.stop();
      slot.rig.sheathed = slot.rig.hasClip("IdleUnarmed");
    }
    this.place();
  }

  private place() {
    for (const [id, slot] of this.cast) {
      const rig = slot.rig;
      if (!rig) continue;
      const on = id === (this.chosen ?? this.def?.id);
      rig.root.visible = !this.starting || on;
      if (this.starting && on) rig.root.position.set(0, 0, 0);
      else if (slot.act === "wait") park(rig, standOf(id));
      else if (slot.act === "ready") park(rig, frontOf(id));
      rig.glow.uRim.value
        .set(LOBBY.rim)
        .multiplyScalar(id === this.chosen ? 0.3 : 0.12);
    }
  }

  update(dt: number, aspect: number) {
    this.time = stepLobby(
      {
        starting: this.starting,
        rig: this.rig,
        chosen: this.chosen,
        cast: this.cast,
        camera: this.camera,
        view: this.view,
        lobby: this.lobby,
        onArmed: this.onArmed,
      },
      dt,
      aspect,
      this.time,
      () => this.armed(),
    );
  }
}
