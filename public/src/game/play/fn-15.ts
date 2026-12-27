import * as THREE from "three";
import { Foe } from "../foe";
import { SHOT_RADIUS, XRAY_COLORS } from "@/constants";
import type { Drawn } from "@/types";
import { hurtOf, solidOf } from "../bodies";
import { ball } from "../shapes";
import { sfx } from "../audio";
import { clamp, forward } from "../util";
import type { GameHost } from "./host";
import { UP } from "./defs-2";
import { after, as, heroAlive, shake, startClock } from "./fn-3";
import { attackActs } from "./fn-14";
import { chest, run, takeAim } from "./fn-5";
import { drawBow, missile, shoot } from "./fn-10";
import { exposed } from "./fn-7";
import { frozen } from "./fn-19";
import { scheduleHits } from "./fn-4";
import { reach } from "./fn-6";

export function attackNow(self: GameHost) {
  if (
    frozen(self) ||
    self.busy > 0 ||
    !heroAlive(self) ||
    self.ended ||
    self.guardT > 0
  )
    return;
  if (self.sniper?.left === 0) return; // the last shot is still under way
  if (self.def.weapon === "bow") return drawBow(self);
  // the mace chain is three pitch-like throws and a spinning lunge (art/characters/anime_male/combo.py); other weapons swing four times
  const hits = 4;
  const i = self.chainT > 0 ? self.chain % hits : 0,
    last = i === hits - 1;
  self.chain = (i + 1) % hits;
  self.chainT = 0.75;
  const ranged = self.def.ranged,
    t = self.def.tint;
  takeAim(self);
  if (self.hero!.clipName === "Parry") self.hero!.stop(); // a parry's clip gives way
  if (ranged) {
    const dur = last ? 0.46 : 0.26;
    self.busy = dur;
    self.attackLock = dur;
    self.hero!.play(last ? "shootB" : i % 2 ? "shootB" : "shootA", dur + 0.12);
    sfx.shot();
    const n = last ? 3 : 1;
    after(self, 0.06, () => {
      for (let j = 0; j < n; j++) {
        const p = chest(self).add(forward(self.yaw, 0.7)),
          vel = self.aimed
            .clone()
            .sub(p)
            .setLength(30)
            .applyAxisAngle(UP, (j - (n - 1) / 2) * 0.16);
        self.fx.flash(p, t, 0.8);
        shoot(self, {
          mesh: missile(self, "orb", t, last ? 0.42 : 0.3),
          pos: p,
          vel,
          dmg: last ? 60 : 46,
          tint: t,
          burst: last ? 1.8 : 0.9,
          life: 0.8,
          launch: last ? 6 : 0,
          trail: 1,
        });
      }
    });
    return;
  }
  const mace = self.def.weapon === "mace";
  // mace: each throw's clip plays over `len` so the next begins where it landed (0.65 of the clip); `hit` is when the
  // mace lands, `lunge` when the body travels. The fourth, Combo4, swirls the mace through a full circle and lunges into a heavy slam.
  const M = [
    { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0 },
    { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0 },
    { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0 },
    { dur: 0.75, len: 0.95, hit: 0.52, lunge: 0.33 },
  ][i];
  const dur = mace ? M.dur : [0.27, 0.27, 0.3, 0.5][i],
    r = last ? (mace ? 4.4 : 3.7) : 3;
  self.busy = dur;
  self.attackLock = dur;
  const act = attackActs(self)[i],
    len = mace ? M.len : dur + 0.16,
    key = self.hero!.clipOf(act);
  self.hero!.play(act, len);
  self.swingId = ++self.ids;
  as(self, { owner: self.swingId, clock: startClock(self, key, len) }, () => {
    self.landing = null;
    scheduleHits(self, key || `Combo${i + 1}`, len, !last);
    swingAttack(self, i, r, mace ? M : null);
  });
}

export function swingAttack(
  self: GameHost,
  i: number,
  r: number,
  mace: { hit: number; lunge: number } | null,
) {
  const last = i === 3,
    t = self.def.tint;
  sfx.swing(last);
  const ahead = reach(self, mace && last ? 7 : 5.5),
    step =
      ahead < Infinity
        ? clamp(ahead - 1.1, 0, mace && last ? 3.8 : 2.8)
        : mace && last
          ? 1.8
          : 0.8;
  after(self, mace ? mace.lunge : 0, () =>
    run(self, 0.14, (_k, dt) => {
      self.heroPos.add(forward(self.yaw, (step / 0.14) * dt));
    }),
  );
  const hitAt = mace ? mace.hit : last ? 0.17 : 0.08;
  after(self, hitAt, () => {
    self.fx.slash(self.heroPos, self.yaw, t, {
      r,
      tilt: (mace ? [1.45, 1.45, 1.45, 1.55] : [-0.22, 0.28, -0.6, 1.45])[i],
      flip: !mace && i === 1,
      dur: last ? 0.34 : 0.25,
    });
    if (self.def.weapon === "daggers" || self.def.weapon === "chakram")
      self.fx.slash(self.heroPos, self.yaw, t, {
        r: r * 0.85,
        tilt: [0.5, -0.4, 0.6, 1.1][i],
        flip: i !== 1,
        dur: 0.3,
      });
    const heavy = mace && last; // the swirling lunge lands harder and shakes the screen
    if (last) {
      const q = forward(self.yaw, 2.2).add(self.heroPos);
      self.fx.ring(q, heavy ? 3.6 : 2.6, t);
      self.fx.puff(q, heavy ? 10 : 6, 1.3);
      self.fx.decal("crack", q, heavy ? 2.4 : 1.7, t[1], 1.4);
    }
    if (heavy) shake(self, 0.5);
  });
}

export function xrayBodies(self: GameHost): Drawn[] {
  const out: Drawn[] = [],
    body = (kind: Foe["kind"] | "hero", pos: THREE.Vector3, yaw: number) => {
      out.push({ shape: solidOf(kind, pos, yaw), color: XRAY_COLORS.solid });
      if (kind === "hero" && !exposed(self)) return; // an i-frame
      for (const shape of hurtOf(kind, pos, yaw))
        out.push({
          shape,
          color: kind === "hero" ? XRAY_COLORS.hero : XRAY_COLORS.foe,
        });
    };
  if (heroAlive(self)) body("hero", self.heroPos, self.yaw);
  for (const f of self.foes) if (f.alive) body(f.kind, f.pos, f.yaw);
  for (const sh of self.shots)
    out.push({
      shape: ball(sh.pos, sh.hostile ? SHOT_RADIUS.foe : SHOT_RADIUS.hero),
      color: XRAY_COLORS.shot,
    });
  return out;
}
