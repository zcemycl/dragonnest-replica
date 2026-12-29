import * as THREE from "three";
import { SHOT_RADIUS } from "@/constants";
import { sfx } from "../../audio";
import { Foe } from "../../foe";
import { area, reaches } from "./area";
import { foeBlow, reachesHero } from "./defend";
import { hurtHero } from "./hurt";
import { strikeFoe } from "./strike";
import { shake } from "../core/timing";
import type { GameHost } from "../host";
import type { Shot } from "../types";
import { ball } from "../../shapes";
import type { Missile, Tint } from "../../types";
import { rand } from "../../util";
import { vfxGeometry } from "../../vfx";
import { blocked } from "../../world/solids";

export function material(self: GameHost, kind: Missile, t: Tint) {
  const glowing = kind !== "rock",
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
  self.shots.push({ life: 2, r: SHOT_RADIUS.hero, launch: 0, ...s });
}

export function moveShots(self: GameHost, real: number, move: number) {
  const aim = new THREE.Vector3();
  self.shots = self.shots.filter((s) => {
    const dt = s.hostile ? real : move;
    s.life -= dt;
    if (s.gravity) s.vel.y -= s.gravity * dt;
    s.pos.addScaledVector(s.vel, dt);
    if (s.level !== undefined && s.vel.y < 0 && s.pos.y <= s.level) {
      s.pos.y = s.level;
      s.vel.y = 0;
    }
    s.mesh.position.copy(s.pos);
    if (s.spin) {
      s.mesh.rotation.x += s.spin * dt;
      s.mesh.rotation.z += s.spin * 0.6 * dt;
    } else s.mesh.lookAt(aim.copy(s.pos).add(s.vel));
    for (let i = 0; i < (s.trail ?? 0); i++) {
      const back = (dt * i) / s.trail!; // spread over the stretch just flown, so a fast one leaves no gaps
      self.fx.glow.emit({
        x: s.pos.x - s.vel.x * back + rand(-0.1, 0.1),
        y: s.pos.y - s.vel.y * back + rand(-0.1, 0.1),
        z: s.pos.z - s.vel.z * back + rand(-0.1, 0.1),
        life: 0.3,
        size: s.trail! > 1 ? 0.8 : 0.4,
        sizeEnd: 0.05,
        color: new THREE.Color(s.tint[1]),
        gain: 1.3,
        alpha: 0.7,
      });
    }
    let end = s.life <= 0 || (s.pos.y < 0.1 && (s.floor || s.vel.y < 0));
    end ||= blocked(s.pos); // a wall or a trunk takes it
    if (!end && s.hostile)
      end = reachesHero(self, ball(s.pos, SHOT_RADIUS.foe));
    else if (s.pierce) pierceFoes(self, s, s.pierce, dt);
    else if (!end && !s.lob && s.vel.y > -20) {
      const shot = ball(s.pos, SHOT_RADIUS.hero);
      end = self.foes.some((f) => f.alive && reaches(self, shot, f));
    }
    if (!end) return true;
    s.mesh.removeFromParent();
    const p = s.pos.clone().setY(Math.max(0, s.pos.y)),
      r = s.burst ?? 1;
    if (r > 1.6) {
      self.fx.boom(p, r * 0.6, s.tint);
      if (p.y < 0.5) self.fx.decal("crack", p, r * 0.9, s.tint[1], 1.6);
      sfx.boom(r * 0.25, !s.hostile);
      shake(self, 0.12);
    } else self.fx.flash(p, s.tint, 1.2);
    if (s.hostile) {
      if (foeBlow(self, ball(p, r))) hurtHero(self, s.dmg, p, 7, !!s.stops);
    } else if (!s.pierce)
      area(self, p, r, s.dmg, {
        launch: s.launch,
        push: 3,
        tint: s.tint,
        throw: s.throw,
        power: s.power,
      });
    return false;
  });
}

export function pierceFoes(
  self: GameHost,
  s: Shot,
  struck: Set<Foe>,
  dt: number,
) {
  const back = s.vel.clone().multiplyScalar(-dt),
    n = Math.max(1, Math.ceil(back.length() / s.r)),
    from = s.pos.clone().add(back);
  for (let i = 0; i < n; i++) {
    const at = ball(s.pos.clone().addScaledVector(back, i / n), s.r);
    for (const f of self.foes)
      if (f.alive && !struck.has(f) && reaches(self, at, f)) {
        struck.add(f);
        strikeFoe(self, f, s.dmg, from, s.launch, 3, s.tint, s.power, s.throw);
        sfx.hit();
      }
  }
}
