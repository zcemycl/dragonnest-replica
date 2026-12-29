import * as THREE from "three";
import type { Game } from "../game";
import { blowOf, stopsHim } from "../bodies";
import { sfx } from "../audio";
import { ARENA_RADIUS } from "../world";
import { TAU, forward, rand } from "../util";
import { Foe } from "./Foe";
import { STATS } from "./helpers";

export function keepIn(self: Foe) {
  const r = Math.hypot(self.pos.x, self.pos.z),
    lim = ARENA_RADIUS - self.radius;
  if (r <= lim) return;
  self.pos.x *= lim / r;
  self.pos.z *= lim / r;
}

export function pickWander(self: Foe, dist: number) {
  const w = self.wander,
    r = Math.random(),
    close = dist < 6,
    side = Math.random() < 0.5 ? -1 : 1;
  const set = (mode: typeof w.mode, k: number, a: number, t: number) => {
    w.mode = mode;
    w.k = k;
    w.a = a;
    w.t = t;
  };
  if (r < (close ? 0.1 : 0.18))
    set("pause", 0, 0, rand(0.35, 0.8)); // freeze and watch
  else if (r < (close ? 0.35 : 0.55))
    set("creep", 0.38, side * rand(0.35, 0.85), rand(0.7, 1.5)); // sneak in at an angle
  else if (r < (close ? 0.5 : 0.75))
    set("side", 0.5, side * rand(1.1, 1.5), rand(0.35, 0.7)); // slip sideways
  else set("dart", 1, side * rand(0, 0.3), rand(0.5, 1.1)); // scramble in
}

export function rested(self: Foe, k = 1) {
  const r = STATS[self.kind].rest;
  self.rest = rand(r[0], r[1]) * k;
  self.go("move");
  self.rig.stop();
}

export function begin(self: Foe, g: Game, dist: number) {
  self.go("windup");
  self.move = "slam";
  if (self.kind === "boss") {
    const low = self.hp / self.maxHp;
    const quota = low < 0.3 ? 2 : low < 0.62 ? 1 : 0;
    if (self.adds < quota) {
      self.adds++;
      g.summonAdds(5);
    }
    self.move =
      dist > 8
        ? Math.random() < 0.6
          ? "charge"
          : "rocks"
        : Math.random() < 0.6
          ? "slam"
          : Math.random() < 0.5
            ? "rocks"
            : "charge";
    if (self.move === "slam" && dist > 6.5) self.move = "charge";
  }
  // a big one bellows before every attack; a goblin only sometimes
  if (self.move === "rocks" || self.move === "charge")
    sfx.foe(self.kind, "skill");
  else if (self.heavy)
    sfx.foe(self.kind, Math.random() < 0.5 ? "skill" : "yell");
  else if (Math.random() < 0.5) sfx.foe(self.kind, "yell");
  self.yaw = Math.atan2(g.heroPos.x - self.pos.x, g.heroPos.z - self.pos.z);
  self.rig.play("windup", self.heavy ? 0.95 : 0.55, true);
  if (self.move === "charge") g.fx.warnLane(self.pos, self.yaw, 3.4, 17, 1.05);
  else if (self.heavy && self.move !== "rocks") {
    const r = self.kind === "boss" ? 5 : 2.7,
      p = forward(self.yaw, self.kind === "boss" ? 3.4 : 2).add(self.pos);
    g.fx.warn(p, r, self.kind === "boss" ? 1.15 : 1.05);
  } else
    g.fx.flash(
      self.center().setY(self.pos.y + 1.6),
      [0xffffff, 0xff4020, 0x800000],
      0.5,
    );
}

export function strike(self: Foe, g: Game) {
  const S = STATS[self.kind],
    dmg = S.dmg * self.power;
  if (self.kind === "thrower") {
    const r = self.rig.spec.release,
      from =
        (r && self.rig.nodeWorld(r.node, new THREE.Vector3())) ||
        self.center().add(forward(self.yaw, 0.4));
    g.lobBomb(from, g.heroPos, dmg, !!r);
    return;
  }
  if (self.move === "rocks") {
    for (let i = 0; i < 7; i++) {
      const a = rand(TAU),
        d = i ? rand(1.5, 8) : 0;
      g.dropRock(
        new THREE.Vector3(
          g.heroPos.x + Math.sin(a) * d,
          0,
          g.heroPos.z + Math.cos(a) * d,
        ),
        dmg * 0.6,
        1 + i * 0.1,
      );
    }
    g.shake(0.3);
    return;
  }
  if (self.heavy) {
    const boss = self.kind === "boss",
      r = boss ? 5 : 2.7,
      p = forward(self.yaw, boss ? 3.4 : 2).add(self.pos),
      blow = blowOf(self.kind, "slam", self.pos, self.yaw);
    g.fx.boom(p, boss ? 3.2 : 1.7, [0xffe8c8, 0xe89048, 0x703810]);
    g.fx.decal("crack", p, r, 0xff7a30, 2.4);
    g.fx.debris(p, boss ? 14 : 7, boss ? 11 : 8);
    g.shake(boss ? 0.7 : 0.35);
    sfx.boom(boss ? 1.5 : 0.7, false);
    if (blow && g.foeBlow(blow))
      g.hurtHero(dmg, self.pos, boss ? 12 : 8, stopsHim(self.kind, "slam"));
    return;
  }
  g.fx.slash(self.pos, self.yaw, [0xfff0e0, 0xd8a070, 0x603020], {
    r: 1.7,
    tilt: 1.2,
    dur: 0.2,
    y: 0.8,
  });
  const blow = blowOf(self.kind, "slash", self.pos, self.yaw);
  if (blow && g.foeBlow(blow))
    g.hurtHero(dmg, self.pos, 5, stopsHim(self.kind, "slash"));
}

export function sync(self: Foe) {
  self.rig.root.position.copy(self.pos);
  self.rig.root.rotation.y = self.yaw;
}
