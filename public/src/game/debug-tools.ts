import type { Hit, XrayBody } from "@/types";
import { clipFrames, commitDraft, debug, draftTempo, liveTempo } from "./debug";
import type { Foe } from "./foe";
import type { FoeKind } from "./models";
import { baseClip } from "./rhythm";
import type { Rig } from "./rig";
import { Xray } from "./xray";

/** What debug mode needs from the game. */
export interface DebugHost {
  hero(): Rig | null;
  foes(): readonly Foe[];
  bodies(): XrayBody[];
  landHit(h: Hit): void;
  dropFoe(kind: FoeKind, still: boolean): void;
  clearFoes(): void;
  notice(text: string, sub: string): void;
}

/** Debug mode: the panel's looping move preview, Set, monsters and X-ray. */
export class DebugTools {
  on = false;
  readonly xray = new Xray();
  /** The previewed move's key. */
  private clip: string | null = null;
  /** Where the preview was last step, to land draft hits as it passes them. */
  private previewAt = -1;

  constructor(private readonly host: DebugHost) {}

  attach(hero: Rig) {
    this.clip = null;
    hero.tempo = this.on ? liveTempo : null;
    debug.set({
      clips: hero.clipNames.sort(),
      lengths: hero.clipLengths,
      current: "",
      at: 0,
      open: this.on,
      paused: false,
    });
  }

  end() {
    this.on = false;
    this.clip = null;
    debug.set({ open: false, paused: false });
  }

  get brightness() {
    return this.on ? debug.get().brightness : 1;
  }

  play(key: string) {
    const hero = this.host.hero();
    if (!this.on || !hero) return;
    const clip = baseClip(key);
    hero.pin = null;
    hero.stop();
    hero.skill(clip, debug.get().lengths[clip] ?? 1, {
      key,
      tempo: draftTempo,
    });
    this.clip = key;
    this.previewAt = -1;
    debug.set({ paused: false });
  }

  /** Hold the move at a point of its clip (0-1). */
  scrub(key: string, frac: number) {
    const hero = this.host.hero();
    if (!this.on || !hero) return;
    if (hero.moveKey !== key) this.play(key);
    hero.pin = frac;
    debug.set({ paused: true });
  }

  togglePause() {
    const hero = this.host.hero();
    if (!this.on || !hero || !this.clip || hero.moveKey !== this.clip) return;
    if (hero.pin === null) hero.pin = hero.currentAt;
    else {
      hero.resumeFrom(hero.pin);
      hero.pin = null;
    }
    debug.set({ paused: hero.pin !== null });
  }

  stop() {
    const hero = this.host.hero();
    if (hero) {
      hero.pin = null;
      if (this.clip && hero.moveKey === this.clip) hero.stop();
    }
    this.clip = null;
    debug.set({ paused: false });
  }

  /** The fight plays the move's draft from now on. */
  commit(key: string, name: string) {
    const { hits } = commitDraft(key);
    this.stop();
    this.host.notice(
      `${name}: set`,
      hits
        ? `Your ${hits.length} hit${hits.length > 1 ? "s" : ""} replace its own`
        : "Its hits follow the new timing",
    );
  }

  drop(kind: FoeKind) {
    if (this.on) this.host.dropFoe(kind, !debug.get().monstersMove);
  }

  setMonstersMove(move: boolean) {
    debug.set({ monstersMove: move });
    for (const f of this.host.foes()) f.still = !move;
  }

  clearMonsters() {
    this.host.clearFoes();
  }

  togglePanel() {
    if (!this.on) return;
    const open = !debug.get().open;
    debug.set({ open });
    if (open) document.exitPointerLock?.(); // a cursor for the panel
  }

  /** Every rendered frame. */
  frame(real: number) {
    const d = debug.get(),
      hero = this.host.hero();
    this.xray.on = this.on && d.xray;
    this.xray.update(real);
    this.xray.bodies(this.xray.on ? this.host.bodies() : []);
    if (!this.on || !d.open || !hero) return;
    const current = hero.moveKey ?? hero.currentClip,
      at = hero.currentAt;
    if (current !== d.current || Math.abs(at - d.at) > 1e-3)
      debug.set({ current, at });
  }

  /** Every simulation step: the preview loops until stopped, landing its draft hits. */
  step() {
    const hero = this.host.hero(),
      key = this.clip;
    if (!this.on || !hero || !key) return;
    if (hero.moveKey !== key && !debug.get().paused) this.play(key);
    if (hero.pin !== null) {
      this.previewAt = -1;
      return;
    }
    const at = hero.currentAt,
      was = this.previewAt,
      n = clipFrames(key);
    this.previewAt = at;
    if (was < 0 || at < was) return; // just began again
    for (const h of debug.get().hits[key] ?? [])
      if (h.f / n > was && h.f / n <= at) this.host.landHit(h);
  }
}
