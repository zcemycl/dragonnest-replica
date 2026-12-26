import type { Tempo } from "@/types";

/**
 * Debug mode: one move's own time. Its steps, effects, height and shots all run on it, at the speed the rhythm gives the
 * clip there, so a re-timed move stays one piece.
 */
export class MoveClock {
  private t = 0;
  private dt = 0;
  private over = false;

  /**
   * len: how long the clip plays as made (s). at: where the clip is (0-1), for a move that paces its own clip; null
   * once it has ended.
   */
  constructor(
    readonly key: string,
    private readonly len: number,
    private readonly tempo: Tempo,
    private readonly at?: () => number | null,
  ) {}

  /** Once every simulation step, before anything reads it. False once the move is over. */
  advance(dt: number) {
    if (this.at) {
      const at = this.at();
      if (at === null) this.over = true;
      else this.dt = dt * this.tempo.rate(this.key, at);
    } else if (this.t >= this.len) this.over = true;
    else {
      const was = this.t;
      this.t =
        this.tempo.after(this.key, was / this.len, dt / this.len) * this.len;
      this.dt = this.t - was;
    }
    return !this.over;
  }

  /** The move's time that passed in this step of dt; what outlives the move runs as made. */
  passed(dt: number) {
    return this.over ? dt : this.dt;
  }
}
