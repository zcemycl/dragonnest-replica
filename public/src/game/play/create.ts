import { hud } from "../store";
import { DebugTools } from "../debug-tools";
import { GameHost } from "./host";
import { heroAlive, hitGhosts } from "./fn-3";
import { laidFrom } from "./fn-4";
import {
  clearFoes,
  clearMove,
  dropDebugFoe,
  perform,
  seek,
  settled,
} from "./fn-16";
import { xrayBodies } from "./fn-15";
import { frame } from "./fn-23";
import { enterLab, lockPointer, resize } from "./fn-27";

export function createHost(canvas: HTMLCanvasElement): GameHost {
  const self = new GameHost();
  self.canvas = canvas;
  self.frame = (now) => frame(self, now);
  self.resize = () => resize(self);
  self.debugTools = new DebugTools({
    hero: () => self.hero ?? null,
    heroAt: () =>
      self.hero && heroAlive(self)
        ? { pos: self.heroPos, yaw: self.yaw }
        : null,
    foes: () => self.foes,
    bodies: () => xrayBodies(self),
    hitGhosts: (h, frame) => hitGhosts(self, h, frame),
    laidFrom: (h) => laidFrom(self, h),
    perform: (key) => perform(self, key),
    settled: () => settled(self),
    clearMove: () => clearMove(self),
    seek: (key, frac, afresh) => seek(self, key, frac, afresh),
    showLab: (on) => (on ? enterLab(self) : lockPointer(self)),
    dropFoe: (kind, still) => dropDebugFoe(self, kind, still),
    clearFoes: () => clearFoes(self),
    notice: (text, sub) => hud.set({ notice: { id: ++self.ids, text, sub } }),
  });
  return self;
}
