import type * as THREE from "three";
import type { SkinModel, SkinProfile } from "../skin";

export interface Dims {
  hip: number;
  torso: number;
  shoulder: number;
  arm: number;
  leg: number;
  legGap: number;
}
export interface RigSpec {
  dims: Dims;
  scale: number;
  torso: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  armL: THREE.BufferGeometry;
  armR: THREE.BufferGeometry;
  legL: THREE.BufferGeometry;
  legR: THREE.BufferGeometry;
  weapon?: THREE.BufferGeometry;
  offhand?: THREE.BufferGeometry;
  face?: THREE.Texture;
  /** A skinned model to show instead of the primitives; the rig still poses it. */
  model?: SkinModel;
  /** How the rig's actions map onto the model's clips, when it isn't the Cleric. */
  skin?: SkinProfile;
  /** Fraction of the 'throw' action at which the missile leaves the hand, and the node it leaves from. */
  release?: { at: number; node: string };
  /** Seconds to get up off the floor. */
  riseTime?: number;
  outline: boolean;
}
