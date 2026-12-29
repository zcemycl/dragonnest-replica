import type { Step, Tint } from "../../types";
import { sfx } from "../../audio";
import { forward, rand } from "../../util";
import type { GameHost } from "../host";
import { after, shake } from "../core/timing";
import { chest, focusOn } from "../core/timing";
import { setOff } from "../combat/debuffs";

/** Aegis Brace: the hand meets the ground. The holy circle that opens there is its hit's floor area (MADE_HITS). */
export function sanctum(self: GameHost, s: Step, t: Tint) {
  const { fx } = self,
    r = s.r ?? 2,
    p = self.landing!.clone();
  if (self.go)
    self.go.each = (o) => fx.rise(o.pos.clone().setY(0), t, 1.6, 0.05, 9);
  fx.puff(p, 10, 1.4);
  fx.motes(p, t, 30, r, 3);
  sfx.boom(0.8);
  shake(self, 0.35);
  self.post.kick(0.15, 0.1, t[1]);
  focusOn(self, chest(self));
}

/** Saint Cross: a great cross drops out of the sky onto the aimed spot all at once. */
export function cross(self: GameHost, s: Step, t: Tint) {
  const { fx } = self,
    r = s.r ?? 2,
    p = self.landing!.clone();
  fx.cross(p, self.yaw, t);
  after(self, 0.08, () => {
    // the ground bursts: slabs of rock thrown up round the blade, a white flash, blue-violet sparks off the gems
    const arcane: Tint = [0xf6f0ff, 0x8f74ff, 0x3424a8],
      up = p.clone().setY(1.2);
    fx.boom(p, r * 0.55, t);
    fx.decal("crack", p, r, t[1], 2.4);
    fx.spikes(p, r * 0.8, 12, t, true);
    fx.debris(p, 22, 13);
    fx.debris(p, 8, 7);
    fx.puff(p, 16, 2.4);
    fx.flash(up, [0xffffff, 0xfff6e0, t[1]], r * 0.9);
    fx.burst(up, r * 0.7, arcane, 0.35);
    fx.sparks(up, arcane, 26, 11, 0.9);
    fx.sparks(up, t, 18, 8, 1.2);
    fx.light(p, t[1], 80, 0.5);
    sfx.boom(1.4);
    shake(self, 0.6);
    self.post.kick(0.22, 0.12, t[1]);
    focusOn(self, p.clone().setY(1));
  });
}

/** Lightning Blast: forks of lightning burst from his hand all at once and fan out ahead. */
export function fan(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    yaw = self.yaw,
    from = chest(self),
    len = s.r ?? 9,
    forks = 9;
  for (let i = 0; i < forks; i++) {
    const way = yaw + ((i / (forks - 1)) * 2 - 1) * (Math.PI / 3),
      end = forward(way, len).add(H).setY(0.5),
      start = forward(way, 0.6).add(from);
    fx.fork(start, end, t, 0.35);
    fx.fork(start, end, t, 0.22);
    fx.sparks(end, t, 8, 7, 0.8);
    fx.flash(end, t, 0.9);
  }
  fx.flash(forward(yaw, 0.8).add(from), t, 2.2);
  fx.light(forward(yaw, 2).add(from), t[1], 60, 0.4);
  sfx.zap(0.4);
  sfx.boom(1);
  shake(self, 0.4);
  self.post.kick(0.2, 0.1, t[1]);
  focusOn(self, chest(self));
}

/** Lightning Explosion: a ball of lightning bursts off the raised shield. */
export function explode(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    r = s.r ?? 2,
    yaw = self.yaw,
    c = forward(yaw, s.len ?? 2.5).add(H),
    mid = c.clone().setY(1.2);
  fx.burst(mid, r, t, 0.35);
  fx.dome(c, r, t, 0.45);
  fx.ring(c, r, t, 0.5);
  for (let i = 0; i < 10; i++) {
    const way = (i / 10) * Math.PI * 2 + rand(0.4),
      end = forward(way, r).add(c).setY(rand(0.2, 2.2));
    fx.fork(mid, end, t, rand(0.2, 0.4));
    fx.sparks(end, t, 6, 7, 0.8);
  }
  fx.bolt(c, 7, t, 0.5, 0.3);
  fx.flash(forward(yaw, 0.8).add(chest(self)), t, 1.6);
  fx.flash(mid, t, 3);
  fx.light(mid, t[1], 80, 0.5);
  sfx.zap(0.45);
  sfx.boom(1.2);
  shake(self, 0.55);
  self.post.kick(0.3, 0.15, t[1]);
  focusOn(self, mid);
  setOff(self, "shock");
}
