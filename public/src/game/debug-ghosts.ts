import type * as THREE from "three";
import {
  HIM_MARK,
  HIT_TYPES,
  SPOT_MARK,
  XRAY_COLORS,
  reachBand,
} from "@/constants";
import type {
  DebugState,
  Drawn,
  FloorPoint,
  FoeMove,
  Hit,
  Shape,
  ShapeDef,
} from "@/types";
import { bodyDef } from "./bodies";
import { clipFrames } from "./debug";
import { floorAt } from "./floor";
import { hitsOf } from "./hits";
import { place } from "./shapes";
import { forward } from "./util";

interface Owner {
  pos: THREE.Vector3;
  yaw: number;
}

/** Where he stands from what a hit is laid from, facing his way: [right, ahead] (m). */
export function himFrom(from: THREE.Vector3, { pos, yaw }: Owner): FloorPoint {
  const f = forward(yaw),
    x = pos.x - from.x,
    z = pos.z - from.z,
    cm = (v: number) => Math.round(v * 20) / 20 || 0;
  return [cm(z * f.x - x * f.z), cm(x * f.x + z * f.z)];
}

/**
 * What the Collision window is editing, drawn where it would land: the picked move's hits on what they ride, or the
 * chosen body's monster blows (and, with X-ray off, the body itself). The open shape shows white, with an arrow under him
 * and a mark where it is laid, as on the drawing pad.
 */
export function editedShapes(
  d: DebugState,
  hero: Owner | null,
  foes: readonly (Owner & { kind: string; alive: boolean })[],
  hitGhosts: (
    h: Hit,
    frame: number,
  ) => readonly { shape: Shape; fill?: boolean }[],
  laidFrom: (h: Hit) => THREE.Vector3,
): Drawn[] {
  if (!d.open || d.windows.collide.shut) return [];
  const out: Drawn[] = [],
    show = (shape: Shape, id: string, color: number) =>
      out.push({
        shape,
        color: d.focus === id ? XRAY_COLORS.focus : color,
        fill: d.focus === id,
      }),
    add = (def: ShapeDef, at: Owner, id: string, color: number) =>
      show(place(def, at.pos, at.yaw), id, color);
  if (d.collideTab === "attack") {
    if (!d.pick || !hero) return out;
    const key = d.pick[1],
      frame = d.current === key ? d.at * clipFrames(key) : 0;
    hitsOf(key).forEach((h, i) => {
      const id = `hit:${i}`,
        color = HIT_TYPES[h.type].hex,
        open = d.focus === id;
      for (const { shape, fill } of hitGhosts(h, frame))
        if (fill) show(shape, id, color);
        else if (open) out.push({ shape, color });
      if (!open) return;
      if (h.type === "physical") return;
      const mark = (points: readonly FloorPoint[], at: THREE.Vector3) =>
        floorAt({ kind: "floor", points }, at, hero.yaw);
      out.push({
        shape: mark(HIM_MARK, hero.pos),
        color: XRAY_COLORS.hero,
        fill: true,
      });
      const reach = h.fly?.reach;
      if (typeof reach === "object")
        out.push({ shape: mark(reachBand(...reach).points, hero.pos), color });
      if (h.on === "spot" || h.fly)
        out.push({ shape: mark(SPOT_MARK, laidFrom(h)), color, fill: true });
    });
    return out;
  }
  const def = bodyDef(d.body),
    owners =
      d.body === "hero"
        ? hero
          ? [hero]
          : []
        : foes.filter((f) => f.alive && f.kind === d.body);
  for (const at of owners) {
    if (!d.xray || d.focus === "solid")
      add(def.solid, at, "solid", XRAY_COLORS.solid);
    def.hurt.forEach((s, i) => {
      if (!d.xray || d.focus === `hurt:${i}`)
        add(
          s,
          at,
          `hurt:${i}`,
          d.body === "hero" ? XRAY_COLORS.hero : XRAY_COLORS.foe,
        );
    });
    for (const [move, s] of Object.entries(def.attacks ?? {}))
      if (s) add(s, at, move as FoeMove, XRAY_COLORS.foeBlow);
  }
  return out;
}
