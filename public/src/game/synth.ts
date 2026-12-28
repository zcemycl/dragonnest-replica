import { LobbyBed } from "./lobby-bed";
import { hud, type VolumeKind } from "./store";
import { rand } from "./util";

/** Synthesised combat and UI sounds: what plays when a generated clip has not loaded. */
export class Synth {
  protected ctx?: AudioContext;
  protected out?: GainNode;
  /** One volume each for music, the hero's voice and the monsters'. */
  protected mix?: Record<VolumeKind, GainNode>;
  private noise?: AudioBuffer;
  private last: Record<string, number> = {};
  private readonly bed = new LobbyBed();
  muted = hud.get().muted;

  /** Browsers only allow sound after a click or key press; call this from one. */
  unlock() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      const c = new AudioContext();
      this.ctx = c;
      const comp = c.createDynamicsCompressor();
      this.out = c.createGain();
      this.out.gain.value = this.muted ? 0 : 0.5;
      this.out.connect(comp).connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const channel = () => {
        const g = c.createGain();
        g.connect(this.out!);
        return g;
      };
      this.mix = { music: channel(), hero: channel(), foe: channel() };
      this.bed.bind(c, this.out);
      for (const k of ["music", "hero", "foe"] as const)
        this.setVolume(k, hud.get().volumes[k]);
    } catch {
      /* no audio device: play silently */
    }
  }
  /** 0 to 100; squared, so the slider sounds even along its length. */
  setVolume(kind: VolumeKind, n: number) {
    const v = (n / 100) ** 2;
    if (this.mix) this.mix[kind].gain.value = v;
    if (kind === "music") this.bed.volume(v);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.out) this.out.gain.value = m ? 0 : 0.5;
  }

  protected gate(key: string, gap: number) {
    if (!this.ctx || this.muted) return null;
    const now = this.ctx.currentTime;
    if (now - (this.last[key] ?? -1) < gap) return null;
    this.last[key] = now;
    return now;
  }
  private hiss(
    t: number,
    dur: number,
    f0: number,
    f1: number,
    vol: number,
    q = 1,
    type: BiquadFilterType = "bandpass",
  ) {
    const c = this.ctx!,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise!;
    s.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out!);
    s.start(t, Math.random());
    s.stop(t + dur);
  }
  private tone(
    t: number,
    dur: number,
    f0: number,
    f1: number,
    vol: number,
    type: OscillatorType = "sine",
  ) {
    const c = this.ctx!,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + dur);
  }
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
  awaken() {
    const t = this.gate("awaken", 1);
    if (t === null) return;
    [98, 147, 196, 294].forEach((f, i) =>
      this.tone(t + i * 0.06, 1.7, f, f * 1.5, 0.2, "sawtooth"),
    );
    this.hiss(t, 1.4, 180, 6500, 0.4, 1.2);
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
  /** Meadow beds on the class-select and splash scenes. */
  lobby(on: boolean) {
    this.bed.set(on);
  }
  gust() {
    this.bed.gust();
  }
  win() {
    const t = this.gate("win", 1);
    if (t === null) return;
    [392, 494, 587, 784, 988].forEach((f, i) =>
      this.tone(t + i * 0.12, 0.9, f, f, 0.2, "triangle"),
    );
  }
}
