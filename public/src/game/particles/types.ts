import type * as THREE from "three";

/** The first eight are tiles in the Blender-rendered sprite sheet; Dust and Fire play simulated flipbooks. */
export const enum Shape {
  Glow = 0,
  Spark = 1,
  Smoke = 2,
  Shard = 3,
  Star = 4,
  Leaf = 5,
  Burst = 6,
  Cut = 7,
  Dust = 8,
  Fire = 9,
}

export interface Emit {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life: number;
  size: number;
  sizeEnd?: number;
  color: THREE.Color;
  /** Brightness multiplier; above 1 feeds the bloom. */
  gain?: number;
  alpha?: number;
  drag?: number;
  gravity?: number;
  stretch?: number;
  rot?: number;
  spin?: number;
  shape?: Shape;
}
