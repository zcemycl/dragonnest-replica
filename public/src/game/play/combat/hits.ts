import * as THREE from "three";
import { CLIP_FPS, HEAVY_HIT_DMG } from "@/constants";
import type { Hit, Landing, Shape, Solid } from "@/types";
import { sfx } from "../../audio";
import type { Grip } from "../../carried";
import { clipFrames } from "../../debug";
import { trailFlight } from "../../flight";
import { covered, floorSize } from "../../floor";
import { Foe } from "../../foe";
import { hitsInPlay, onWeapon } from "../../hits";
import { pressIn, reaches, shown, strike } from "./area";
import { flying, hitFrom, hitShape, keepStriking } from "./follow";
import { react } from "./strike";
import { landingAt } from "./targets";
import { heroAlive } from "../core/state";
import { after, as, run, shake } from "../core/timing";
import type { GameHost } from "../host";
import type { Blow, Go } from "../types";
import { middle } from "../../shapes";
import { openZone, tintOf } from "../../zone";

export function laidFrom(self: GameHost, h: Hit) {
  return h.fly ? flying(self, h).end : hitFrom(self, h.on).p;
}

export function launch(self: GameHost, h: Hit, go: Go) {
  const { fx } = self,
    shot = flying(self, h),
    { land, way } = h.fly!,
    tint = h.look ? tintOf(h.look, self.def.tint) : self.def.tint,
    seen = new Set<Foe>(),
    r =
      shot.shape.kind === "round" ? shot.shape.r : shot.shape.half.length() / 2;
  const touches = (s: Solid) =>
    self.foes.some((f) => f.alive && !seen.has(f) && reaches(self, s, f));
  const strikes = (s: Solid) =>
    strike(self, s, h.dmg, { ...blowOfHit(self, h, shot.behind), seen });
  run(self, go.span(h.f, h.to ?? h.f), (k) => {
    if (shot.over) return;
    shot.to(k, touches, strikes);
    if (way) shown(self, shot.shape, 0.05, h.type);
    if (!shot.over) {
      if (h.look) trailFlight(fx, h.look, tint, shot.at, r);
      return;
    }
    const area = shot.area();
    if (h.look) fx.flash(shot.at, tint, seen.size || land ? 1.6 : 0.8);
    if (!land || !area) return;
    // whoever stopped it has been struck; one that goes through lands as a blow of its own
    landArea(self, h, land, area, go, h.fly!.pierce ? new Set() : seen);
  });
}

export function landArea(
  self: GameHost,
  h: Hit,
  { shape, tick, inside }: Landing,
  area: Shape,
  go: Go,
  seen: Set<Foe>,
) {
  const hit: Hit = {
    ...h,
    fly: undefined,
    to: undefined,
    shape,
    tick,
    inside,
  };
  if (h.look) {
    const r = Math.sqrt(floorSize(covered(area)) / Math.PI);
    self.fx.boom(middle(area).setY(0), r * 0.55, tintOf(h.look, self.def.tint));
    sfx.boom(Math.min(1, r * 0.25));
    shake(self, Math.min(0.4, r * 0.1));
  }
  if (tick) return keepStriking(self, hit, tick, go, area, seen);
  if (h.look)
    openZone(self.fx, hit, () => area, self.def.tint, 0.35).step(0.3, []);
  self.due.push({ hit, go, seen, at: area });
}

export function blowOfHit(self: GameHost, h: Hit, from: THREE.Vector3): Blow {
  return {
    type: h.type,
    throw: h,
    power: h.power ?? 3,
    life: h.tick?.every ?? (h.to ? 0.04 : 0.45),
    tint: self.def.tint,
    heavy: h.heavy ?? (h.effect === "blow" || h.dmg >= HEAVY_HIT_DMG),
    from,
  };
}

export function landHits(self: GameHost) {
  for (const { hit: h, go, seen, at } of self.due.splice(0)) {
    if (!heroAlive(self) || !self.world) continue;
    if (h.fly) {
      as(self, go.origin, () => launch(self, h, go));
      continue;
    }
    const before = seen.size,
      shape = at ?? hitShape(self, h);
    const away = at || h.on === "spot" ? middle(shape) : self.heroPos.clone(),
      swung = h.type === "physical" && onWeapon(h) && !h.to && !h.tick;
    strike(self, shape, h.dmg, {
      ...blowOfHit(self, h, away),
      follow: swung ? go.touched : undefined,
      seen,
      grip:
        h.carry !== undefined
          ? { hit: h, secs: h.tick?.secs ?? go.span(h.f, h.carry) }
          : at && h.effect === "stagger"
            ? "keep"
            : undefined,
    });
    if (seen.size === before) continue;
    if (go.each) [...seen].slice(before).forEach(go.each);
    if (go.press) pressIn(self);
    go.press = false;
  }
}

export function scheduleHits(
  self: GameHost,
  key: string,
  len: number | null,
  press = false,
) {
  const hits = hitsInPlay(key).filter((h) => !h.cue), // the move's code fires those
    n = clipFrames(key);
  self.go = null;
  self.falls = new Map(
    hits
      .filter((h) => h.fly && h.on === "spot")
      .map((h) => [h, landingAt(self, h.fly!.reach)]),
  );
  if (!hits.length) return;
  const [fall] = self.falls.values();
  if (fall && self.landing) self.landing = fall.clone(); // what the skill draws comes down with it
  const go: Go = {
    left: [...hits].sort((a, b) => a.f - b.f),
    touched: new Set(),
    origin: { owner: 0, clock: self.clock },
    span: (a, b) => ((b - a) / n) * (len ?? n / CLIP_FPS),
    press,
  };
  self.go = go;
  const land = (hit: Hit) => {
    go.left = go.left.filter((h) => h !== hit);
    const { f, to = f, tick } = hit,
      seen = new Set<Foe>();
    if (tick) return keepStriking(self, hit, tick, go);
    if (hit.fly) return void self.due.push({ hit, go, seen });
    const area = hitShape(self, hit),
      secs = go.span(f, to);
    if (hit.look)
      openZone(
        self.fx,
        hit,
        () => area,
        self.def.tint,
        Math.max(0.35, secs),
      ).step(0.3, []);
    if (to > f) run(self, secs, () => self.due.push({ hit, go, seen }));
    else self.due.push({ hit, go, seen });
  };
  let held = hits.filter((h) => h.carry !== undefined && !h.tick);
  const until = (h: Hit) => Math.max(h.carry!, h.to ?? h.f) / n;
  if (len === null)
    run(
      self,
      self.busy,
      () => {
        const at = self.hero!.currentAt;
        held.filter((h) => until(h) <= at).forEach((h) => letGo(self, h));
        held = held.filter((h) => until(h) > at);
        go.left.filter((h) => h.f / n <= at).forEach(land);
      },
      () => held.forEach((h) => letGo(self, h)),
    );
  else {
    for (const h of hits) after(self, (h.f / n) * len, () => land(h));
    for (const h of held) after(self, until(h) * len, () => letGo(self, h));
  }
}

/** Lets go of those held, each taking the hit's effect. */
export function letGo(self: GameHost, hit: Hit, grip: Grip = hit) {
  const { x, z } = self.heroPos,
    power = hit.power ?? 3;
  for (const f of self.carried.release(grip)) {
    if (self.quiet || hit.effect === "stagger") continue;
    const re = f.hit(0, f.pos.x - x, f.pos.z - z, hit, power);
    react(self, f, re, f.center(), self.def.tint, power);
  }
}
