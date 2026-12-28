import type * as THREE from "three";
import type { ClassId } from "./types";
import type { FightMode, RunMode, Shape } from "@/types";
import { hud } from "./store";
import type { Foe } from "./foe";
import { GameHost } from "./play/host";
import { createHost } from "./play/create";
import { boot } from "./play/boot";
import { dispose, preview, begin } from "./play/fn-1";
import { toSelect, setPaused } from "./play/fn-2";
import { summonAdds, heroAlive, mayAttack, shake } from "./play/fn-3";
import { foeBlow } from "./play/fn-7";
import { setWard } from "./play/fn-8";
import { hurtHero } from "./play/fn-9";
import { lobBomb, dropRock } from "./play/fn-10";
import {
  setStick,
  touchLook,
  setAttack,
  touchDodge,
  touchJump,
  holdSkill,
  touchView,
  touchPace,
  touchFreeze,
  flipPage,
  cast,
} from "./play/fn-19";
import { tick } from "./play/fn-23";

export class Game {
  readonly host: GameHost;
  readonly fx;
  readonly heroPos;
  readonly debugTools;

  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
    this.host = createHost(canvas);
    this.host.game = this;
    this.fx = this.host.fx;
    this.heroPos = this.host.heroPos;
    this.debugTools = this.host.debugTools;
    boot(this.host, overlay);
  }

  dispose() {
    return dispose(this.host);
  }
  preview(id: ClassId) {
    return preview(this.host, id);
  }
  choose(id: ClassId) {
    this.host.stage.choose(id);
  }
  begin(
    id: ClassId,
    arena: number,
    level: number,
    mode: RunMode = "fight",
    fight: FightMode = hud.get().fight,
  ) {
    return begin(this.host, id, arena, level, mode, fight);
  }
  toSelect() {
    return toSelect(this.host);
  }
  setPaused(p: boolean) {
    return setPaused(this.host, p);
  }
  summonAdds(n: number) {
    return summonAdds(this.host, n);
  }
  get heroAlive() {
    return heroAlive(this.host);
  }
  mayAttack(f: Foe) {
    return mayAttack(this.host, f);
  }
  shake(v: number) {
    return shake(this.host, v);
  }
  foeBlow(shape: Shape, life = 0.4) {
    return foeBlow(this.host, shape, life);
  }
  setWard(on: boolean) {
    return setWard(this.host, on);
  }
  hurtHero(dmg: number, from: THREE.Vector3, push: number, stops: boolean) {
    return hurtHero(this.host, dmg, from, push, stops);
  }
  lobBomb(from: THREE.Vector3, to: THREE.Vector3, dmg: number, rock = false) {
    return lobBomb(this.host, from, to, dmg, rock);
  }
  dropRock(p: THREE.Vector3, dmg: number, delay: number) {
    return dropRock(this.host, p, dmg, delay);
  }
  setStick(x: number, z: number): void;
  setStick(off: null): void;
  setStick(x: number | null, z = 0) {
    return setStick(this.host, x, z);
  }
  touchLook(dx: number, dy: number, now: number) {
    return touchLook(this.host, dx, dy, now);
  }
  setAttack(on: boolean) {
    return setAttack(this.host, on);
  }
  touchDodge() {
    return touchDodge(this.host);
  }
  touchJump() {
    return touchJump(this.host);
  }
  holdSkill(i: number, on: boolean) {
    return holdSkill(this.host, i, on);
  }
  touchView() {
    return touchView(this.host);
  }
  touchPace() {
    return touchPace(this.host);
  }
  touchFreeze() {
    return touchFreeze(this.host);
  }
  flipPage() {
    return flipPage(this.host);
  }
  cast(slot: number | "ult") {
    return cast(this.host, slot);
  }
  tick(real: number) {
    return tick(this.host, real);
  }
  whenLobbyReady() {
    return this.host.stage.whenReady();
  }
}
