import type * as THREE from "three";
import {
  AIR_RAIN,
  ARROW_SHOWER,
  EAGLE_DIVE,
  FAINT_KICK,
  FLIP_KICK,
  RISING_SPIN,
  SNIPER,
  WHIRL_DASH,
} from "@/constants";
import { risingSpin } from "../archer/rising-spin";
import { dive, drill, flipkick, rain, shower, sniper } from "../archer/skills";
import { beacon, channel, ward } from "../cleric/holy";
import { kick } from "../cleric/kicks";
import { cross, explode, fan, sanctum } from "../cleric/lightning";
import { charge, guard, leap } from "../cleric/melee";
import { inside, landingSpot } from "../combat/targets";
import type { GameHost } from "../host";
import type { Step, StepKind, Tint } from "../../types";
import { forward } from "../../util";

export interface StepDef {
  run(self: GameHost, s: Step, t: Tint): void;
  /** Seconds the hero is busy with it. */
  lock(s: Step): number;
  /** The move runs itself, cooldown and all: none of a cast goes round it. */
  alone?: boolean;
  /** An air attack: usable off the floor (a skill with an Aerial switch goes by that instead). */
  air?: boolean;
  /** No light on the hero at the cast. */
  quiet?: boolean;
  /** Where on the floor it lands, fixed at the cast. */
  landing?(self: GameHost, s: Step): THREE.Vector3;
}

/** What each kind of skill step does; the damage of most is its hit on the move (MADE_HITS). */
export const STEPS: Record<StepKind, StepDef> = {
  // a shield rush saves its light for the smash
  charge: { run: charge, lock: (s) => (s.dur ?? 0.7) + 0.45, quiet: true },
  leap: { run: leap, lock: () => 0.88 },
  cross: {
    run: cross,
    lock: () => 0.5,
    landing: (self, { len = 8 }) => landingSpot(self, [0, len]),
  },
  sanctum: {
    run: sanctum,
    lock: () => 0.5,
    landing: (self, { r = 2 }) =>
      inside(
        self,
        forward(self.yaw, r * 0.85)
          .add(self.heroPos)
          .setY(0),
      ),
  },
  channel: { run: channel, lock: (s) => (s.dur ?? 3) + 0.3 },
  beacon: { run: beacon, lock: () => 0.75 },
  ward: { run: ward, lock: () => 0.75 },
  guard: { run: guard, lock: () => 0.15 },
  fan: { run: fan, lock: () => 0.8 }, // to the end of its 50-frame clip
  explode: { run: explode, lock: () => 0.8 }, // to the end of its 46-frame clip
  sniper: { run: sniper, lock: () => SNIPER.plant },
  // the clip starts with the lead-in, which these leave off their lock
  rain: { run: rain, lock: () => AIR_RAIN.dur - 0.05, air: true },
  shower: { run: shower, lock: () => ARROW_SHOWER.dur - 0.05 },
  drill: {
    run: drill,
    lock: () => WHIRL_DASH.spring + WHIRL_DASH.drill + WHIRL_DASH.land - 0.05,
  },
  dive: {
    run: dive,
    lock: () => {
      const { spin, drop, plant, flip, stand } = EAGLE_DIVE;
      return spin + drop + plant + flip + stand - 0.05;
    },
    air: true,
  },
  soar: {
    run: risingSpin,
    lock: () => {
      const { crouch, turns, turn, fall, land } = RISING_SPIN;
      return crouch + turns * turn + fall + land - 0.05;
    },
    air: true, // only with a foe to carry up (cast)
  },
  kick: {
    run: (self) => kick(self, FAINT_KICK.clip),
    lock: () => FAINT_KICK.dur,
    alone: true,
  },
  flipkick: {
    run: flipkick,
    lock: () => FLIP_KICK.path[FLIP_KICK.path.length - 1]!.t - 0.05,
  },
};
