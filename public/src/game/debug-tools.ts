import type * as THREE from "three";
import { LOOP_GAP } from "@/constants";
import type { Drawn, Hit, Move, Shape } from "@/types";
import { commitDraft, openDraft, tempo } from "./debug";
import { editedShapes } from "./debug-ghosts";
import { debug } from "./debug-store";
import type { Foe } from "./foe";
import type { FoeKind } from "./models";
import type { Rig } from "./rig";
import { Xray } from "./xray";

/** What debug mode needs from the game. */
export interface DebugHost {
  hero(): Rig | null;
  heroAt(): { pos: THREE.Vector3; yaw: number } | null;
  foes(): readonly Foe[];
  /** Every body's shapes, and the shots in flight. */
  bodies(): Drawn[];
  /** Where a hit's shape is now, on what it rides. */
  hitShape(h: Pick<Hit, "on" | "shape">): Shape;
  /** Do the move for real, from its start and its spot. */
  perform(key: string): void;
  /** Ready for another go. */
  settled(): boolean;
  clearMove(): void;
  /** Bring the move to a point of its clip (0-1). */
  seek(key: string, frac: number): void;
  /** The windows opened (the mouse is theirs) or closed (it aims again). */
  showLab(on: boolean): void;
  dropFoe(kind: FoeKind, still: boolean): void;
  clearFoes(): void;
  notice(text: string, sub: string): void;
}

/** Debug mode: the picked move's loop, hold and scrub, Set, monsters and X-ray. */
export class DebugTools {
  on = false;
  readonly xray = new Xray();
  /** The picked move starts again each time it ends. */
  looping = false;
  /** The whole scene is held at a moment of the move. */
  private held = false;
  /** Where in the clip to bring the held move next frame (0-1). */
  private target: number | null = null;
  private gap = 0;

  constructor(private readonly host: DebugHost) {}

  /** The windows are open: the mouse is free. */
  get lab() {
    return this.on && debug.get().open;
  }
  /** The picked move's key: no other works while one is picked. */
  get only() {
    return this.on ? (debug.get().pick?.[1] ?? null) : null;
  }
  get brightness() {
    return this.on ? debug.get().brightness : 1;
  }

  attach(hero: Rig) {
    this.looping = this.held = false;
    this.target = null;
    hero.tempo = this.on ? tempo : null;
    debug.set({
      clips: hero.clipNames.sort(),
      lengths: hero.clipLengths,
      made: {},
      current: "",
      at: 0,
      open: this.on,
      paused: false,
    });
  }

  end() {
    this.on = this.looping = this.held = false;
    this.target = null;
    debug.set({ open: false, paused: false, pick: null, focus: null });
  }

  /** The Animations window's choice: the only move that works, looping for the other two windows; again lets it go. */
  pick(move: Move) {
    if (this.only === move[1]) return this.unpick();
    debug.set({ pick: move, focus: null });
    openDraft(move[1]);
    this.play(move[1]);
  }

  unpick() {
    this.stop();
    debug.set({ pick: null, focus: null });
  }

  play(key: string) {
    if (!this.on || !this.host.hero()) return;
    this.looping = true;
    this.hold(false);
    this.host.perform(key);
  }

  /** Hold the scene where the move's clip is at frac (0-1). */
  scrub(frac: number) {
    if (!this.only) return;
    this.looping = true;
    this.target = frac;
    this.hold(true);
  }
  togglePause() {
    this.hold(!this.held);
  }
  resume() {
    if (this.held) this.hold(false);
  }
  private hold(on: boolean) {
    this.held = on;
    if (!on) this.target = null;
    this.gap = LOOP_GAP;
    debug.set({ paused: on });
  }

  /** Also when the player does a move himself: the loop gives way. */
  stop() {
    if (!this.looping && !this.held) return;
    this.looping = false;
    this.hold(false);
    this.host.clearMove();
  }

  /** The fight plays the move's draft timing from now on. */
  commit(key: string, name: string) {
    commitDraft(key);
    this.stop();
    this.host.notice(`${name}: set`, "Click the ground to play it");
  }

  drop(kind: FoeKind) {
    if (this.on) this.host.dropFoe(kind, !debug.get().monstersMove);
  }

  setMonstersMove(move: boolean) {
    debug.set({ monstersMove: move });
    for (const f of this.host.foes()) {
      f.still = !move;
      if (f.still) f.stand(f.pos);
    }
  }

  clearMonsters() {
    this.host.clearFoes();
  }

  togglePanel() {
    if (!this.on) return;
    const open = !debug.get().open;
    debug.set({ open });
    this.host.showLab(open);
  }
  showPanel() {
    if (!this.lab) this.togglePanel();
  }

  /** Every rendered frame. */
  frame() {
    const d = debug.get(),
      hero = this.host.hero();
    this.xray.on = this.on && d.xray;
    this.xray.draw(
      this.on
        ? [
            ...(d.xray ? this.host.bodies() : []),
            ...editedShapes(d, this.host.heroAt(), this.host.foes(), (h) =>
              this.host.hitShape(h),
            ),
          ]
        : [],
    );
    if (!this.on || !d.open || !hero) return;
    const current = hero.moveKey ?? hero.currentClip,
      at = hero.currentAt;
    if (current !== d.current || Math.abs(at - d.at) > 1e-3)
      debug.set({ current, at });
  }

  /** Before the scene moves on: does a pending scrub; true while the scene is held. */
  waiting() {
    if (this.target !== null && this.only) {
      this.host.seek(this.only, this.target);
      this.target = null;
    }
    return this.held;
  }

  /** Every simulation step: once the move and what it left behind are done, it starts again. */
  step(dt: number) {
    if (!this.looping || !this.only) return;
    this.gap = this.host.settled() ? this.gap - dt : LOOP_GAP;
    if (this.gap <= 0) this.host.perform(this.only);
  }
}
