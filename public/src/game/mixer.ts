import type { SoundOwner } from "@/types";
import { LobbyBed } from "./lobby-bed";
import { hud, type VolumeKind } from "./store";

/** The audio graph: the volume sliders, and the two noises everything synthesised is made of. */
export class Mixer {
  protected ctx?: AudioContext;
  protected out?: GainNode;
  /** One volume each for music, the hero's sounds and the monsters'. */
  protected mix?: Record<VolumeKind, GainNode>;
  private noise?: AudioBuffer;
  private owner?: SoundOwner;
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
      this.bed.bind(c, this.mix.music); // the whole soundscape is under Music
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
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.out) this.out.gain.value = m ? 0 : 0.5;
  }

  /** Meadow beds on the class-select and splash scenes. */
  lobby(on: boolean) {
    this.bed.set(on);
  }
  gust() {
    this.bed.gust();
  }

  protected gate(key: string, gap: number) {
    if (!this.ctx || this.muted) return null;
    const now = this.ctx.currentTime;
    if (now - (this.last[key] ?? -1) < gap) return null;
    this.last[key] = now;
    return now;
  }
  /** Plays synthesised sounds under their maker's volume; the interface's own have no owner. */
  protected under(owner: SoundOwner | undefined, play: () => void) {
    this.owner = owner;
    play();
    this.owner = undefined;
  }
  private get bus() {
    return (this.owner && this.mix?.[this.owner]) || this.out!;
  }
  protected hiss(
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
    s.connect(f).connect(g).connect(this.bus);
    s.start(t, Math.random());
    s.stop(t + dur);
  }
  protected tone(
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
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + dur);
  }
}
