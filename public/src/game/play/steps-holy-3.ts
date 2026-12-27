import * as THREE from "three";
import type { Step, Tint } from "../types";
import { Foe } from "../foe";
import { ARENA_RADIUS } from "../world";
import { pillar } from "../shapes";
import { sfx } from "../audio";
import { TAU, forward, rand, smooth, wrapAngle } from "../util";
import type { GameHost } from "./host";
import { after, shake } from "./fn-3";
import { area, reaches, shown } from "./fn-7";
import { chest, focusOn, hitstop, run } from "./fn-5";
import { inside, spot, strikeFoe } from "./fn-6";
import { missile, shoot } from "./fn-10";

export function stepHoly3(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1,
    r = s.r ?? 2,
    launch = s.launch ?? 0,
    yaw = self.yaw;
  switch (s.kind) {
    case "volley":
      hero.play("channel", 0.25 + n * 0.035);
      for (let i = 0; i < n; i++)
        after(self, i * 0.035, () => {
          // Lobbed so they rain down round the aimed spot.
          const p = chest(self).add(forward(yaw + rand(-1.1, 1.1), 0.5)),
            a = rand(TAU),
            d = 2.6 * Math.sqrt(Math.random()),
            q = spot(self, 17).add(
              new THREE.Vector3(Math.sin(a) * d, 0.1, Math.cos(a) * d),
            ),
            T = 0.5 + p.distanceTo(q) / 30 + rand(0.15),
            vel = q.sub(p).multiplyScalar(1 / T);
          vel.y += 7 * T;
          sfx.shot();
          shoot(self, {
            mesh: missile(
              self,
              s.missile ?? "orb",
              t,
              s.missile === "arrow" ? 1.2 : 0.85,
            ),
            pos: p,
            vel,
            dmg: s.dmg,
            tint: t,
            burst: s.missile === "rocket" ? 2 : 1.2,
            launch: 4,
            life: 2.2,
            trail: s.missile === "rocket" ? 2 : 1,
            gravity: 14,
            floor: true,
          });
        });
      break;
    case "roller": {
      hero.play("raise", 0.5);
      const len = s.len ?? 20,
        f = forward(yaw),
        p = f.clone().multiplyScalar(1.5).add(H),
        m = missile(self, s.missile ?? "gear", t, r),
        hit = new Map<Foe, number>(),
        T = 1.5;
      let age = 0;
      m.rotation.y = yaw;
      fx.boom(p, 1.8, t);
      run(
        self,
        T,
        (k, dt) => {
          age += dt;
          p.addScaledVector(f, (len / T) * dt);
          const lim = Math.hypot(p.x, p.z);
          if (lim > ARENA_RADIUS) {
            p.multiplyScalar(ARENA_RADIUS / lim);
          }
          m.position.set(
            p.x,
            r *
              (s.missile === "duck"
                ? 0.52 + Math.abs(Math.sin(age * 12)) * 0.16
                : 0.55),
            p.z,
          );
          if (s.missile === "gear") {
            m.rotation.set(age * 11, yaw, 0, "YXZ");
          } else
            m.rotation.set(
              Math.sin(age * 12) * 0.12,
              yaw,
              Math.sin(age * 9) * 0.1,
              "YXZ",
            );
          m.scale.setScalar(r * smooth(0, 0.08, k));
          fx.dashDust(p, yaw, t);
          if (Math.random() < 0.5) fx.puff(p, 2, 1.8);
          const roll = shown(self, pillar(p, r * 0.75));
          for (const o of self.foes)
            if (
              o.alive &&
              reaches(self, roll, o) &&
              age - (hit.get(o) ?? -1) > 0.3
            ) {
              hit.set(o, age);
              strikeFoe(self, o, s.dmg, p, launch, 8, t);
              sfx.hit(true);
              shake(self, 0.15);
              hitstop(self, 0.025);
            }
        },
        () => {
          m.removeFromParent();
          fx.boom(p, r, t);
          fx.debris(p, 10, 9, 0x8a7a60);
          sfx.boom(1);
          shake(self, 0.4);
          area(self, p, r * 1.5, s.dmg, {
            launch: 9,
            push: 5,
            tint: t,
            heavy: true,
          });
        },
      );
      break;
    }
    case "flurry": {
      const seen = new Set<Foe>(),
        start = H.clone(); // only foes in the aimed direction
      for (let i = 0; i < n; i++)
        after(self, i * 0.115, () => {
          fx.ghost(hero.root, t, 0.6);
          const near = self.foes.filter(
            (f) =>
              f.alive &&
              Math.hypot(f.pos.x - start.x, f.pos.z - start.z) < 15 &&
              Math.abs(
                wrapAngle(
                  Math.atan2(f.pos.x - start.x, f.pos.z - start.z) - yaw,
                ),
              ) < 0.8,
          );
          let pool = near.filter((f) => !seen.has(f));
          if (!pool.length) {
            seen.clear();
            pool = near;
          }
          const foe = pool[(Math.random() * pool.length) | 0],
            old = H.clone(),
            a = rand(TAU);
          if (foe) {
            seen.add(foe);
            H.set(
              foe.pos.x + Math.sin(a) * (foe.radius + 1),
              Math.max(0, foe.pos.y * 0.8),
              foe.pos.z + Math.cos(a) * (foe.radius + 1),
            );
            self.yaw = a + Math.PI;
          } else {
            H.add(forward(yaw + rand(-1.4, 1.4), 2.6));
            self.yaw = a;
          }
          inside(self, H);
          self.airCast = true;
          hero.play(i % 2 ? "swingB" : "swingA", 0.2);
          hero.root.rotation.y = self.yaw;
          const way = H.clone().sub(old);
          fx.trail(
            old.setY(0),
            Math.atan2(way.x, way.z),
            way.length(),
            1.1,
            t,
            0.45,
          );
          const c = foe ? foe.pos : H;
          for (let j = 0; j < 2; j++)
            fx.slash(c, rand(TAU), t, {
              r: rand(2.4, 3.6),
              tilt: rand(-1.5, 1.5),
              dur: 0.3,
              flip: j > 0,
            });
          sfx.swing();
          area(self, c.clone(), 2.2, s.dmg, { launch: 3.5, push: 1, tint: t });
          focusOn(self, chest(self));
          self.post.kick(0.09);
        });
      after(self, n * 0.115 + 0.05, () => {
        self.airCast = false;
        fx.ring(H, 3.4, t);
      });
      break;
    }
  }
}
