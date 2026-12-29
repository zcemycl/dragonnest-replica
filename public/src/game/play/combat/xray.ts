import * as THREE from "three";
import { SHOT_RADIUS, XRAY_COLORS } from "@/constants";
import type { Drawn } from "@/types";
import { hurtOf, solidOf } from "../../bodies";
import { Foe } from "../../foe";
import { exposed } from "./defend";
import { heroAlive } from "../core/state";
import type { GameHost } from "../host";
import { ball } from "../../shapes";

export function xrayBodies(self: GameHost): Drawn[] {
  const out: Drawn[] = [],
    body = (kind: Foe["kind"] | "hero", pos: THREE.Vector3, yaw: number) => {
      out.push({ shape: solidOf(kind, pos, yaw), color: XRAY_COLORS.solid });
      if (kind === "hero" && !exposed(self)) return; // an i-frame
      for (const shape of hurtOf(kind, pos, yaw))
        out.push({
          shape,
          color: kind === "hero" ? XRAY_COLORS.hero : XRAY_COLORS.foe,
        });
    };
  if (heroAlive(self)) body("hero", self.heroPos, self.yaw);
  for (const f of self.foes) if (f.alive) body(f.kind, f.pos, f.yaw);
  for (const sh of self.shots)
    out.push({
      shape: ball(sh.pos, sh.hostile ? SHOT_RADIUS.foe : SHOT_RADIUS.hero),
      color: XRAY_COLORS.shot,
    });
  return out;
}
