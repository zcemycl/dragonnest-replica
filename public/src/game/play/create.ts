import { hud } from "../store";
import { DebugTools } from "../debug-tools";
import { GameHost } from "./host";
import { hitGhosts } from "./combat/follow";
import { heroAlive } from "./core/state";
import { laidFrom } from "./combat/hits";
import { clearFoes, dropDebugFoe } from "./moves/debug-foe";
import { clearMove, perform, seek, settled } from "./moves/debug";
import { xrayBodies } from "./combat/xray";
import { frame } from "./core/loop";
import { enterLab, lockPointer, resize } from "./core/lab";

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
