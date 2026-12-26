import * as THREE from "three";
import { ZONE_PACE, ZONE_PULL } from "@/constants";
import type { Throw, ZoneEffect } from "@/types";
import type { FoeKind } from "./models";
import type { RigSpec } from "./models";
import type { Game } from "./game";
import { blowOf, stopsHim } from "./bodies";
import { Rig } from "./rig";
import { sfx } from "./audio";
import { ARENA_RADIUS } from "./world";
import { TAU, dampAngle, forward, rand } from "./util";

/**
 * How much a foe gives under a blow. small: every effect works on it. big: shrugs off light hits, reels from hard ones; only
 * crushing ones lift it or knock it down. boss: nothing moves it.
 */
export type Weight = "small" | "big" | "boss";
export type Reaction =
  "flinch" | "launch" | "juggle" | "stagger" | "knockdown" | "armor" | "kill";
/** A foe can be kept up for AIR_MAX s; a floating blow makes it reel for FLOAT_DELAY s before it goes up. */
const AIR_MAX = 2.4,
  FLOAT_DELAY = 0.14;
const WEIGHT: Record<FoeKind, Weight> = {
  grunt: "small",
  thrower: "small",
  brute: "big",
  boss: "boss",
};
/**
 * Bodies are solid (their shapes: BODIES). When two touch they part by mass: the hero (HERO_MASS) walks small foes aside and
 * they jostle him; a big foe or the boss doesn't give to him at all.
 */
export const HERO_MASS = 1;
const MASS: Record<FoeKind, number> = {
  grunt: 0.35,
  thrower: 0.3,
  brute: Infinity,
  boss: Infinity,
};

type State =
  | "enter"
  | "move"
  | "windup"
  | "strike"
  | "charge"
  | "air"
  | "down"
  | "rise"
  | "stagger"
  | "dead";

const STATS: Record<
  FoeKind,
  {
    hp: number;
    speed: number;
    range: number;
    dmg: number;
    radius: number;
    rest: [number, number];
  }
> = {
  grunt: {
    hp: 270,
    speed: 3.5,
    range: 1.75,
    dmg: 55,
    radius: 0.4,
    rest: [1.4, 3],
  },
  thrower: {
    hp: 190,
    speed: 3,
    range: 11,
    dmg: 70,
    radius: 0.4,
    rest: [2.6, 4.5],
  },
  brute: {
    hp: 1250,
    speed: 2.5,
    range: 2.9,
    dmg: 120,
    radius: 0.85,
    rest: [1.6, 2.8],
  },
  boss: {
    hp: 12500,
    speed: 3,
    range: 4.6,
    dmg: 170,
    radius: 1.75,
    rest: [1, 2],
  },
};

export class Foe {
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  readonly rig: Rig;
  readonly radius: number;
  readonly mass: number;
  readonly maxHp: number;
  hp: number;
  /** Debug mode: blows land and it reacts, but its health never goes down. */
  immortal = false;
  /** Debug mode: it stands where it landed, never walking or attacking, but still takes the hits and their reactions. */
  still = false;
  /** Held in front of the hero: it reels, and goes where he puts it (see Carried). */
  held = false;
  /** What the floor area it stands in does to it, and for how much longer. */
  private spell: ZoneEffect | null = null;
  private spellT = 0;
  private readonly spot = new THREE.Vector3();
  state: State = "enter";
  gone = false;
  yaw = 0;
  hpShown = 0;
  private t = 0;
  private rest = rand(0.4, 2);
  private strafe = Math.random() < 0.5 ? -1 : 1;
  /** How a small foe is closing in right now: creeping off the line, sidestepping, frozen, or darting (see pickWander). */
  private readonly wander = {
    mode: "dart" as "pause" | "creep" | "side" | "dart",
    k: 1,
    a: 0,
    t: 0,
  };
  private readonly was = new THREE.Vector3();
  private readonly steps = { x: 0, z: 1, turn: 0, look: 0 };
  private move: "slam" | "charge" | "rocks" = "slam";
  private landed = true;
  /** The speeds a floating blow sends it up with once it has reeled. */
  private readonly rise = new THREE.Vector3();
  private airT = 0;
  private swung = false;
  private adds = 0;

  constructor(
    readonly kind: FoeKind,
    spec: RigSpec,
    at: THREE.Vector3,
    readonly power: number,
    hpMul = 1,
  ) {
    this.rig = new Rig(spec);
    this.radius = STATS[kind].radius;
    this.mass = MASS[kind];
    this.maxHp = this.hp = STATS[kind].hp * power * hpMul;
    this.pos.copy(at);
    this.yaw = Math.atan2(-at.x, -at.z);
    const f = forward(this.yaw, rand(5, 8));
    this.vel.set(f.x, rand(6, 9), f.z); // leap in from the edge
    if (kind === "boss") {
      this.vel.set(f.x * 1.1, 13, f.z * 1.1);
      this.pos.y = 5;
    }
    this.rig.play("leap", 1.1);
    this.sync();
  }
  get alive() {
    return this.state !== "dead";
  }
  get heavy() {
    return this.kind === "brute" || this.kind === "boss";
  }
  get weight() {
    return WEIGHT[this.kind];
  }
  get attacking() {
    return (
      this.state === "windup" ||
      this.state === "strike" ||
      this.state === "charge"
    );
  }
  /** Chest height, where hits land. */
  center(out = new THREE.Vector3()) {
    return out.copy(this.pos).setY(this.pos.y + this.rig.spec.scale * 0.85);
  }

  private go(s: State) {
    this.state = s;
    this.t = 0;
  }

  /** Debug mode: stand here as a target; stand() with no place puts it back on its feet where it last stood. */
  stand(at = this.spot, yaw = this.yaw) {
    this.spot.copy(at).setY(0);
    this.pos.copy(this.spot);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.rise.set(0, 0, 0);
    this.landed = true;
    this.held = false;
    this.spellT = 0;
    this.go("move");
    this.rig.stop();
    this.rig.update(1 / 60, 0);
    this.sync();
  }

  /** Whether a hit of this power can carry it along: small foes always, big ones only a crushing hit, the boss never. */
  carriable(power: number) {
    return (
      this.alive &&
      (this.weight === "small" || (this.weight === "big" && power >= 3))
    );
  }
  hold(on: boolean, secs = 0) {
    this.held = on;
    this.vel.set(0, 0, 0);
    this.rise.set(0, 0, 0);
    if (!this.alive) return;
    if (!on && this.pos.y > 0.15) return this.fly(this.vel);
    this.go("stagger");
    if (on) this.rig.play("hurt", Math.max(0.45, secs), true);
  }

  /** One step in a floor area; it wears off a moment after the last. */
  suffer(effect: ZoneEffect, middle: THREE.Vector3, dt: number) {
    if (!this.alive || this.held) return;
    if (effect === "pull") this.drag(middle, ZONE_PULL, dt);
    this.spell = effect;
    this.spellT = 0.1;
  }
  /** How fast it acts now: 1 unless the area it stands in slows it. The boss shrugs off half. */
  private get pace() {
    if (this.spellT <= 0 || !this.spell) return 1;
    if (!["move", "windup", "strike", "charge", "stagger"].includes(this.state))
      return 1;
    const k = ZONE_PACE[this.spell];
    return this.kind === "boss" ? (1 + k) / 2 : k;
  }

  /** Off the ground at this speed. */
  private fly(v: THREE.Vector3) {
    this.vel.copy(v);
    this.rise.set(0, 0, 0);
    this.go("air");
    this.airT = 0;
    this.landed = false;
    this.rig.play("air", 1.1, true);
  }

  /** dx, dz: the way it is pushed; power: 1 light, 2 hard, 3 crushing. Returns what the blow did, for the hit feedback. */
  hit(
    dmg: number,
    dx: number,
    dz: number,
    { effect, launch, push, lift }: Throw,
    power: 1 | 2 | 3 = 1,
  ): Reaction {
    if (!this.alive) return "armor";
    const w = this.weight,
      l = Math.hypot(dx, dz) || 1,
      glow = this.rig.glow.uFlash;
    if (!this.immortal) this.hp -= dmg;
    this.hpShown = 3;
    if (this.hp <= 0) {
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
      this.go("dead");
      this.held = this.landed = false;
      this.vel.set((dx / l) * p, up, (dz / l) * p);
      glow.value = 0.5;
      this.rig.play(w === "boss" ? "down" : "air", 1.1, true);
      return "kill";
    }
    const airborne = this.pos.y > 0.15 || this.state === "air";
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
        this.fly(v);
        return "launch";
      }
      this.vel.set(v.x, 0, v.z);
      this.go("down");
      this.rig.play("down", 1, true);
      return "knockdown";
    }
    if (airborne) {
      // juggled: each hit pops it up again where it hangs, until AIR_MAX seconds are up and it must come down
      this.vel.x = v.x;
      this.vel.z = v.z;
      if (this.airT < AIR_MAX)
        this.vel.y = Math.max(
          this.vel.y,
          effect === "float" ? up : 0,
          big ? 3.4 : 4.6,
        );
      this.rig.play("air", 1.1, true);
      glow.value = 0.35;
      return "juggle";
    }
    const floats = effect === "float" && (!big || power >= 3 || !!lift);
    if (!floats && (this.state === "down" || this.state === "rise")) {
      glow.value = 0.28; // on the floor: only a lifting blow picks it up again
      return "flinch";
    }
    // a second blow while it reels keeps the lift the first one gave it
    const reeling = this.state === "stagger" && this.rise.y > 0;
    if (floats) this.rise.copy(v);
    this.vel.x = floats ? 0 : v.x;
    this.vel.z = floats ? 0 : v.z;
    if (!reeling) this.go("stagger");
    this.rig.play("hurt", big ? 0.7 : 0.45);
    glow.value = big ? 0.45 : 0.28;
    return floats ? "launch" : big ? "stagger" : "flinch";
  }

  /** Gravity wells and tornadoes tug foes without counting as a hit. */
  drag(to: THREE.Vector3, force: number, dt: number, lift = 0) {
    if (!this.alive || this.kind === "boss") return;
    const k = this.heavy ? 0.45 : 1,
      dx = to.x - this.pos.x,
      dz = to.z - this.pos.z,
      d = Math.hypot(dx, dz) || 1;
    const s = Math.min(force * k * dt, d);
    this.pos.x += (dx / d) * s + (-dz / d) * s * 0.5;
    this.pos.z += (dz / d) * s + (dx / d) * s * 0.5;
    if (lift && !this.heavy) {
      if (this.state !== "air") {
        this.go("air");
        this.rig.play("air", 1.4, true);
      }
      this.landed = false;
      this.vel.set(0, (lift - this.pos.y) * 4, 0);
    }
  }

  update(real: number, g: Game) {
    this.hpShown -= real;
    this.spellT -= real;
    if (this.held) {
      this.keepIn();
      this.rig.update(real, 0, this.pos.y);
      this.sync();
      return;
    }
    const dt = real * this.pace;
    this.rig.glow.uFlash.value *= Math.exp(-14 * (real - dt)); // the flash of a hit goes out at its own pace
    this.t += dt;
    const S = STATS[this.kind],
      h = g.heroPos,
      dx = h.x - this.pos.x,
      dz = h.z - this.pos.z,
      dist = Math.hypot(dx, dz),
      face = Math.atan2(dx, dz);
    let speed = 0;
    this.was.copy(this.pos);
    const turn = (r: number) => {
      this.yaw = dampAngle(this.yaw, face, r, dt);
    };
    switch (this.state) {
      case "enter":
        if (this.pos.y <= 0 && this.t > 0.2) {
          this.go("move");
          this.rig.stop();
          g.fx.puff(this.pos, this.heavy ? 12 : 4, this.heavy ? 2.4 : 1.1);
          if (this.kind === "boss") {
            g.fx.boom(this.pos, 4, [0xffe0c0, 0xd08040, 0x603010]);
            g.fx.decal("crack", this.pos, 5, 0xff8040, 3);
            g.shake(0.9);
            sfx.boom(2);
            sfx.roar();
            this.rig.play("roar", 1.4);
            this.rest = 1.6;
          }
        }
        break;
      case "move": {
        if (this.still) break;
        turn(7);
        this.rest -= dt;
        const near = this.kind === "thrower" ? dist < 6 : dist < S.range * 0.8;
        if (dist > S.range) speed = S.speed;
        else if (near && this.kind === "thrower") speed = -S.speed * 0.8;
        if (
          this.rest <= 0 &&
          g.heroAlive &&
          (this.kind === "boss" || (dist < S.range + 0.2 && g.mayAttack(this)))
        ) {
          this.begin(g, dist);
          break;
        }
        const circling =
          this.rest > 0 && dist < S.range + 2.5 && this.kind !== "boss";
        // Small foes never march straight in: they creep at an angle, sidestep, freeze and dart, so each one comes its own way.
        let heading = this.yaw;
        if (!this.heavy && !circling && speed >= 0) {
          const w = this.wander;
          if ((w.t -= dt) <= 0) this.pickWander(dist);
          if (speed > 0) {
            speed *= w.k;
            heading += w.a;
          } else if (w.mode === "side") {
            speed = S.speed * 0.45;
            heading += w.a;
          } // a thrower in range shuffles sideways now and then
        }
        const f = forward(heading, speed * dt);
        this.pos.add(f);
        if (circling) {
          this.pos.x += Math.cos(this.yaw) * this.strafe * 1.2 * dt;
          this.pos.z -= Math.sin(this.yaw) * this.strafe * 1.2 * dt;
          speed = Math.max(Math.abs(speed), 1.3);
          if (Math.random() < dt * 0.4) this.strafe *= -1;
        }
        break;
      }
      case "windup": {
        const dur =
          this.kind === "boss" ? 1.05 : this.kind === "brute" ? 0.95 : 0.6;
        if (this.t < dur * 0.4) turn(5);
        if (this.t >= dur) {
          this.go(this.move === "charge" ? "charge" : "strike");
          this.swung = false;
          this.rig.play(
            this.move === "charge"
              ? "charge"
              : this.kind === "thrower"
                ? "throw"
                : this.move === "rocks"
                  ? "roar"
                  : "smash",
            this.move === "charge" ? 0.8 : this.move === "rocks" ? 1.1 : 0.55,
          );
          if (this.move !== "rocks") sfx.swing(this.heavy);
        }
        break;
      }
      case "strike":
        if (
          !this.swung &&
          this.t >
            (this.kind === "thrower"
              ? (this.rig.spec.release?.at ?? 0.55) * 0.55
              : 0.1)
        ) {
          this.swung = true;
          this.strike(g);
        }
        if (this.t > (this.move === "rocks" ? 1.1 : this.heavy ? 0.9 : 0.6))
          this.rested();
        break;
      case "charge": {
        const f = forward(this.yaw, 21 * dt);
        this.pos.add(f);
        if (Math.random() < 0.6) g.fx.puff(this.pos, 2, 2);
        const blow = blowOf(this.kind, "charge", this.pos, this.yaw);
        if (!this.swung && blow && g.foeBlow(blow, 0.06)) {
          this.swung = true;
          g.hurtHero(
            S.dmg * this.power,
            this.pos,
            13,
            stopsHim(this.kind, "charge"),
          );
        }
        if (this.t > 0.8) {
          g.shake(0.4);
          this.rested();
        }
        break;
      }
      case "air":
      case "dead":
        if (this.pos.y <= 0 && this.vel.y <= 0 && !this.landed) {
          this.landed = true;
          g.fx.puff(this.pos, this.heavy ? 9 : 4, this.heavy ? 2 : 1);
          this.vel.multiplyScalar(0.3);
          if (this.alive) {
            this.go("down");
          }
          this.rig.play("down", 1, true);
        }
        if (
          !this.alive &&
          this.t > (this.kind === "boss" ? 2.4 : 1.15) &&
          !this.gone
        ) {
          this.gone = true;
          const c = this.center();
          g.fx.motes(
            c.setY(0.2),
            [0xffffff, 0xc09aff, 0x6030c0],
            this.heavy ? 44 : 14,
            this.radius * 1.6,
            3,
          );
          g.fx.puff(this.pos, this.heavy ? 9 : 3, 1.3, 0x6a5a80);
        }
        break;
      case "down":
        if (this.t > (this.heavy ? 0.9 : 0.75)) {
          this.go("rise");
          this.rig.play("rise", this.rig.spec.riseTime ?? 0.5);
        }
        break;
      case "rise":
        if (this.t > (this.rig.spec.riseTime ?? 0.5)) this.rested();
        break;
      case "stagger":
        if (this.rise.y && this.t > FLOAT_DELAY) this.fly(this.rise);
        else if (this.t > (this.weight === "big" ? 0.7 : 0.45))
          this.rested(0.5);
        break;
    }
    const airborne = this.pos.y > 0 || this.vel.y > 0;
    // juggled foes hang: lighter gravity and some air drag while alive and floating, so hits can keep them up
    const floating = this.alive && this.state === "air";
    if (airborne) {
      this.vel.y -= (floating ? 15 : 22) * real;
      if (floating) {
        const k = Math.exp(-1.6 * real);
        this.vel.x *= k;
        this.vel.z *= k;
      }
    }
    if (floating) this.airT += real;
    this.pos.addScaledVector(this.vel, real);
    if (this.pos.y <= 0) {
      this.pos.y = 0;
      if (this.vel.y < 0) this.vel.y = 0;
      const k = Math.exp(-7 * real);
      this.vel.x *= k;
      this.vel.z *= k;
    }
    if (this.state !== "enter") this.keepIn();
    if (this.spellT > 0) this.rig.glow.uRim.value.setRGB(0.25, 0.7, 1.3);
    else if (this.attacking) this.rig.glow.uRim.value.setRGB(1.1, 0.16, 0.06);
    else this.rig.glow.uRim.value.setRGB(0.2, 0.2, 0.24);
    // which way it is stepping, in its own terms (x to its left, z ahead), from where its feet took it this frame
    if (this.state === "move" && speed) {
      const mx = this.pos.x - this.was.x,
        mz = this.pos.z - this.was.z,
        m = Math.hypot(mx, mz) || 1,
        c = Math.cos(this.yaw),
        s = Math.sin(this.yaw);
      this.steps.x = (mx * c - mz * s) / m;
      this.steps.z = (mx * s + mz * c) / m;
    } else {
      this.steps.x = 0;
      this.steps.z = 1;
    }
    this.rig.update(dt, Math.abs(speed), this.pos.y, this.steps);
    this.sync();
  }

  private keepIn() {
    const r = Math.hypot(this.pos.x, this.pos.z),
      lim = ARENA_RADIUS - this.radius;
    if (r <= lim) return;
    this.pos.x *= lim / r;
    this.pos.z *= lim / r;
  }

  /** Next way of closing in, held for a moment. Close to the hero it darts more and dawdles less. */
  private pickWander(dist: number) {
    const w = this.wander,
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

  private rested(k = 1) {
    const r = STATS[this.kind].rest;
    this.rest = rand(r[0], r[1]) * k;
    this.go("move");
    this.rig.stop();
  }

  private begin(g: Game, dist: number) {
    this.go("windup");
    this.move = "slam";
    if (this.kind === "boss") {
      const low = this.hp / this.maxHp;
      const quota = low < 0.3 ? 2 : low < 0.62 ? 1 : 0;
      if (this.adds < quota) {
        this.adds++;
        g.summonAdds(5);
      }
      this.move =
        dist > 8
          ? Math.random() < 0.6
            ? "charge"
            : "rocks"
          : Math.random() < 0.6
            ? "slam"
            : Math.random() < 0.5
              ? "rocks"
              : "charge";
      if (this.move === "slam" && dist > 6.5) this.move = "charge";
    }
    this.yaw = Math.atan2(g.heroPos.x - this.pos.x, g.heroPos.z - this.pos.z);
    this.rig.play("windup", this.heavy ? 0.95 : 0.55, true);
    if (this.move === "charge")
      g.fx.warnLane(this.pos, this.yaw, 3.4, 17, 1.05);
    else if (this.move === "rocks") sfx.roar();
    else if (this.heavy) {
      const r = this.kind === "boss" ? 5 : 2.7,
        p = forward(this.yaw, this.kind === "boss" ? 3.4 : 2).add(this.pos);
      g.fx.warn(p, r, this.kind === "boss" ? 1.15 : 1.05);
    } else
      g.fx.flash(
        this.center().setY(this.pos.y + 1.6),
        [0xffffff, 0xff4020, 0x800000],
        0.5,
      );
  }

  private strike(g: Game) {
    const S = STATS[this.kind],
      dmg = S.dmg * this.power;
    if (this.kind === "thrower") {
      const r = this.rig.spec.release,
        from =
          (r && this.rig.nodeWorld(r.node, new THREE.Vector3())) ||
          this.center().add(forward(this.yaw, 0.4));
      g.lobBomb(from, g.heroPos, dmg, !!r);
      return;
    }
    if (this.move === "rocks") {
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
    if (this.heavy) {
      const boss = this.kind === "boss",
        r = boss ? 5 : 2.7,
        p = forward(this.yaw, boss ? 3.4 : 2).add(this.pos),
        blow = blowOf(this.kind, "slam", this.pos, this.yaw);
      g.fx.boom(p, boss ? 3.2 : 1.7, [0xffe8c8, 0xe89048, 0x703810]);
      g.fx.decal("crack", p, r, 0xff7a30, 2.4);
      g.fx.debris(p, boss ? 14 : 7, boss ? 11 : 8);
      g.shake(boss ? 0.7 : 0.35);
      sfx.boom(boss ? 1.5 : 0.7);
      if (blow && g.foeBlow(blow))
        g.hurtHero(dmg, this.pos, boss ? 12 : 8, stopsHim(this.kind, "slam"));
      return;
    }
    g.fx.slash(this.pos, this.yaw, [0xfff0e0, 0xd8a070, 0x603020], {
      r: 1.7,
      tilt: 1.2,
      dur: 0.2,
      y: 0.8,
    });
    const blow = blowOf(this.kind, "slash", this.pos, this.yaw);
    if (blow && g.foeBlow(blow))
      g.hurtHero(dmg, this.pos, 5, stopsHim(this.kind, "slash"));
  }

  private sync() {
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.y = this.yaw;
  }
}
