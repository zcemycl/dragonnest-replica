import * as THREE from "three";
import type { Floor, Hit, Shape, ZoneLook } from "@/types";
import { touches } from "./bodies";
import { FloorMesh } from "./floor-mesh";
import type { Foe } from "./foe";
import { covered, floorSize, roundness, somewhere } from "./floor";
import type { Fx } from "./fx";
import { middle } from "./shapes";
import type { Tint } from "./types";
import { clamp, smooth } from "./util";

const LIGHTNING: Tint = [0xeafaff, 0x45b4ff, 0x1440c8],
  FIRE: Tint = [0xfff0c0, 0xff7a20, 0x901800];
/** The class's own light, or the look's colours. */
export const tintOf = (look: ZoneLook, own: Tint) =>
  look === "light" ? own : look === "fire" ? FIRE : LIGHTNING;
/** Bursts a second for each m², and the fewest and most of them. */
const RATE: Record<ZoneLook, [each: number, min: number, max: number]> = {
  light: [0.25, 5, 16],
  lightning: [0.12, 2, 7],
  fire: [2.5, 10, 60],
};

/** Seconds it takes to go out. */
const FADE = 0.3;
const paint = (color: number) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

/** Lights the area for secs: a round one with the holy circle, any other filled to its outline. Returns what puts it out. */
function lightZone(
  fx: Fx,
  at: () => Floor,
  look: ZoneLook,
  own: Tint,
  secs: number,
  moves: boolean,
) {
  const t = tintOf(look, own),
    floor = at(),
    c = middle(floor),
    r = moves ? null : roundness(floor, c);
  if (r) {
    fx.sanctum(c, r, t, secs);
    return () => {};
  }
  const fill = paint(t[1]),
    edge = paint(t[0]),
    mesh = new FloorMesh(fill, edge, 0.07, 0.07, 4);
  let age = 0,
    until = secs;
  const live = fx.add(
    mesh.root,
    secs + FADE,
    (_k, dt) => {
      age += dt;
      const a = smooth(0, 0.12, age) * (1 - smooth(until, until + FADE, age));
      if (dt === 0 || moves) mesh.set(at());
      fill.opacity = a * (0.2 + 0.06 * Math.sin(age * 5));
      edge.opacity = a * 0.9;
    },
    [fill, edge],
  );
  fx.light(c, t[1], 24, 0.6);
  return () => {
    until = Math.min(until, age);
    live.life = Math.min(live.life, live.t + FADE);
  };
}

/** What keeps coming out of the ground there. */
function sparkZone(
  fx: Fx,
  floor: Floor,
  look: ZoneLook,
  own: Tint,
  dt: number,
) {
  const t = tintOf(look, own),
    [each, min, max] = RATE[look],
    n = clamp(each * floorSize(floor), min, max) * dt;
  for (let i = Math.floor(n + Math.random()); i > 0; i--) {
    const p = somewhere(floor);
    if (look === "light") fx.rise(p, t);
    else if (look === "fire") fx.torch(p.setY(0.15), t, 0.55);
    else {
      fx.bolt(p, 3.2, t, 0.05, 0.18);
      fx.sparks(p.setY(0.1), t, 4, 4, 0.5);
    }
  }
}

/** An area under way: its light on the ground it covers, what comes out of the ground, and what it does to the foes in it. */
export function openZone(
  fx: Fx,
  { look, inside }: Pick<Hit, "look" | "inside">,
  at: () => Shape,
  own: Tint,
  secs: number,
  moves = false,
) {
  const ground = () => covered(at()),
    end = look ? lightZone(fx, ground, look, own, secs, moves) : () => {};
  return {
    end,
    step(dt: number, foes: readonly Foe[]) {
      if (look) sparkZone(fx, ground(), look, own, dt);
      if (!inside) return;
      const area = at(),
        c = middle(area);
      for (const f of foes)
        if (touches(area, f.kind, f.pos, f.yaw)) f.suffer(inside, c, dt);
    },
  };
}
