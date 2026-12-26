import type * as THREE from "three";
import { XRAY_COLORS } from "@/constants";
import type { DebugState, Drawn, FoeMove, Hit, Shape, ShapeDef } from "@/types";
import { bodyDef, hitsOf } from "./bodies";
import { place } from "./shapes";

interface Owner {
  pos: THREE.Vector3;
  yaw: number;
}

/**
 * What the Collision window is editing, drawn where it would land: the picked move's hits on what they ride, or the
 * chosen body's monster blows and the hero's weapon sweep (and, with X-ray off, the body itself). The open shape shows white.
 */
export function editedShapes(
  d: DebugState,
  hero: Owner | null,
  foes: readonly (Owner & { kind: string; alive: boolean })[],
  hitShape: (h: Pick<Hit, "on" | "shape">) => Shape,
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
    if (d.pick && hero)
      hitsOf(d.pick[1]).forEach((h, i) =>
        show(hitShape(h), `hit:${i}`, XRAY_COLORS.mine),
      );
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
    if (def.weapon !== undefined)
      show(
        hitShape({
          on: "right",
          shape: {
            kind: "sphere",
            at: [0, 0, 0],
            size: [def.weapon, 0, 0],
            yaw: 0,
            pitch: 0,
          },
        }),
        "weapon",
        XRAY_COLORS.game,
      );
  }
  return out;
}
