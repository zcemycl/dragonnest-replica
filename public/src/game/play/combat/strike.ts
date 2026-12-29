import * as THREE from "three";
import { XRAY_COLORS } from "@/constants";
import { sfx } from "../../audio";
import { hurtOf } from "../../bodies";
import { throwOf } from "../../effects";
import { Shape } from "../../particles/types";
import { Foe, type Reaction } from "../../foe";
import { afflict } from "./debuffs";
import { felled } from "./hurt";
import { POP_ROWS } from "../constants";
import { hitstop, shake as shakeHero } from "../core/timing";
import type { GameHost } from "../host";
import type { Pop } from "../types";
import type { Tint } from "../../types";
import { rand } from "../../util";

export function powerOf(
  _self: GameHost,
  launch: number,
  push: number,
): 1 | 2 | 3 {
  return launch >= 9 || push >= 8 ? 3 : launch > 2 || push >= 5 ? 2 : 1;
}

export function popRow(self: GameHost, f: Foe) {
  const was = self.popped.get(f),
    row = was && self.time - was.at < POP_ROWS.gap ? was.row + 1 : 0;
  self.popped.set(f, { at: self.time, row });
  return row % POP_ROWS.max;
}

export function strikeFoe(
  self: GameHost,
  f: Foe,
  dmg: number,
  from: THREE.Vector3,
  launch: number,
  push: number,
  tint: Tint,
  power = powerOf(self, launch, push),
  thrown = throwOf(launch, push),
): Reaction {
  for (const shape of hurtOf(f.kind, f.pos, f.yaw))
    self.debugTools.xray.flash(shape, XRAY_COLORS.struck, 0.3);
  if (self.quiet) return "armor";
  const crit = Math.random() < 0.24,
    faint = thrown.debuff === "faint",
    rolled = Math.round(dmg * rand(0.9, 1.12) * (crit ? 1.8 : 1)),
    // a blow that faints does not kill
    d = faint ? Math.min(rolled, Math.max(0, Math.ceil(f.hp) - 1)) : rolled,
    wasAlive = f.alive;
  const re = f.hit(d, f.pos.x - from.x, f.pos.z - from.z, thrown, power);
  if (thrown.debuff) afflict(self, f, thrown.debuff);
  const c = f.center();
  // one that faints lands at the heel as a point, not as the slash of the rest
  if (faint) pinpoint(self, tint, 1);
  else
    self.fx.hit(
      c
        .clone()
        .add(
          new THREE.Vector3(rand(-0.3, 0.3), rand(-0.2, 0.4), rand(-0.3, 0.3)),
        ),
      tint,
      f.heavy ? 1.3 : 0.9,
    );
  const row = popRow(self, f);
  self.pops.push({
    p: c.clone().setY(c.y + 0.6),
    t: 0,
    text: String(d),
    crit,
    hostile: false,
    dx: (row % 2 ? 1 : -1) * rand(8, 22),
    row,
  });
  if (self.pops.length > 70) self.pops.shift();
  react(self, f, re, c, tint, power);
  self.combo++;
  self.comboT = 3.2;
  self.best = Math.max(self.best, self.combo);
  self.damage += d;
  if (wasAlive && !f.alive) {
    self.kills++;
    if (f.kind === "boss") felled(self, f);
  }
  return re;
}

/** The heel's impact: a hot point and a small star of light bursting out of it. */
export function pinpoint(self: GameHost, tint: Tint, size: number) {
  const p = self.hero!.nodeWorld("J_Bip_R_Foot", new THREE.Vector3());
  if (!p) return;
  const at = { x: p.x, y: p.y, z: p.z },
    { glow, c } = self.fx;
  glow.emit({
    ...at,
    life: 0.16,
    size: 0.7 * size,
    sizeEnd: 0.1,
    color: c.set(tint[0]),
    gain: 3,
    shape: Shape.Glow,
  });
  glow.emit({
    ...at,
    life: 0.22,
    size: 0.3 * size,
    sizeEnd: 1.6 * size,
    color: c.set(tint[1]),
    gain: 1.8,
    shape: Shape.Burst,
  });
}

export function react(
  self: GameHost,
  f: Foe,
  re: Reaction,
  c: THREE.Vector3,
  tint: Tint,
  power: number,
) {
  const fx = self.fx,
    w = f.weight,
    tag = (text: string, color: Pop["color"], gap = 0) => {
      if (gap && self.time - (self.tagT.get(f) ?? -9) < gap) return;
      self.tagT.set(f, self.time);
      self.pops.push({
        p: c.clone().setY(c.y + 1.1),
        t: 0,
        text,
        crit: false,
        hostile: false,
        dx: 0,
        color,
      });
    };
  const steel: Tint = [0xffffff, 0xd8dce8, 0x6a7080],
    amber: Tint = [0xfff0c0, 0xff9a2a, 0xa03a08];
  switch (re) {
    case "armor":
      fx.sparks(c, steel, power === 1 ? 6 : 12, 6, 0.4);
      sfx.clank();
      feel(
        self,
        power === 1 ? 0.016 : power === 2 ? 0.045 : 0.07,
        power === 1 ? 0.04 : 0.2,
      );
      tag(w === "boss" ? "Unstoppable" : "Armor", "steel", 1.6);
      break;
    case "flinch":
      feel(self, 0.03, 0.08);
      break;
    case "juggle":
      fx.sparks(c, tint, 5, 4, 0.8);
      feel(self, 0.045, 0.1);
      break;
    case "stagger":
      fx.burst(c, f.radius * 1.4, amber, 0.25);
      fx.sparks(c, amber, 14, 7, 0.6);
      sfx.hit(true);
      feel(self, 0.08, 0.3);
      tag("Stagger!", "amber");
      break;
    case "launch":
      if (w === "big") {
        fx.burst(c, f.radius * 1.6, amber, 0.3);
        fx.ring(f.pos, f.radius * 2.4, tint, 0.4);
        sfx.hit(true);
        feel(self, 0.1, 0.4);
        tag("Launch!", "gold");
      } else feel(self, 0.055, 0.18);
      break;
    case "knockdown":
      fx.burst(c, f.radius * 1.5, amber, 0.3);
      fx.puff(f.pos, 10, 2.2);
      fx.decal("crack", f.pos, f.radius * 2, tint[1], 1.4);
      sfx.hit(true);
      feel(self, 0.1, 0.45);
      tag("Down!", "gold");
      break;
    case "kill":
      feel(self, w === "small" ? 0.05 : 0.12, w === "small" ? 0.15 : 0.5);
      break;
  }
}

export function feel(self: GameHost, stop: number, shake: number) {
  hitstop(self, stop);
  shakeHero(self, shake);
}
