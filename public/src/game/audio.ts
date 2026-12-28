import { FX_CLIPS, FX_GAIN, type FxName } from "@/constants";
import { Bank } from "./bank";
import type { FoeKind } from "./models";
import { hud, saveVolume, type VolumeKind } from "./store";
import { Synth } from "./synth";
import { clamp } from "./util";

/** Generated effects, wordless voices and music; the synthesiser covers any clip still missing. */
export class Sfx extends Synth {
  private readonly bank = new Bank(FX_CLIPS, FX_GAIN);

  override unlock() {
    const first = !this.ctx;
    super.unlock();
    if (first && this.ctx && this.out && this.mix)
      this.bank.bind(this.ctx, this.out, this.mix.music);
  }

  /** True when the clip is dealt with: played, or held back so it does not pile up. */
  private clip(name: FxName, gap: number, vol = 1, dur?: number) {
    if (!this.bank.has(name)) return false;
    if (this.gate(name, gap) !== null)
      this.bank.play(name, vol, dur, this.channel(name));
    return true;
  }

  /** Voices have their own volume; everything else goes straight out. */
  private channel(name: FxName) {
    if (/^(cleric|archer)-/.test(name)) return this.mix?.hero;
    if (/^(goblin|brute|boss)-/.test(name)) return this.mix?.foe;
    return this.out;
  }

  /** A monster's cry. The gap keeps a crowd from shouting all at once. */
  foe(kind: FoeKind, cry: "yell" | "hurt" | "die" | "skill") {
    const who = kind === "boss" || kind === "brute" ? kind : "goblin",
      // a skill is announced with the same bellow as any threat
      what = cry === "skill" ? "yell" : cry,
      name = `${who}-${what}` as FxName,
      gap = { yell: 1.6, hurt: 0.22, die: 0.12 }[what];
    if (!this.clip(name, gap) && who === "boss" && what !== "hurt")
      super.roar();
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
  /** Lightning held for dur seconds. Call what is returned to cut it off sooner. */
  zap(dur: number) {
    if (this.bank.has("zap") && this.gate("zap", 0.2) !== null)
      return this.bank.play("zap", 1, dur);
    if (!this.bank.has("zap")) super.beam(dur);
    return () => {};
  }
  thunder() {
    if (!this.clip("thunder", 0.2)) super.boom(1.3);
  }
  override hurt() {
    this.voice("hurt", 0.35);
    if (!this.bank.has(`${hud.get().classId}-hurt`)) super.hurt();
  }
  override dodge() {
    this.voice("dodge", 0.3);
    if (!this.clip("dodge", 0.1)) super.dodge();
  }
  override ui() {
    if (!this.clip("ui", 0.05)) super.ui();
  }
  override win() {
    if (!this.clip("win", 1)) super.win();
  }
  override setVolume(kind: VolumeKind, n: number) {
    super.setVolume(kind, n);
    if (n !== hud.get().volumes[kind]) saveVolume(kind, n);
  }
  override lobby(on: boolean) {
    super.lobby(on);
    this.bank.music(!on);
  }
}
export const sfx = new Sfx();
