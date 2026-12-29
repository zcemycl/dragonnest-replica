import { Mixer } from "./mixer";
import { rand } from "./util";

/** Synthesised combat and UI sounds: what plays when a generated clip has not loaded. */
export class Synth extends Mixer {
  swing(big = false, _byHero = true) {
    const t = this.gate("swing", 0.05);
    if (t === null) return;
    this.hiss(
      t,
      big ? 0.32 : 0.18,
      big ? 900 : 1700,
      big ? 260 : 600,
      0.5,
      1.4,
    );
  }
  hit(heavy = false) {
    const t = this.gate("hit", 0.045);
    if (t === null) return;
    this.tone(t, 0.14, rand(170, 220), 52, heavy ? 0.9 : 0.55, "triangle");
    this.hiss(t, 0.09, 3600, 900, 0.5, 0.7);
    if (heavy) this.tone(t, 0.3, 95, 34, 0.9);
  }
  /** A light blow glancing off armour: a dull metallic tick. */
  clank() {
    const t = this.gate("clank", 0.06);
    if (t === null) return;
    this.tone(t, 0.09, 1250, 980, 0.18, "square");
    this.tone(t, 0.22, 2350, 2200, 0.08);
    this.hiss(t, 0.06, 6000, 3000, 0.25, 2);
  }
  boom(size = 1) {
    const t = this.gate("boom", 0.07);
    if (t === null) return;
    this.tone(t, 0.5 + size * 0.3, 120, 28, 0.9);
    this.hiss(t, 0.5 + size * 0.5, 1500, 90, 0.7, 0.5, "lowpass");
  }
  shot() {
    const t = this.gate("shot", 0.04);
    if (t === null) return;
    this.tone(t, 0.13, 900, 240, 0.16, "sawtooth");
    this.hiss(t, 0.12, 2600, 900, 0.3, 2);
  }
  cast() {
    const t = this.gate("cast", 0.1);
    if (t === null) return;
    [392, 587, 784].forEach((f, i) =>
      this.tone(t + i * 0.045, 0.4, f, f * 1.01, 0.14),
    );
    this.hiss(t, 0.4, 500, 4200, 0.16, 3);
  }
  beam(dur: number) {
    const t = this.gate("beam", 0.3);
    if (t === null) return;
    this.tone(t, dur, 210, 180, 0.16, "sawtooth");
    this.hiss(t, dur, 1400, 1100, 0.35, 2);
  }
  hurt() {
    const t = this.gate("hurt", 0.15);
    if (t === null) return;
    this.tone(t, 0.25, 240, 70, 0.6, "square");
  }
  roar() {
    const t = this.gate("roar", 0.8);
    if (t === null) return;
    this.tone(t, 1.2, 92, 46, 0.6, "sawtooth");
    this.tone(t, 1.2, 70, 38, 0.6, "square");
    this.hiss(t, 1.1, 420, 130, 0.8, 1);
  }
  dodge() {
    const t = this.gate("dodge", 0.1);
    if (t === null) return;
    this.hiss(t, 0.24, 500, 1700, 0.35, 1.6);
  }
  ui() {
    const t = this.gate("ui", 0.03);
    if (t === null) return;
    this.tone(t, 0.09, 660, 880, 0.14);
  }
  win() {
    const t = this.gate("win", 1);
    if (t === null) return;
    [392, 494, 587, 784, 988].forEach((f, i) =>
      this.tone(t + i * 0.12, 0.9, f, f, 0.2, "triangle"),
    );
  }
}
