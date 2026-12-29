import * as THREE from "three";
import { XRAY_COLORS } from "@/constants";
import type { Shape } from "@/types";
import { sfx } from "../../audio";
import { touches } from "../../bodies";
import { clipFrames } from "../../debug";
import { iframesInPlay, within } from "../../iframes";
import { heroAlive } from "../core/state";
import { chest, hitstop, shake } from "../core/timing";
import type { GameHost } from "../host";
import type { Tint } from "../../types";
import { forward } from "../../util";

export function exposed(self: GameHost) {
  const hero = self.hero;
  if (!hero || !heroAlive(self) || self.safe > 0) return false;
  const key = hero.moveKey ?? hero.currentClip;
  return !within(iframesInPlay(key), hero.currentAt * clipFrames(key));
}

export function reachesHero(self: GameHost, shape: Shape) {
  return exposed(self) && touches(shape, "hero", self.heroPos, self.yaw);
}

export function foeBlow(self: GameHost, shape: Shape, life = 0.4) {
  if (self.quiet) return false;
  self.debugTools.xray.flash(shape, XRAY_COLORS.foeBlow, life);
  return reachesHero(self, shape);
}

export function shieldHit(self: GameHost) {
  const blue: Tint = [0xf2f8ff, 0x7ab8ff, 0x1a3a9a],
    gold: Tint = [0xffffff, 0xffd060, 0xa06a10],
    H = self.heroPos;
  const face = self.hero!.shieldFace(new THREE.Vector3()) ?? chest(self);
  self.fx.flash(face, blue, 1);
  self.fx.burst(face, 0.6, blue, 0.2);
  self.fx.light(face, blue[1], 18, 0.3);
  self.fx.sparks(face, gold, 16, 7, 0.5);
  self.fx.sparks(face, blue, 8, 5, 0.8);
  // a tiny shield-rush footfall where the force goes into the ground: a few pebble spikes and a wisp of dust, smaller than a foot
  const g = forward(self.yaw, 0.12).add(H).setY(0);
  self.fx.spikes(g, 0.11, 4, blue, true, 0.22);
  self.fx.puff(g, 2, 0.35, 0xc8b898, 1.2, 0.45);
  sfx.hit();
  shake(self, 0.14);
  hitstop(self, 0.05);
}
