import type { DebuffId } from "@/types";

/** Lightning Blast's debuff: a foe it hits turns dark blue and is struck every so often; each strike stops its move (not a boss's) and runs along the ground to another foe. */
export const SHOCK = {
  /** Seconds the debuff stays, and between its strikes. */
  secs: 10,
  every: 2,
  /** Damage of a strike on the foe that carries it. */
  dmg: 30,
  /** The conduction: its damage, and how far along the ground it finds the nearest other foe (m). */
  arc: { dmg: 20, reach: 6 },
  /** How far the body is taken to dark blue (0-1). */
  shade: 0.8,
  /** Lightning Explosion sets the debuff off: it goes, and one great thunder strikes its carrier. */
  thunder: 320,
} as const;

/** What a hit can leave on a monster, for the Collision window. */
export const DEBUFF_CHOICES: readonly (readonly [string, DebuffId | null])[] = [
  ["None", null],
  ["Shock", "shock"],
  ["Faint", "faint"],
];
