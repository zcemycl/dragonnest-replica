import * as THREE from "three";
import { ARCHER_MOVES, GRAVITY, RISING_SPIN } from "@/constants";
import { sfx } from "../../audio";
import { Foe } from "../../foe";
import { cueHit } from "../../hits";
import { strikeHit } from "../combat/cue";
import { faintNext } from "../cleric/kicks";
import { takeOff, touchDown } from "../core/air";
import { run } from "../core/timing";
import type { GameHost } from "../host";
import { cast } from "../moves/cast";
import { lay } from "../../shapes";
import { hud } from "../../store";
import type { Step, Tint } from "../../types";
import { clamp } from "../../util";

export function risingSpin(self: GameHost, _s: Step, t: Tint) {
  const R = RISING_SPIN,
    { fx, heroPos: H } = self,
    hero = self.hero!,
    foe = spinTarget(self),
    from = H.y,
    spins = R.turns * R.turn,
    high = from + R.turns * R.step,
    // from the top she falls as anything does, however high that is
    fall = Math.sqrt((2 * high) / GRAVITY),
    whole = R.crouch + spins + fall + R.land - 0.05;
  if (foe) self.yaw = Math.atan2(foe.pos.x - H.x, foe.pos.z - H.z);
  let time = 0,
    spun = -R.crouch,
    turned = 0,
    next = 0;
  const id = self.castId;
  self.soarId = id;
  takeOff(self);
  sfx.swing(true);
  fx.puff(H, 6, 1.2);
  ["J_Bip_L_Foot", "J_Bip_R_Foot"].forEach((bone, side) => {
    const foot = new THREE.Vector3();
    fx.ribbon(
      () =>
        self.castId === id && time > R.crouch && time < R.crouch + spins
          ? hero.nodeWorld(bone, foot)
          : null,
      t,
      R.crouch + spins,
      side * Math.PI,
    );
  });
  run(
    self,
    whole,
    (_k, dt) => {
      time += dt;
      spun = time - R.crouch;
      let frame: number;
      if (spun < 0) frame = R.off * (time / R.crouch);
      else if (spun < spins) {
        H.y = from + R.step * (spun / R.turn);
        frame = R.off + (R.top - R.off) * (spun / spins);
        if (spun >= turned * R.turn) {
          turned++;
          sfx.swing(true);
          fx.ring(H, 1.2, t, 0.3, 0);
        }
      } else {
        const down = spun - spins,
          k = clamp(down / fall);
        H.y = high * (1 - k * k);
        frame =
          down < fall
            ? R.top + (R.touch - R.top) * k
            : R.touch + (R.frames - R.touch) * ((down - fall) / R.land);
      }
      hero.scrub(Math.min(frame, R.frames - 0.01) / R.frames);
      const spin = cueHit(ARCHER_MOVES.spin, "spin");
      while (time >= next * spin.tick!.every && spun < spins + R.trail) {
        next++;
        // a column from the floor up to her: the foe coming up below is still struck
        const under = H.clone().setY(0),
          column = lay(spin.shape, H, self.yaw);
        if (column.kind === "round") {
          const low = column.a.y < column.b.y ? column.a : column.b;
          low.y = Math.min(low.y, 0);
        }
        strikeHit(self, spin, under, { tint: t }, column);
      }
    },
    () => {
      touchDown(self);
      fx.puff(H, 6, 1.2);
      hero.scrub(1);
    },
  );
}

export function spinTarget(self: GameHost) {
  const H = self.heroPos;
  let best: Foe | null = null,
    near: number = RISING_SPIN.near;
  for (const f of self.foes) {
    if (!f.alive) continue;
    const gap = Math.hypot(f.pos.x - H.x, f.pos.z - H.z) - f.radius,
      open =
        f.state === "stagger" ||
        (f.state === "air" &&
          Math.hypot(f.vel.x, f.vel.z) < RISING_SPIN.thrown);
    if (open && gap <= near) {
      best = f;
      near = gap;
    }
  }
  return best;
}

export function askSpin(self: GameHost) {
  const slot = self.def.skills.findIndex((k) => k.anim === RISING_SPIN.clip),
    skill = self.def.skills[slot];
  if (!skill || skill.row !== hud.get().page || self.cds[slot] > 0)
    return false;
  if (self.rooted || faintNext(self) || !spinTarget(self)) return false;
  self.snipe = self.leap = self.dodged = self.bow = null;
  self.queued = false;
  cast(self, slot);
  return true;
}
