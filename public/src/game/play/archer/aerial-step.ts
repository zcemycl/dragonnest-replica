import { AERIAL_STEP, ARCHER_MOVES } from "@/constants";
import type { ShapeDef } from "@/types";
import { sfx } from "../../audio";
import type { Foe } from "../../foe";
import { cueHit } from "../../hits";
import { interrupt } from "../combat/interrupt";
import { strikeFoe } from "../combat/strike";
import { held } from "../combat/targets";
import { frozen, heroAlive } from "../core/state";
import { as, run, shake, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { clamp } from "../../util";

const floating = (f: Foe) => f.alive && (f.state === "air" || f.pos.y > 0.15);

const treadHit = () => cueHit(ARCHER_MOVES.tread, "tread");

/** The sides of the tread's hit box (m): it also picks which foes she can step on. */
function treadSize(): ShapeDef["size"] {
  const s = treadHit().shape;
  if (s.kind === "box") return s.size;
  const d = s.kind === "floor" ? 1 : 2 * s.size[0];
  return [d, d, d];
}

/** Does the foe's body reach into the step's hit box, centred here? Height is left out of the footprint. */
const inBox = (f: Foe, x: number, z: number) => {
  const [w, , d] = treadSize();
  return (
    Math.abs(f.pos.x - x) <= w / 2 + f.radius &&
    Math.abs(f.pos.z - z) <= d / 2 + f.radius
  );
};

/** The nearest foe off the floor that she can get to. */
function airFoe(self: GameHost) {
  let best: Foe | null = null,
    near = Infinity;
  for (const f of self.foes) {
    if (!floating(f) || !inBox(f, self.heroPos.x, self.heroPos.z)) continue;
    const d = Math.hypot(f.pos.x - self.heroPos.x, f.pos.z - self.heroPos.z);
    if (d < near) [best, near] = [f, d];
  }
  return best;
}

/** Space on its own with a foe in the air: true if it is spent on the step. With a direction it is the handspring's. */
export function askAerialStep(self: GameHost) {
  const stepping = !!self.castId && self.castId === self.stepId;
  if (
    self.def.weapon !== "bow" ||
    held(self) !== null ||
    !self.hero?.hasClip(AERIAL_STEP.clip) ||
    !heroAlive(self) ||
    frozen(self) ||
    self.ended ||
    self.sniper ||
    self.guardT > 0
  )
    return false;
  // one tread at a time: while she is on her way to a head, Space does nothing
  if (stepping && self.rooted) return true;
  // on the floor, another move that has her keeps her; up in the air she steps straight out of it
  const up = self.heroPos.y > 0.01;
  if (!up && !stepping && (self.rooted || (self.airCast && !self.leap)))
    return false;
  const foe = airFoe(self);
  if (!foe) return false;
  aerialStep(self, foe);
  return true;
}

function aerialStep(self: GameHost, foe: Foe) {
  const S = AERIAL_STEP,
    { fx, heroPos: H } = self,
    hero = self.hero!,
    dur = S.leap + S.hop;
  // a dodge, cartwheel or salto left running would take her back to the floor
  self.tasks = self.tasks.filter((t) => t.owner || !t.clock);
  interrupt(self);
  if (H.y <= 0.01) self.stepTop = 0; // a new climb
  const from = H.y,
    // higher than the last tread, however late the press, and no lower than the foe's head
    to = Math.max(
      Math.max(from, self.stepTop) + S.climb,
      foe.pos.y + foe.rig.spec.scale * S.head + S.toe,
    ),
    under = to - foe.rig.spec.scale * S.head - S.toe, // where the foe is when she is on it
    was = foe.pos.clone(),
    dx = foe.pos.x - H.x,
    dz = foe.pos.z - H.z,
    id = ++self.ids,
    // the others floating beside it, and the height each starts from
    beside = self.foes
      .filter(
        (f) =>
          f !== foe &&
          floating(f) &&
          inBox(f, was.x, was.z) &&
          Math.abs(f.pos.y - was.y) <= treadSize()[1] / 2,
      )
      .map((f) => ({ f, y: f.pos.y }));
  self.castId = self.stepId = id;
  self.queued = false;
  self.busy = self.attackLock = S.leap;
  self.rooted = self.airCast = true; // the way and the height are the step's
  self.vy = 0;
  self.rise = null;
  // she faces it, unless it is all but under her already
  if (Math.hypot(dx, dz) > 0.3) self.yaw = self.anchor = Math.atan2(dx, dz);
  self.onInterrupt = [];
  // from one tread to the next the clip stays on, folded to folded; anything else gives way to it
  if (hero.moveKey !== S.clip) hero.stop();
  hero.skill(S.clip, S.hold);
  sfx.dodge();
  fx.puff(H, 4, 1);
  let time = 0,
    trod = false;
  const tread = () => {
    trod = true;
    self.stepTop = H.y;
    // off the head: up and over, gravity has her from here
    self.rooted = self.airCast = false;
    self.vy = S.rise;
    self.castId = 0;
    self.busy = self.attackLock = 0;
    for (const f of [foe, ...beside.map((o) => o.f)]) {
      if (!f.alive) continue;
      f.airT = 0; // its time in the air starts over
      f.vel.y = 0;
      const hit = treadHit(),
        from = H.clone().setY(0),
        { dmg, launch, push, power = 3 } = hit;
      strikeFoe(self, f, dmg, from, launch, push, self.def.tint, power, hit);
    }
    sfx.swing(true);
    fx.ring(H, 1.2, self.def.tint, 0.25);
    fx.puff(H, 8, 1.2);
    shake(self, 0.2);
  };
  // its own task, not the cast's: once off the head she is free, and the next Space or move takes over. It lasts until she is
  // down, holding her folded, so that she never stands on air between two treads
  as(self, { owner: id, clock: startClock(self, S.clip, dur) }, () => {
    run(self, S.hold, (_k, dt) => {
      if (self.stepId !== id) return void (task.t = task.dur); // the next tread's now
      time += dt;
      const k = clamp(time / S.leap),
        f =
          time < S.leap
            ? S.tread * k
            : S.tread + (S.frames - S.tread) * clamp((time - S.leap) / S.hop);
      if (!trod) {
        // she only goes up; the foe comes in under her feet and hangs there
        const ease = k * (2 - k);
        if (foe.alive) {
          foe.pos.set(
            was.x + (H.x - was.x) * ease,
            was.y + (under - was.y) * ease,
            was.z + (H.z - was.z) * ease,
          );
          foe.vel.set(0, 0, 0);
          foe.airT = 0;
        }
        // those beside it rise where they are, to its height; one already higher stays there
        for (const { f, y } of beside) {
          if (!f.alive) continue;
          f.pos.y = y + Math.max(0, under - y) * ease;
          f.vel.set(0, 0, 0);
          f.airT = 0;
        }
        H.y = from + (to - from) * k + S.arc * Math.sin(Math.PI * k);
        if (k >= 1) {
          H.y = to;
          tread();
        }
      }
      if (hero.moveKey !== S.clip) {
        if (trod) task.t = task.dur; // another move has her
        return;
      }
      // just short of the end, or the clip would be over and she would stand
      hero.scrub(Math.min(f, S.frames - 0.25) / S.frames);
      if (trod && H.y <= 0.05 && self.vy <= 0) {
        hero.stop();
        task.t = task.dur;
      }
    });
    const task = self.tasks[self.tasks.length - 1]!;
  });
}
