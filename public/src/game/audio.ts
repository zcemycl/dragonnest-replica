import { FX_CLIPS, FX_GAIN, type FxName } from "@/constants";
import { Bank } from "./bank";
import { hud } from "./store";
import { Synth } from "./synth";
import { clamp } from "./util";

/** Generated effects, wordless voices and music; the synthesiser covers any clip still missing. */
export class Sfx extends Synth {
  private readonly bank = new Bank(FX_CLIPS, FX_GAIN);

  override unlock() {
    const first = !this.ctx;
    super.unlock();
    if (first && this.ctx && this.out) this.bank.bind(this.ctx, this.out);
  }

  /** True when the clip is dealt with: played, or held back so it does not pile up. */
  private clip(name: FxName, gap: number, vol = 1, dur?: number) {
    if (!this.bank.has(name)) return false;
    if (this.gate(name, gap) !== null) this.bank.play(name, vol, dur);
    return true;
  }

  /** The hero's own voice. */
  private voice(kind: "attack" | "hurt" | "dodge" | "skill", gap: number) {
    this.clip(`${hud.get().classId}-${kind}`, gap);
  }

  /** byHero: a monster's swing has the whoosh without his shout. */
  override swing(big = false, byHero = true) {
    if (byHero) this.voice("attack", 0.2);
    if (!this.clip(big ? "swing-big" : "swing", 0.09)) super.swing(big);
  }
  override hit(heavy = false) {
    if (!this.clip(heavy ? "hit-heavy" : "hit", 0.06)) super.hit(heavy);
  }
  override clank() {
    if (!this.clip("clank", 0.08)) super.clank();
  }
  override boom(size = 1) {
    if (!this.clip("boom", 0.12, clamp(0.45 + size * 0.35))) super.boom(size);
  }
  override shot() {
    this.voice("attack", 0.28);
    if (!this.clip("shot", 0.05)) super.shot();
  }
  override cast() {
    this.voice("skill", 1.2);
    if (!this.clip("cast", 0.15)) super.cast();
  }
  override awaken() {
    this.voice("skill", 1.2);
    if (!this.clip("awaken", 1)) super.awaken();
  }
  override beam(dur: number) {
    if (!this.clip("beam", 0.3, 1, dur)) super.beam(dur);
  }
  override hurt() {
    this.voice("hurt", 0.35);
    if (!this.bank.has(`${hud.get().classId}-hurt`)) super.hurt();
  }
  override dodge() {
    this.voice("dodge", 0.3);
    if (!this.clip("dodge", 0.1)) super.dodge();
  }
  override roar() {
    if (!this.clip("roar", 0.8)) super.roar();
  }
  override ui() {
    if (!this.clip("ui", 0.05)) super.ui();
  }
  override win() {
    if (!this.clip("win", 1)) super.win();
  }
  override lobby(on: boolean) {
    super.lobby(on);
    this.bank.music(!on);
  }
}
export const sfx = new Sfx();
