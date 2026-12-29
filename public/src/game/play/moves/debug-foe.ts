import { Foe } from "../../foe";
import { type FoeKind, foeSpec } from "../../models";
import { inside } from "../combat/targets";
import { loadFoes } from "../core/lifecycle";
import { debugMode } from "../core/state";
import { hpMul } from "../core/waves";
import type { GameHost } from "../host";
import { hud } from "../../store";
import { forward } from "../../util";

export function dropDebugFoe(self: GameHost, kind: FoeKind, still: boolean) {
  if (!self.world) return;
  const world = self.world,
    put = () => {
      if (self.world !== world || !debugMode(self)) return;
      if (!self.specs.has(kind))
        self.specs.set(kind, foeSpec(kind, world.def.foe));
      const d = kind === "boss" ? 7 : kind === "brute" ? 4.5 : 3,
        side = (Math.random() - 0.5) * 1.6,
        p = self.heroPos
          .clone()
          .add(forward(self.yaw, d))
          .add(forward(self.yaw + Math.PI / 2, side));
      p.y = 0.1;
      inside(self, p);
      const f = new Foe(
        kind,
        self.specs.get(kind)!,
        p,
        self.power,
        hpMul(self),
      );
      f.immortal = true;
      f.still = still;
      f.yaw = Math.atan2(self.heroPos.x - p.x, self.heroPos.z - p.z);
      if (still) f.stand(p);
      self.foes.push(f);
      world.scene.add(f.rig.root);
    };
  if (self.specs.has(kind)) put();
  else void loadFoes(self, [kind]).then(put, put);
}

export function clearFoes(self: GameHost) {
  self.carried.release();
  for (const f of self.foes) {
    f.rig.root.removeFromParent();
    f.rig.dispose();
  }
  self.foes = [];
  hud.set({ boss: null });
}
