import { BATTLE_MUSIC, christmasAudioUrl } from "@/constants";
import { rand } from "./util";

/**
 * Loads the generated clips once and plays them, and loops the battle music. Clips named in `later`
 * wait until `need` asks for them.
 */
export class Bank<Name extends string> {
  private ctx?: AudioContext;
  private out?: AudioNode;
  private tune?: AudioNode;
  private readonly buf = new Map<string, AudioBuffer>();
  private fight?: AudioBufferSourceNode;
  private readonly last = new Map<string, number>();
  private wantMusic = false;
  /** Clips to load: now if there is somewhere to decode them, else when bound. */
  private readonly wanted = new Set<Name>();

  constructor(
    private readonly clips: Record<Name, number>,
    private readonly gains: Partial<Record<Name, number>>,
    later: readonly NoInfer<Name>[] = [],
  ) {
    for (const name of Object.keys(clips) as Name[])
      if (!later.includes(name)) this.wanted.add(name);
  }

  bind(ctx: AudioContext, out: AudioNode, music: AudioNode) {
    this.tune = music;
    this.ctx = ctx;
    this.out = out;
    for (const name of this.wanted) this.loadTakes(name);
    void this.load(BATTLE_MUSIC.file).then(() => this.sync());
  }

  need(names: readonly Name[]) {
    for (const name of names) {
      if (this.wanted.has(name)) continue;
      this.wanted.add(name);
      if (this.ctx) this.loadTakes(name);
    }
  }

  private loadTakes(name: Name) {
    for (let i = 1; i <= this.clips[name]; i++)
      void this.load(`fx-${name}-${i}.ogg`);
  }

  private async load(file: string) {
    try {
      const res = await fetch(christmasAudioUrl(file));
      if (!res.ok) return;
      this.buf.set(
        file,
        await this.ctx!.decodeAudioData(await res.arrayBuffer()),
      );
    } catch {
      /* missing clip: the synthesiser stands in */
    }
  }

  has(name: Name) {
    return this.buf.has(`fx-${name}-1.ogg`);
  }

  /** One of the takes, a touch higher or lower each time. dur cuts it short with a fade; so does
   * calling what is returned. */
  play(name: Name, vol: number, dur?: number, out = this.out!) {
    const takes = this.clips[name],
      // any take but the one just heard, so a combo goes hah, hu, yah
      take =
        ((this.last.get(name) ?? 0) +
          Math.floor(Math.random() * Math.max(1, takes - 1)) +
          1) %
        takes,
      buf =
        this.buf.get(`fx-${name}-${take + 1}.ogg`) ??
        this.buf.get(`fx-${name}-1.ogg`);
    this.last.set(name, take);
    if (!buf) return () => {};
    const c = this.ctx!,
      src = c.createBufferSource(),
      g = c.createGain(),
      level = vol * (this.gains[name] ?? 1);
    src.buffer = buf;
    src.playbackRate.value = rand(0.96, 1.04);
    g.gain.value = level;
    src.connect(g).connect(out);
    src.start();
    if (dur !== undefined && dur < buf.duration) {
      g.gain.setValueAtTime(level, c.currentTime + Math.max(0, dur - 0.2));
      g.gain.linearRampToValueAtTime(0, c.currentTime + dur);
      src.stop(c.currentTime + dur);
    }
    return () => {
      const now = c.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + 0.15);
      src.stop(now + 0.15);
    };
  }

  music(on: boolean) {
    this.wantMusic = on;
    this.sync();
  }

  private sync() {
    const buf = this.buf.get(BATTLE_MUSIC.file);
    if (!this.wantMusic) {
      this.fight?.stop();
      this.fight = undefined;
    } else if (buf && !this.fight) {
      const src = this.ctx!.createBufferSource(),
        g = this.ctx!.createGain(),
        now = this.ctx!.currentTime;
      src.buffer = buf;
      src.loop = true;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(BATTLE_MUSIC.gain, now + 2);
      src.connect(g).connect(this.tune!);
      src.start();
      this.fight = src;
    }
  }
}
