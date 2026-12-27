import * as THREE from "three";
import type { Step, Tint } from "../types";
import { sfx } from "../audio";
import { TAU, forward, rand, smooth } from "../util";
import type { GameHost } from "./host";
import { after } from "./fn-3";
import { area } from "./fn-7";
import { focusOn, hitstop, run, slowmo } from "./fn-5";
import { inside, spot } from "./fn-6";
import { missile } from "./fn-10";

export function stepHoly4(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1,
    r = s.r ?? 2,
    dur = s.dur ?? 1,
    launch = s.launch ?? 0,
    yaw = self.yaw;
  switch (s.kind) {
    case "pillars": {
      hero.play("over", 0.5);
      sfx.swing(true);
      const len = s.len ?? 14,
        from = H.clone();
      for (let i = 0; i < n; i++)
        after(self, 0.2 + i * 0.07, () => {
          const p = inside(
            self,
            forward(yaw, 2 + (len * i) / n)
              .add(from)
              .setY(0),
          );
          fx.pillar(p, r * 0.5, 7 + i * 0.5, t, 0.6);
          fx.ring(p, r * 1.3, t, 0.4);
          fx.sparks(p.clone().setY(0.4), t, 12, 9, 1.4);
          fx.decal("crack", p, r * 0.8, t[1], 1.6);
          fx.puff(p, 4, 1.4);
          if (i % 3 === 0) fx.light(p, t[1], 22, 0.4);
          sfx.boom(0.4);
          area(self, p, r, s.dmg, { launch, push: 2, tint: t });
        });
      break;
    }
    case "tornado": {
      hero.play("spin", 0.45);
      sfx.swing(true);
      const f = forward(yaw),
        p = f.clone().multiplyScalar(2).add(H).setY(0),
        len = s.len ?? 12;
      let g = 0;
      fx.tornado(() => p, r, 7.5, t, dur + 0.3);
      sfx.beam(dur);
      run(
        self,
        dur,
        (_k, dt) => {
          p.addScaledVector(f, (len / dur) * dt);
          inside(self, p);
          g += dt;
          fx.puff(p, 1, 1.8, 0xc8b898, 5);
          fx.motes(p, t, 1, r, 6);
          for (const o of self.foes) {
            const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
            if (d < r * 2) o.drag(p, 8, dt, d < r * 1.1 ? 2.6 : 0);
          }
          if (g > 0.17) {
            g = 0;
            fx.slash(p, rand(TAU), t, {
              r: r * 1.2,
              whirl: true,
              tilt: rand(-0.3, 0.3),
              y: rand(0.4, 3),
              dur: 0.3,
            });
            area(self, p, r * 1.1, s.dmg, { tint: t, push: 0 });
          }
        },
        () => {
          fx.boom(p, r * 0.8, t);
          sfx.boom(0.8);
          area(self, p, r * 1.4, s.dmg * 2.5, {
            launch,
            push: 6,
            tint: t,
            heavy: true,
          });
        },
      );
      break;
    }
    case "finisher": {
      hero.play("raise", 1.1);
      const c = spot(self, 16),
        kind = s.missile ?? "sword",
        big = kind === "rock" ? 7 : kind === "gear" ? 9 : 13,
        m = missile(self, kind, t, big),
        tip =
          kind === "rock" ? big * 0.3 : kind === "gear" ? big * 0.5 : big * 0.6;
      m.visible = false;
      let struck = false;
      fx.decal("rune", c, r, t[1], 2.2, 0.7);
      fx.decal("rune", c, r * 0.55, t[0], 2.2, -1.4);
      sfx.awaken();
      focusOn(self, c);
      self.shot = c;
      after(self, 2.2, () => {
        self.shot = null;
      });
      run(
        self,
        2.1,
        (k, dt) => {
          const at = k * 2.1;
          if (at < 0.6) {
            fx.gather(new THREE.Vector3(c.x, 3, c.z), t, 4, 9);
            self.post.lines = 0.9;
            return;
          }
          m.visible = true;
          const q = Math.min(1, (at - 0.6) / 0.3);
          m.position.set(c.x, tip + (1 - q * q) * 42, c.z);
          if (kind === "rock" || kind === "gear") {
            if (!struck) m.rotation.x += dt * 6;
          } else m.rotation.x = Math.PI / 2;
          if (!struck)
            for (let i = 0; i < 4; i++)
              fx.glow.emit({
                x: c.x + rand(-1, 1),
                y: m.position.y + rand(5),
                z: c.z + rand(-1, 1),
                vy: 12,
                life: 0.4,
                size: 3,
                sizeEnd: 0.5,
                color: new THREE.Color(t[1]),
                gain: 1.4,
                alpha: 0.6,
              });
          if (q >= 1 && !struck) {
            struck = true;
            for (let i = 0; i < 4; i++)
              fx.bolt(c, 14, t, r * 0.5, rand(0.2, 0.4));
            fx.boom(c, r * 0.6, t);
            fx.boom(c, r * 0.3, t);
            fx.dome(c, r, t, 0.8);
            fx.pillar(c, 3.6, 26, t, 1.2);
            fx.decal("crack", c, r * 1.05, t[1], 4);
            fx.spikes(c, r * 0.85, 26, t, true);
            fx.debris(c, 30, 16);
            fx.ring(c, r * 1.9, t, 1);
            sfx.boom(2.4);
            focusOn(self, new THREE.Vector3(c.x, 1.5, c.z));
            self.post.kick(0.6, 0.85, t[0]);
            self.trauma = 1;
            area(self, c, r, s.dmg, {
              launch: 14,
              push: 8,
              tint: t,
              heavy: true,
            });
            if (!self.ended) slowmo(self, 0.55, 0.22);
            hitstop(self, 0.12);
          }
          if (at > 1.7)
            m.scale.setScalar(big * (1 - smooth(1.7, 2.08, at)) + 0.001);
        },
        () => m.removeFromParent(),
      );
      break;
    }
  }
}
