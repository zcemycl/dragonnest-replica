import * as THREE from "three";
import { FLIGHT } from "@/constants";
import type { Hit, Shape, Solid, ZoneLook } from "@/types";
import type { Fx } from "./fx";
import { onWeapon } from "./hits";
import { Shape as Dot } from "./particles";
import { lay, middle, moved } from "./shapes";
import type { Tint } from "./types";
import { forward, lerp, rand } from "./util";
import { ARENA_RADIUS } from "./world";
import { blocked } from "./world/solids";
import { tintOf } from "./zone";

/** How deep a projectile goes into what stops it: half its width, so a small one strikes one foe and a big one all round it. */
const depth = (s: Solid) =>
  s.kind === "round" ? s.r : Math.min(s.half.x, s.half.z);

/** A projectile under way: the fight and X-ray both fly it, so it goes and stops alike in them. */
export class Flying {
  /** Where it lands on the ground, if nothing stops it. */
  readonly end: THREE.Vector3;
  /** Its middle now, and its shape there. */
  readonly at: THREE.Vector3;
  shape: Solid;
  over = false;
  private readonly from: THREE.Vector3;
  private readonly ahead: THREE.Vector3;
  /** To his right. */
  private readonly side: THREE.Vector3;
  private readonly yaw: number;
  private readonly far: number;
  /** Metres it still goes into the foe that stops it. */
  private left: number | null = null;

  /** aimed: where it lands, for one that is aimed or falls from the sky; any other lands its reach ahead. */
  constructor(
    private readonly h: Hit,
    private readonly start: Solid,
    by: { pos: THREE.Vector3; yaw: number },
    private readonly aimed: THREE.Vector3 | null,
  ) {
    const { reach, arc } = h.fly!,
      way = aimed?.clone().sub(by.pos).setY(0),
      yaw = way && way.length() > 0.1 ? Math.atan2(way.x, way.z) : by.yaw;
    this.yaw = this.sky ? by.yaw : yaw;
    this.ahead = forward(yaw);
    this.side = new THREE.Vector3(-this.ahead.z, 0, this.ahead.x);
    const right = h.shape.kind === "floor" ? 0 : h.shape.at[0];
    this.end = (
      aimed?.clone() ??
      by.pos
        .clone()
        .addScaledVector(
          this.ahead,
          typeof reach === "number" ? reach : reach[1],
        )
        .addScaledVector(this.side, right)
    ).setY(0);
    this.from = this.sky ? this.end.clone().setY(arc) : middle(start);
    this.far = this.sky
      ? arc
      : Math.max(0.1, this.end.clone().sub(this.from).dot(this.ahead));
    this.at = this.from.clone();
    this.shape = this.placed();
  }
  private get sky() {
    return this.h.on === "spot";
  }
  private placed() {
    return moved(this.start, this.at.clone().sub(middle(this.start)));
  }
  /** Where it is after k (0-1) of its way. From a weapon it soon comes onto his aim. */
  private path(k: number) {
    const { from, end, ahead, side, h } = this,
      { way, arc } = h.fly!;
    if (this.sky) return from.clone().lerp(end, k);
    const d = this.far * k,
      late = Math.exp(-d / FLIGHT.settle),
      off = end.clone().sub(from).dot(side),
      p = from
        .clone()
        .addScaledVector(ahead, d)
        .addScaledVector(side, off * (1 - late)),
      up = h.shape.kind === "floor" ? 0 : h.shape.at[1];
    p.y =
      way && !arc && !this.aimed
        ? lerp(onWeapon(h) ? FLIGHT.chest + up : from.y, from.y, late)
        : from.y * (1 - k) + 4 * arc * k * (1 - k);
    return p;
  }
  /**
   * Flies on to k (0-1) of its way in small steps. touches: whether its shape is on a foe it has not struck yet;
   * strikes: its shape where it does. It is over once it lands, is stopped, or leaves the arena.
   */
  to(k: number, touches: (s: Solid) => boolean, strikes: (s: Solid) => void) {
    const { way, pierce } = this.h.fly!,
      was = this.at.clone(),
      to = this.path(k),
      n = Math.max(1, Math.ceil(to.distanceTo(was) / FLIGHT.step)),
      each = to.distanceTo(was) / n;
    for (let i = 1; i <= n && !this.over; i++) {
      this.at.lerpVectors(was, to, i / n);
      this.shape = this.placed();
      this.over =
        (k >= 1 && i === n) || Math.hypot(this.at.x, this.at.z) > ARENA_RADIUS;
      // cover stops what flies along the ground, not what drops from the sky
      if (!this.sky && blocked(this.at)) this.over = true;
      if (!way) continue;
      if (this.left !== null) this.left -= each;
      else if (touches(this.shape)) {
        if (pierce) strikes(this.shape);
        else this.left = depth(this.start);
      }
      if (this.left === null || (this.left > 0 && !this.over)) continue;
      strikes(this.shape);
      this.over = true;
    }
  }
  /** What it strikes on the ground where it is, or would where it lands. */
  area(at = this.at): Shape | null {
    const { land } = this.h.fly!;
    return land ? lay(land.shape, at.clone().setY(0), this.yaw) : null;
  }
  /** Far behind it, so what it strikes is pushed along its way; out of the sky, away from where it lands. */
  get behind() {
    return this.sky
      ? this.end.clone()
      : this.at.clone().addScaledVector(this.ahead, -30);
  }
}

/**
 * Its way for X-ray, drawn up to what stops it, with where it is after k of it, and the area it strikes. fill: what
 * strikes on the frame shown.
 */
export function flightGhosts(
  make: () => Flying,
  { way }: NonNullable<Hit["fly"]>,
  k: number,
  touches: (s: Solid) => boolean,
): { shape: Shape; fill?: boolean }[] {
  const now = make(),
    all = make(),
    out: { shape: Shape; fill?: boolean }[] = [],
    apart = 1;
  if (k > 0) now.to(k, touches, () => {});
  if (k < 1 || way) out.push({ shape: now.shape, fill: way });
  let last = all.at.clone();
  for (let i = 1; i <= 60 && !all.over; i++) {
    all.to(i / 60, touches, () => {});
    if (all.at.distanceTo(last) < apart && !all.over) continue;
    out.push({ shape: all.shape });
    last = all.at.clone();
  }
  const area = all.area();
  if (area) out.push({ shape: area, fill: !way || k >= 1 });
  return out;
}

/** One step of a projectile's light: its core and what it leaves behind. */
export function trailFlight(
  fx: Fx,
  look: ZoneLook,
  own: Tint,
  p: THREE.Vector3,
  r: number,
) {
  const t = tintOf(look, own),
    size = Math.max(0.5, r * 3);
  if (look === "fire") fx.torch(p, t, size);
  if (look === "lightning") fx.sparks(p, t, 3, 5, 0.5);
  const dot = (hex: number, life: number, k: number, off: number) =>
    fx.glow.emit({
      x: p.x + rand(-off, off),
      y: p.y + rand(-off, off),
      z: p.z + rand(-off, off),
      life,
      size: size * k,
      sizeEnd: size * k * 0.3,
      color: new THREE.Color(hex),
      gain: 2,
      shape: Dot.Glow,
    });
  dot(t[1], 0.28, 0.8, r * 0.3);
  dot(t[1], 0.07, 1.4, 0);
  dot(t[0], 0.05, 0.8, 0);
}
