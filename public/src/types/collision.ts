import type { Vector3 } from "three";
import type { FoeKind } from "@/game";

export type ShapeKind = "sphere" | "capsule" | "box";

/**
 * A primitive as authored, relative to its owner's feet and facing.
 * at: centre [right, up, ahead] (m). size: sphere [radius]; capsule [radius, tip-to-tip length]; box [width, height, depth].
 * yaw: turn about up (deg); pitch: tilt toward ahead (deg), so 90 lays a capsule along the facing.
 */
export interface ShapeDef {
  kind: ShapeKind;
  at: [number, number, number];
  size: [number, number, number];
  yaw: number;
  pitch: number;
}

/** A sphere (a = b) or capsule in the world: the segment a-b swept by radius r. */
export interface Round {
  kind: "round";
  a: Vector3;
  b: Vector3;
  r: number;
}

/** An oriented box in the world: centre, half sizes along its own axes. */
export interface Box {
  kind: "box";
  c: Vector3;
  half: Vector3;
  axes: [Vector3, Vector3, Vector3];
}

export type Solid = Round | Box;

/** A flat outline on the ground, drawn from above: points [right, ahead] (m) of what it is laid from, facing ahead. */
export interface FloorDef {
  kind: "floor";
  points: readonly FloorPoint[];
}
export type FloorPoint = readonly [right: number, ahead: number];

/** A floor outline in the world. */
export interface Floor {
  kind: "floor";
  points: Vector3[];
  y: number;
}

export type Shape = Solid | Floor;

/** Two shapes overlapping: push B along n (unit, from A to B) by depth to part them. */
export interface Contact {
  n: Vector3;
  depth: number;
}

export type BodyKind = "hero" | FoeKind;
export type FoeMove = "slash" | "slam" | "charge";

/** A monster's blow. stops: strong enough to break off the move it lands on; any other only hurts. */
export interface BlowDef extends ShapeDef {
  stops?: boolean;
}

/** solid: what bumps into other bodies; hurt: where blows land; attacks: a monster's blows, placed at it. */
export interface BodyDef {
  solid: ShapeDef;
  hurt: ShapeDef[];
  attacks?: Partial<Record<FoeMove, BlowDef>>;
}

/** A shape in the world and how X-ray draws it. */
export interface Drawn {
  shape: Shape;
  color: number;
  fill?: boolean;
}

export type CollideTab = "attack" | "bodies";

export interface ShapeField {
  label: string;
  /** Index into at or size. */
  of: "at" | "size";
  i: number;
  min: number;
  max: number;
}

export interface ShapeEditorProps {
  def: ShapeDef;
  onChange(def: ShapeDef): void;
}

export interface ShapeRowProps extends ShapeEditorProps {
  /** Which shape this is, for X-ray to pick it out while open. */
  id: string;
  label: string;
  onRemove?(): void;
}
