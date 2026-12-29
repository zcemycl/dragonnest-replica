import * as THREE from "three";
import type { Missile, Tint } from "../types";
import { vfxGeometry } from "../vfx";
import { hud } from "../store";
import { BOW, AIR_RAIN, EAGLE_DIVE } from "@/constants";
import { clamp } from "../util";
import type { GameHost } from "./host";
import { Shot } from "./defs-1";
import { EMBER } from "./defs-2";
import { after } from "./fn-3";
import { attackNow } from "./fn-15";
import { cast } from "./fn-19";
import { doMove } from "./fn-16";
import { inside } from "./fn-6";
import { airMoving } from "./fn-8";
import { soaring } from "./fn-17";
import { takeAim } from "./fn-5";

export function material(self: GameHost, kind: Missile, t: Tint) {
  const glowing =
      kind === "arrow" ||
      kind === "sword" ||
      kind === "lance" ||
      kind === "orb" ||
      kind === "ice",
    key = glowing ? `g${t[1]}` : "solid";
  let m = self.mats.get(key);
  if (!m) {
    m = glowing
      ? new THREE.MeshBasicMaterial({
          vertexColors: true,
          color: new THREE.Color(t[1])
            .lerp(new THREE.Color(0xffffff), 0.22)
            .multiplyScalar(1.5),
          fog: false,
        })
      : new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.5,
          emissive: 0xffffff,
          emissiveIntensity: 0.08,
        });
    self.mats.set(key, m);
  }
  return m;
}

export function missile(self: GameHost, kind: Missile, t: Tint, scale: number) {
  const m = new THREE.Mesh(vfxGeometry(kind), material(self, kind, t));
  m.scale.setScalar(scale);
  m.castShadow = true;
  self.world!.scene.add(m);
  return m;
}

export function shoot(
  self: GameHost,
  s: Partial<Shot> & Pick<Shot, "mesh" | "pos" | "vel" | "dmg" | "tint">,
) {
  self.shots.push({ life: 2, r: 0.5, launch: 0, ...s });
}

export function lobBomb(
  self: GameHost,
  from: THREE.Vector3,
  to: THREE.Vector3,
  dmg: number,
  rock = false,
) {
  const T = 1.05,
    p = from.clone(),
    target = to.clone().setY(0);
  self.fx.warn(target, 1.9, T);
  shoot(self, {
    mesh: rock
      ? missile(self, "rock", EMBER, 0.32)
      : missile(self, "orb", EMBER, 0.34),
    pos: p,
    vel: new THREE.Vector3(
      (target.x - p.x) / T,
      (0 - p.y) / T + 9 * T,
      (target.z - p.z) / T,
    ),
    gravity: 18,
    dmg,
    tint: EMBER,
    hostile: true,
    burst: 1.9,
    life: 3,
    floor: true,
    spin: rock ? 9 : 0,
  });
}

export function dropRock(
  self: GameHost,
  p: THREE.Vector3,
  dmg: number,
  delay: number,
) {
  inside(self, p);
  self.fx.warn(p, 2.2, delay + 0.25);
  after(self, delay - 0.25, () =>
    shoot(self, {
      mesh: missile(self, "rock", EMBER, 1.7),
      pos: p.clone().setY(13),
      vel: new THREE.Vector3(0, -26, 0),
      dmg,
      tint: EMBER,
      hostile: true,
      burst: 2.2,
      life: 3,
      spin: 6,
      floor: true,
      trail: 1,
      stops: true,
    }),
  );
}

export function attack(self: GameHost) {
  const { only } = self.debugTools;
  if (only && !self.sniper) doMove(self, only);
  else attackNow(self);
}

export function press(self: GameHost) {
  if (self.snipeAim) {
    self.snipeAim.fire = true; // the Air Snipe's arrow, before its time is up
    return;
  }
  if (diveOnClick(self) || rainOnDoubleClick(self)) return;
  if (self.dodged && !self.debugTools.only) {
    self.dodged.shot = true;
    return;
  }
  const now = performance.now(),
    gap = (now - self.click.at) / 1000;
  self.click.at = now;
  self.click.pace =
    gap < BOW.shot
      ? clamp((BOW.shot / gap) * 1.15, BOW.pace, BOW.fastest) // a little ahead of the clicks, so none is lost
      : BOW.pace;
  self.queued = true;
}

export function diveOnClick(self: GameHost) {
  const up = self.hero?.clipName === "Jump" || soaring(self) || airMoving(self);
  if (!up || self.heroPos.y <= 0.01) return false;
  const slot = self.def.skills.findIndex((s) => s.anim === EAGLE_DIVE.clip),
    skill = self.def.skills[slot];
  if (!skill || skill.row !== hud.get().page || self.cds[slot] > 0)
    return false;
  self.bow = null;
  self.queued = false;
  cast(self, slot);
  return true;
}

export function rainOnDoubleClick(self: GameHost) {
  const airborne =
    self.hero?.clipName === "Jump" ||
    self.hero?.playing === "dodge" ||
    airMoving(self) ||
    soaring(self);
  if (!airborne || self.heroPos.y <= 0.01) return false;
  const slot = self.def.skills.findIndex((s) => s.anim === AIR_RAIN.clip),
    now = performance.now();
  if (slot < 0 || self.cds[slot] > 0) return false;
  if (now - self.airClick > AIR_RAIN.double * 1000) {
    self.airClick = now; // the first still shoots
    return false;
  }
  self.airClick = 0;
  self.dodged = null; // the first click's Dodge Shot is dropped for the Rain
  cast(self, slot);
  return true;
}

export function shooting(self: GameHost) {
  return !!self.bow && self.bow.t < 1;
}

export function drawBow(self: GameHost) {
  const hero = self.hero!;
  if (shooting(self)) return;
  self.dodged = null;
  takeAim(self);
  if (hero.playing && hero.clipName !== "Jump") hero.stop(); // the tail of a dodge gives way
  self.bow = { t: 0, loosed: false, hold: BOW.hold, since: 0 };
}
