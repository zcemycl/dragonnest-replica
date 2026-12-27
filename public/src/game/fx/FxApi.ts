import * as THREE from "three";
import type { Tint } from "../types";
import { shieldSign } from "./methods-7";

declare module "./Fx" {
  interface Fx {
    ribbon: (
      at: () => THREE.Vector3 | null,
      t: Tint,
      dur: number,
      phase?: number,
      keep?: number,
    ) => void;
    decal: (
      kind: "crack" | "rune",
      p: THREE.Vector3,
      r: number,
      color: number,
      life: number,
      spin?: number,
    ) => void;
    warn: (p: THREE.Vector3, r: number, dur: number) => void;
    warnLane: (
      p: THREE.Vector3,
      yaw: number,
      w: number,
      len: number,
      dur: number,
    ) => void;
    spikes: (
      p: THREE.Vector3,
      r: number,
      n: number,
      t: Tint,
      rocky?: boolean,
      size?: number,
    ) => void;
    debris: (
      p: THREE.Vector3,
      n: number,
      power: number,
      color?: number,
    ) => void;
    ghost: (source: THREE.Object3D, t: Tint, life?: number) => void;
    sparks: (
      p: THREE.Vector3,
      t: Tint,
      n: number,
      speed: number,
      up?: number,
    ) => void;
    puff: (
      p: THREE.Vector3,
      n: number,
      size: number,
      color?: number,
      speed?: number,
      alpha?: number,
    ) => void;
    motes: (
      p: THREE.Vector3,
      t: Tint,
      n: number,
      r: number,
      rise?: number,
    ) => void;
    torch: (p: THREE.Vector3, t: Tint, size?: number) => void;
    sanctum: (p: THREE.Vector3, r: number, t: Tint, dur: number) => void;
    shieldSign: (p: () => THREE.Vector3) => ReturnType<typeof shieldSign>;
    redCrosses: (p: () => THREE.Vector3, n?: number, dur?: number) => void;
    rise: (
      p: THREE.Vector3,
      t: Tint,
      len?: number,
      w?: number,
      speed?: number,
    ) => void;
    cross: (
      p: THREE.Vector3,
      yaw: number,
      t: Tint,
      life?: number,
      tilt?: number,
    ) => void;
    flash: (p: THREE.Vector3, t: Tint, size: number) => void;
    hit: (p: THREE.Vector3, t: Tint, size?: number) => void;
    blast: (p: THREE.Vector3, r: number, t: Tint, life?: number) => void;
    boom: (p: THREE.Vector3, r: number, t: Tint) => void;
    gather: (p: THREE.Vector3, t: Tint, n: number, r: number) => void;
    dashDust: (p: THREE.Vector3, yaw: number, t: Tint) => void;
  }
}

export {};
