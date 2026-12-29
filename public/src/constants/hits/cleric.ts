import type { Hit, HitAnchor, Throw } from "@/types";
import { capsule, sphere } from "../collision";
import { floorCircle, floorFan } from "../floor";
import { blow, float, type Hits, MACE, SHIELD, stagger } from "./shared";

const swing: Hit = {
  type: "physical",
  f: 9,
  to: 13,
  dmg: 50,
  ...stagger,
  power: 1,
  on: "right",
  shape: MACE,
};
const bash = (f: number, how: Throw, rest: Partial<Hit>): Hit => ({
  type: "physical",
  f,
  dmg: 100,
  ...how,
  on: "left",
  shape: SHIELD,
  ...rest,
});

/** What moves made without hits hit with, once given some; every other goes by its first hit, or the mace. */
export const CLERIC_RIDES: Record<string, HitAnchor> = {
  "S03_GroundFist@Saint Cross": "body",
};

export const CLERIC_HITS: Hits = {
  Combo1: [swing],
  Combo2: [swing],
  Combo3: [swing],
  Combo4: [
    {
      type: "physical",
      f: 15,
      to: 20,
      dmg: 150,
      ...float(10),
      power: 3,
      on: "right",
      shape: sphere(0.9, 0),
    },
  ],
  KickRight: [
    {
      type: "physical",
      f: 12,
      to: 15,
      dmg: 80,
      ...stagger,
      power: 2,
      on: "body",
      shape: sphere(0.9, 1.2, 1),
    },
  ],
  KickLeft: [
    {
      // sprung into: the harder of the two
      type: "physical",
      f: 10,
      to: 14,
      dmg: 160,
      ...blow(8),
      power: 3,
      on: "body",
      shape: sphere(1, 1.2, 1.1),
    },
  ],
  "S02_LightningLunge@Lightning Lunge": [
    // the run: foes are caught on the shield, tossed up and caught again; then the shield swung right round
    bash(7, stagger, { to: 8, carry: 30, dmg: 40, power: 2 }),
    bash(10, float(6.5), { carry: 15 }),
    bash(13, float(6.5), { carry: 18 }),
    bash(16, blow(8), { power: 2 }),
    bash(20, float(6.5), { carry: 25 }),
    bash(23, float(6.5), { carry: 28 }),
    bash(26, blow(8), { power: 2 }),
    bash(30, blow(6), { to: 35, carry: 40 }),
  ],
  "S03_GroundFist@Saint Cross": [
    // the cross falls out of the sky: only its landing strikes, all of it at once
    {
      type: "projectile",
      f: 31,
      to: 34,
      dmg: 200,
      ...float(8),
      power: 3,
      on: "spot",
      shape: sphere(0.8, 0),
      fly: { reach: [0, 9], arc: 12, land: { shape: sphere(3.4, 0) } },
    },
  ],
  "S05_ThunderLeap@Thunder Leap": [
    {
      type: "magic",
      f: 24,
      dmg: 220,
      ...float(10),
      power: 3,
      on: "body",
      shape: sphere(5.5, 0),
    },
  ],
  "S07_AegisBrace@Aegis Brace": [
    {
      type: "magic",
      f: 25,
      tick: { every: 0.3, secs: 5 },
      dmg: 32,
      ...stagger,
      power: 1,
      on: "spot",
      shape: floorCircle(4.5),
      look: "light",
    },
  ],
  "S08_BoltDrive@Bolt Drive": [
    {
      type: "projectile",
      f: 7,
      tick: { every: 0.12, secs: 3, moves: true },
      dmg: 26,
      ...stagger,
      power: 1,
      on: "right",
      shape: { ...capsule(0.8, 21, 0, 10), pitch: 90 },
    },
  ],
  "LightningBlast@Lightning Blast": [
    // the fan: 120 degrees ahead of him, out to 9 m, all at once with the twist
    {
      type: "magic",
      f: 26,
      dmg: 190,
      ...blow(6),
      power: 2,
      debuff: "shock",
      on: "body",
      shape: floorFan(9, Math.PI / 3),
    },
  ],
  "LightningExplosion@Lightning Explosion": [
    // one burst round a spot just ahead of the shield
    {
      type: "magic",
      f: 23,
      dmg: 260,
      ...blow(8),
      power: 3,
      on: "body",
      shape: floorCircle(4, 2.5),
    },
  ],
  "S09_Beacon@Beacon": [
    {
      type: "magic",
      f: 10,
      dmg: 140,
      ...float(6.5),
      power: 2,
      on: "body",
      shape: sphere(5, 0),
    },
  ],
};
