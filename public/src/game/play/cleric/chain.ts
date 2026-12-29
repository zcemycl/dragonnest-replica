import { sfx } from "../../audio";
import { scheduleHits } from "../combat/hits";
import { reach } from "../combat/targets";
import { takeAim } from "../core/aim";
import { after, as, run, shake, startClock } from "../core/timing";
import type { GameHost } from "../host";
import type { Action } from "../../rig/helpers-1";
import { clamp, forward } from "../../util";

/** The mace's chain of attacks. */
export const CHAIN: readonly Action[] = ["bashA", "bashB", "bashC", "finish"];

/**
 * Each attack of the chain: seconds until the next can start (`dur`), seconds its clip takes (`len`, so the next begins where it
 * landed), when the mace lands (`hit`), when the body travels (`lunge`), and the slash's tilt. Combo4 swirls the mace through a
 * full circle and lunges into a heavy slam.
 */
export const MACE = [
  { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0, tilt: 1.45 },
  { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0, tilt: 1.45 },
  { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0, tilt: 1.45 },
  { dur: 0.75, len: 0.95, hit: 0.52, lunge: 0.33, tilt: 1.55 },
];

export function chainAttack(self: GameHost) {
  // the mace chain is three pitch-like throws and a spinning lunge (art/characters/anime_male/combo.py)
  const i = self.chainT > 0 ? self.chain % CHAIN.length : 0,
    last = i === CHAIN.length - 1;
  self.chain = (i + 1) % CHAIN.length;
  self.chainT = 0.75;
  takeAim(self);
  if (self.hero!.clipName === "Parry") self.hero!.stop(); // a parry's clip gives way
  const M = MACE[i],
    act = CHAIN[i],
    key = self.hero!.clipOf(act);
  self.busy = M.dur;
  self.attackLock = M.dur;
  self.hero!.play(act, M.len);
  self.swingId = ++self.ids;
  as(self, { owner: self.swingId, clock: startClock(self, key, M.len) }, () => {
    self.landing = null;
    scheduleHits(self, key || `Combo${i + 1}`, M.len, !last);
    swingAttack(self, last, M);
  });
}

export function swingAttack(
  self: GameHost,
  last: boolean,
  { hit, lunge, tilt }: (typeof MACE)[number],
) {
  const t = self.def.tint;
  sfx.swing(last);
  const ahead = reach(self, last ? 7 : 5.5),
    step =
      ahead < Infinity
        ? clamp(ahead - 1.1, 0, last ? 3.8 : 2.8)
        : last
          ? 1.8
          : 0.8;
  after(self, lunge, () =>
    run(self, 0.14, (_k, dt) => {
      self.heroPos.add(forward(self.yaw, (step / 0.14) * dt));
    }),
  );
  after(self, hit, () => {
    self.fx.slash(self.heroPos, self.yaw, t, {
      r: last ? 4.4 : 3,
      tilt,
      dur: last ? 0.34 : 0.25,
    });
    if (!last) return;
    // the swirling lunge lands harder and shakes the screen
    const q = forward(self.yaw, 2.2).add(self.heroPos);
    self.fx.ring(q, 3.6, t);
    self.fx.puff(q, 10, 1.3);
    self.fx.decal("crack", q, 2.4, t[1], 1.4);
    shake(self, 0.5);
  });
}
