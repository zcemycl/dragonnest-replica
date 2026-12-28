import {
  christmasAudioUrl,
  LOBBY_AUDIO,
  LOBBY_AUDIO_FILES,
  LOBBY_GAIN,
} from "@/constants";
import { rand } from "./util";

/** Looping meadow music and wind, with birds, leaves and the start-of-run gust. */
export class LobbyBed {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private tune?: GainNode;
  private level = 1;
  private want = false;
  private theme?: AudioBufferSourceNode;
  private wind?: AudioBufferSourceNode;
  private readonly buf = new Map<string, AudioBuffer>();
  private loading?: Promise<void>;
  private birdWait = 0;
  private leafWait = 0;

  bind(ctx: AudioContext, out: AudioNode) {
    this.ctx = ctx;
    if (!this.bus) {
      this.bus = ctx.createGain();
      this.bus.gain.value = 0;
      this.bus.connect(out);
      this.tune = ctx.createGain();
      this.tune.gain.value = this.level;
      this.tune.connect(this.bus);
    }
    void this.load();
    this.sync();
  }

  /** The music slider: the theme only, not the wind and birds. */
  volume(v: number) {
    this.level = v;
    if (this.tune) this.tune.gain.value = v;
  }

  set(on: boolean) {
    this.want = on;
    this.sync();
  }

  gust() {
    if (!this.want) return;
    this.shot(LOBBY_AUDIO.gust, LOBBY_GAIN.gust);
    this.shot(LOBBY_AUDIO.leaves, LOBBY_GAIN.leaves);
  }

  private asset(path: string) {
    return christmasAudioUrl(path);
  }

  private load() {
    if (this.loading || !this.ctx) return this.loading;
    const ctx = this.ctx;
    this.loading = Promise.all(
      LOBBY_AUDIO_FILES.map(async (path) => {
        try {
          const res = await fetch(this.asset(path));
          if (!res.ok) return;
          this.buf.set(
            path,
            await ctx.decodeAudioData(await res.arrayBuffer()),
          );
        } catch {
          /* missing clip: lobby stays quiet for that layer */
        }
      }),
    ).then(() => undefined);
    return this.loading;
  }

  private sync() {
    if (!this.ctx || !this.bus) return;
    if (this.want) void this.start();
    else this.halt();
  }

  private async start() {
    await this.load();
    if (!this.want || !this.ctx || !this.bus || this.theme) return;
    const now = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setValueAtTime(this.bus.gain.value, now);
    this.bus.gain.linearRampToValueAtTime(1, now + 0.8);
    this.theme = this.loop(LOBBY_AUDIO.theme, LOBBY_GAIN.theme, this.tune);
    this.wind = this.loop(LOBBY_AUDIO.wind, LOBBY_GAIN.wind);
    this.birdWait = rand(2.5, 6);
    this.leafWait = rand(5, 11);
    this.arm();
  }

  private halt() {
    if (!this.ctx || !this.bus) return;
    window.clearTimeout(this.birdWait);
    window.clearTimeout(this.leafWait);
    this.birdWait = this.leafWait = 0;
    const now = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setValueAtTime(this.bus.gain.value, now);
    this.bus.gain.linearRampToValueAtTime(0, now + 0.55);
    const stopAt = now + 0.6;
    try {
      this.theme?.stop(stopAt);
      this.wind?.stop(stopAt);
    } catch {
      /* already stopped */
    }
    this.theme = this.wind = undefined;
  }

  private loop(
    path: string,
    vol: number,
    out: AudioNode | undefined = this.bus,
  ) {
    const buf = this.buf.get(path);
    if (!this.ctx || !out || !buf) return;
    const src = this.ctx.createBufferSource(),
      g = this.ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    g.gain.value = vol;
    src.connect(g).connect(out);
    src.start();
    return src;
  }

  private shot(path: string, vol: number) {
    const buf = this.buf.get(path);
    if (!this.ctx || !this.bus || !buf || !this.want) return;
    const src = this.ctx.createBufferSource(),
      g = this.ctx.createGain();
    src.buffer = buf;
    g.gain.value = vol;
    src.connect(g).connect(this.bus);
    src.start();
  }

  private arm() {
    window.clearTimeout(this.birdWait);
    window.clearTimeout(this.leafWait);
    this.birdWait = window.setTimeout(() => {
      if (!this.want) return;
      const birds = LOBBY_AUDIO.birds;
      this.shot(
        birds[Math.floor(Math.random() * birds.length)],
        LOBBY_GAIN.bird,
      );
      this.birdWait = window.setTimeout(
        () => this.armBird(),
        rand(5, 13) * 1000,
      );
    }, this.birdWait * 1000);
    this.leafWait = window.setTimeout(
      () => this.armLeaf(),
      this.leafWait * 1000,
    );
  }

  private armBird() {
    if (!this.want) return;
    const birds = LOBBY_AUDIO.birds;
    this.shot(birds[Math.floor(Math.random() * birds.length)], LOBBY_GAIN.bird);
    this.birdWait = window.setTimeout(() => this.armBird(), rand(5, 13) * 1000);
  }

  private armLeaf() {
    if (!this.want) return;
    this.shot(LOBBY_AUDIO.leaves, LOBBY_GAIN.leaves * 0.85);
    this.leafWait = window.setTimeout(() => this.armLeaf(), rand(7, 16) * 1000);
  }
}
