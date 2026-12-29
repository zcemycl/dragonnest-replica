import * as THREE from "three";
import { ZONE_PACE, ZONE_PULL } from "@/constants";
import type { Throw, ZoneEffect } from "@/types";
import { sfx } from "../audio";
import { Foe } from "./Foe";
import { Reaction, AIR_MAX, WEIGHT, State } from "./helpers";

export function alive(self: Foe) {
  return self.state !== "dead";
}

export function heavy(self: Foe) {
  return self.kind === "brute" || self.kind === "boss";
}

export function weight(self: Foe) {
  return WEIGHT[self.kind];
}

export function attacking(self: Foe) {
  return (
    self.state === "windup" ||
    self.state === "strike" ||
    self.state === "charge"
  );
}

export function center(self: Foe, out = new THREE.Vector3()) {
  return out.copy(self.pos).setY(self.pos.y + self.rig.spec.scale * 0.85);
}

export function go(self: Foe, s: State) {
  self.state = s;
  self.t = 0;
}

export function stand(self: Foe, at = self.spot, yaw = self.yaw) {
  self.spot.copy(at).setY(0);
  self.pos.copy(self.spot);
  self.vel.set(0, 0, 0);
  self.yaw = yaw;
  self.rise.set(0, 0, 0);
  self.landed = true;
  self.held = false;
  self.spellT = 0;
  self.debuffs = {};
  self.rig.body.rotation.z = 0;
  self.rig.glow.uShock.value = 0;
  self.go("move");
  self.rig.stop();
  self.rig.update(1 / 60, 0);
  self.sync();
}

export function carriable(self: Foe, power: number) {
  return (
    self.alive &&
    (self.weight === "small" || (self.weight === "big" && power >= 3))
  );
}

export function hold(self: Foe, on: boolean, secs = 0) {
  self.held = on;
  self.vel.set(0, 0, 0);
  self.rise.set(0, 0, 0);
  if (!self.alive) return;
  if (!on && self.pos.y > 0.15) return self.fly(self.vel);
  self.go("stagger");
  if (on) self.rig.play("hurt", Math.max(0.45, secs), true);
}

export function suffer(
  self: Foe,
  effect: ZoneEffect,
  middle: THREE.Vector3,
  dt: number,
) {
  if (!self.alive || self.held) return;
  if (effect === "pull") self.drag(middle, ZONE_PULL, dt);
  self.spell = effect;
  self.spellT = 0.1;
}

export function pace(self: Foe) {
  if (self.spellT <= 0 || !self.spell) return 1;
  if (!["move", "windup", "strike", "charge", "stagger"].includes(self.state))
    return 1;
  const k = ZONE_PACE[self.spell];
  return self.kind === "boss" ? (1 + k) / 2 : k;
}

export function fly(self: Foe, v: THREE.Vector3) {
  self.vel.copy(v);
  self.rise.set(0, 0, 0);
  self.go("air");
  self.airT = 0;
  self.landed = false;
  self.rig.play("air", 1.1, true);
}

export function hit(
  self: Foe,
  dmg: number,
  dx: number,
  dz: number,
  { effect, launch, push, lift }: Throw,
  power: 1 | 2 | 3 = 1,
): Reaction {
  if (!self.alive) return "armor";
  const w = self.weight,
    l = Math.hypot(dx, dz) || 1,
    glow = self.rig.glow.uFlash;
  if (!self.immortal) self.hp -= dmg;
  self.hpShown = 3;
  if (self.hp <= 0) {
    // only small foes are thrown by the killing blow; a big one is lifted by a crushing one; a boss just falls
    const p = w !== "small" ? 0 : effect === "blow" ? push : 2,
      up =
        w === "boss"
          ? 0
          : w === "big"
            ? power >= 3
              ? Math.max(6, launch) * 0.6
              : 2
            : Math.max(6, launch);
    self.go("dead");
    self.held = self.landed = false;
    self.vel.set((dx / l) * p, up, (dz / l) * p);
    glow.value = 0.5;
    self.rig.play(w === "boss" ? "down" : "air", 1.1, true);
    sfx.foe(self.kind, "die");
    return "kill";
  }
  if (dmg > 0) sfx.foe(self.kind, "hurt");
  const airborne = self.pos.y > 0.15 || self.state === "air";
  if (w === "boss" || (w === "big" && power === 1 && !airborne)) {
    glow.value = 0.12;
    return "armor";
  } // shrugs it off and keeps coming
  const big = w === "big",
    away = push * (big ? 0.35 : 1),
    up = big ? Math.max(5, launch * 0.6) : launch,
    v = new THREE.Vector3((dx / l) * away, up, (dz / l) * away);
  if (effect === "blow" && (!big || power >= 3)) {
    glow.value = 0.45;
    if (!big) {
      self.fly(v);
      return "launch";
    }
    self.vel.set(v.x, 0, v.z);
    self.go("down");
    self.rig.play("down", 1, true);
    return "knockdown";
  }
  if (airborne) {
    // juggled: each hit pops it up again where it hangs, until AIR_MAX seconds are up and it must come down
    self.vel.x = v.x;
    self.vel.z = v.z;
    if (self.airT < AIR_MAX)
      self.vel.y = Math.max(
        self.vel.y,
        effect === "float" ? up : 0,
        big ? 3.4 : 4.6,
      );
    self.rig.play("air", 1.1, true);
    glow.value = 0.35;
    return "juggle";
  }
  const floats = effect === "float" && (!big || power >= 3 || !!lift);
  if (!floats && (self.state === "down" || self.state === "rise")) {
    glow.value = 0.28; // on the floor: only a lifting blow picks it up again
    return "flinch";
  }
  // a second blow while it reels keeps the lift the first one gave it
  const reeling = self.state === "stagger" && self.rise.y > 0;
  if (floats) self.rise.copy(v);
  self.vel.x = floats ? 0 : v.x;
  self.vel.z = floats ? 0 : v.z;
  if (!reeling) self.go("stagger");
  self.rig.play("hurt", big ? 0.7 : 0.45);
  glow.value = big ? 0.45 : 0.28;
  return floats ? "launch" : big ? "stagger" : "flinch";
}
