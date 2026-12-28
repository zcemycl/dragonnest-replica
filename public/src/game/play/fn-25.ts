import * as THREE from "three";
import { Foe } from "../foe";
import { SHOT_RADIUS } from "@/constants";
import { ball } from "../shapes";
import { sfx } from "../audio";
import { clamp, damp, rand } from "../util";
import type { GameHost } from "./host";
import { blocked } from "../world/solids";
import { Shot } from "./defs-1";
import { CAM_AIR, CUT_IN, TILT } from "./defs-2";
import { view } from "./fn-5";
import { area, foeBlow, reaches, reachesHero } from "./fn-7";
import { hurtHero } from "./fn-9";
import { shake } from "./fn-3";
import { strikeFoe, turnView } from "./fn-6";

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
      sfx.boom(r * 0.25);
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
    n = Math.max(1, Math.ceil(back.length() / SHOT_RADIUS.hero)),
    from = s.pos.clone().add(back);
  for (let i = 0; i < n; i++) {
    const at = ball(
      s.pos.clone().addScaledVector(back, i / n),
      SHOT_RADIUS.hero,
    );
    for (const f of self.foes)
      if (f.alive && !struck.has(f) && reaches(self, at, f)) {
        struck.add(f);
        strikeFoe(self, f, s.dmg, from, s.launch, 3, s.tint, s.power, s.throw);
        sfx.hit();
      }
  }
}

export function moveCamera(self: GameHost, dt: number) {
  if (self.keys.has("KeyQ")) turnView(self, dt * 2.2);
  if (self.keys.has("KeyE")) turnView(self, -dt * 2.2);
  self.camPitch += clamp(
    self.tilt - self.camPitch,
    -TILT.max * dt,
    TILT.max * dt,
  );
  const H = self.heroPos,
    big = self.dimT > 0 && self.cut <= 0,
    high = Math.max(0, H.y - CAM_AIR.from);
  self.camDist = damp(
    self.camDist,
    (big ? 7.5 : self.foes.some((f) => f.kind === "boss") ? 6.2 : 4.8) *
      self.zoom +
      Math.min(CAM_AIR.most, high * CAM_AIR.back),
    3,
    dt,
  );
  self.trauma = Math.max(0, self.trauma - dt * 1.9);
  if (self.cut > 0) {
    // close-up that swings round the caster
    const k = 1 - self.cut / CUT_IN,
      a = self.yaw + 0.75 - k * 0.6,
      d = 2.5 + k * 0.8;
    self.camPos.set(
      H.x + Math.sin(a) * d,
      H.y + 0.5 + k * 0.25,
      H.z + Math.cos(a) * d,
    );
    self.look.copy(self.camAt.set(H.x, H.y + 1.05, H.z));
  } else {
    const c0 = self.shot,
      gap = c0 ? Math.hypot(c0.x - H.x, c0.z - H.z) : 0,
      m = c0 ? 0.55 : 0;
    if (c0) self.camDist = damp(self.camDist, 11 + gap * 0.3, 5, dt);
    self.camAt.x = damp(
      self.camAt.x,
      c0 ? H.x + (c0.x - H.x) * m : H.x,
      10,
      dt,
    );
    self.camAt.z = damp(
      self.camAt.z,
      c0 ? H.z + (c0.z - H.z) * m : H.z,
      10,
      dt,
    );
    self.camAt.y = damp(
      self.camAt.y,
      H.y * 0.6 + high * 0.4 + (c0 ? 3.2 : big ? 1.75 : 1.45),
      8,
      dt,
    );
    self.wide = damp(self.wide, c0 ? 1 : 0, 6, dt);
    const { eye, dir } = view(self);
    self.camPos.lerp(eye, 1 - Math.exp(-(self.time < 1.2 ? 4 : 22) * dt));
    self.look.copy(self.camPos).addScaledVector(dir, 10); // look along the aim, so the crosshair never lies
  }
  const s = self.trauma * self.trauma * 0.42;
  self.camera.position
    .copy(self.camPos)
    .add(new THREE.Vector3(rand(-s, s), rand(-s, s), rand(-s, s)));
  self.camera.lookAt(self.look);
  self.camera.rotateZ(rand(-s, s) * 0.08);
  const fov = 58 + self.post.blur * 22;
  if (Math.abs(fov - self.camera.fov) > 0.05) {
    self.camera.fov = fov;
    self.camera.updateProjectionMatrix();
  }
  if (self.post.blur < 0.03) self.center.set(0.5, 0.5);
}
