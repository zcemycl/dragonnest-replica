import { FX_CLIPS, FX_GAIN, type FxName } from "@/constants";
import type { SoundOwner } from "@/types";
import { ARENAS } from "./arenas";
import { Bank } from "./bank";
import type { FoeKind } from "./models";
import { hud, saveVolume, type VolumeKind } from "./store";
import { Synth } from "./synth";
import { clamp } from "./util";

const MIST_VOICE = {
  grunt: "thornling",
  thrower: "sporecap",
  brute: "mossback",
  boss: "warden",
} as const;

/** The Mistwood's growls, which only a fight there downloads. */
const MIST_CLIPS = Object.values(MIST_VOICE).flatMap((who) =>
  (["yell", "hurt", "die"] as const).map((cry) => `${who}-${cry}` as const),
);

/** Generated effects, wordless voices and music; the synthesiser covers any clip still missing. */
export class Sfx extends Synth {
  private readonly bank = new Bank(FX_CLIPS, FX_GAIN, MIST_CLIPS);

  override unlock() {
    const first = !this.ctx;
    super.unlock();
    if (first && this.ctx && this.out && this.mix)
      this.bank.bind(this.ctx, this.out, this.mix.music);
  }

  /** Fetches the sounds only this arena has. */
  arena({ mist }: { mist?: boolean }) {
    if (mist) this.bank.need(MIST_CLIPS);
  }

  /** A clip under its maker's volume (none: the interface's own), else the synthesiser's stand-in. */
  private clip(
    name: FxName,
    gap: number,
    owner?: SoundOwner,
    stand?: () => void,
    vol = 1,
  ) {
    if (this.bank.has(name)) {
      if (this.gate(`${owner}-${name}`, gap) !== null)
        this.bank.play(name, vol, undefined, owner && this.mix?.[owner]);
    } else if (stand) this.under(owner, stand);
  }

  /** A monster's cry. The gap keeps a crowd from shouting all at once. */
  foe(kind: FoeKind, cry: "yell" | "hurt" | "die" | "skill") {
    const own = kind === "boss" || kind === "brute" ? kind : "goblin",
      who = ARENAS[hud.get().arena]?.mist ? MIST_VOICE[kind] : own,
      // a skill is announced with the same bellow as any threat
      what = cry === "skill" ? "yell" : cry,
      name = `${who}-${what}` as FxName,
      gap = { yell: 1.6, hurt: 0.22, die: 0.12 }[what],
      roar = kind === "boss" && what !== "hurt";
    this.clip(name, gap, "foe", roar ? () => super.roar() : undefined);
  }

  /** The hero's own voice. */
  private voice(
    kind: "attack" | "hurt" | "dodge" | "skill",
    gap: number,
    stand?: () => void,
  ) {
    this.clip(`${hud.get().classId}-${kind}`, gap, "hero", stand);
  }

  /** byHero: whose volume it is under; a monster's swing has the whoosh without his shout. */
  override swing(big = false, byHero = true) {
    if (byHero) this.voice("attack", 0.2);
    const owner = byHero ? "hero" : "foe";
    this.clip(big ? "swing-big" : "swing", 0.09, owner, () => super.swing(big));
  }
  override hit(heavy = false) {
    const name = heavy ? "hit-heavy" : "hit";
    this.clip(name, 0.06, "hero", () => super.hit(heavy));
  }
  override clank() {
    this.clip("clank", 0.08, "hero", () => super.clank());
  }
  override boom(size = 1, byHero = true) {
    const owner = byHero ? "hero" : "foe",
      vol = clamp(0.45 + size * 0.35);
    this.clip("boom", 0.12, owner, () => super.boom(size), vol);
  }
  override shot() {
    this.voice("attack", 0.28);
    this.clip("shot", 0.05, "hero", () => super.shot());
  }
  override cast() {
    this.voice("skill", 1.2);
    this.clip("cast", 0.15, "hero", () => super.cast());
  }
  /** The hero's shout as a run starts. */
  ready() {
    this.voice("skill", 1.2);
  }
  /** Lightning held for dur seconds. Call what is returned to cut it off sooner. */
  zap(dur: number) {
    if (!this.bank.has("zap")) this.under("hero", () => super.beam(dur));
    else if (this.gate("zap", 0.2) !== null)
      return this.bank.play("zap", 1, dur, this.mix?.hero);
    return () => {};
  }
  thunder() {
    this.clip("thunder", 0.2, "hero", () => super.boom(1.3));
  }
  override hurt() {
    this.voice("hurt", 0.35, () => super.hurt());
  }
  override dodge() {
    this.voice("dodge", 0.3);
    this.clip("dodge", 0.1, "hero", () => super.dodge());
  }
  override ui() {
    this.clip("ui", 0.05, undefined, () => super.ui());
  }
  override win() {
    this.clip("win", 1, undefined, () => super.win());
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
