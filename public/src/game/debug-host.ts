import type * as THREE from "three";
import type { Drawn, Hit, Shape } from "@/types";
import type { Foe } from "./foe";
import type { FoeKind } from "./models";
import type { Rig } from "./rig";

/** What debug mode needs from the game. */
export interface DebugHost {
  hero(): Rig | null;
  heroAt(): { pos: THREE.Vector3; yaw: number } | null;
  foes(): readonly Foe[];
  /** Every body's shapes, and the shots in flight. */
  bodies(): Drawn[];
  /** A hit's shape now, on what it rides, then its way if it flies. */
  hitGhosts(h: Hit, frame: number): { shape: Shape; fill?: boolean }[];
  /** What its area is laid from: where it lands, or what it is on. */
  laidFrom(h: Hit): THREE.Vector3;
  /** Do the move for real, from its start and its spot. */
  perform(key: string): void;
  /** Ready for another go. */
  settled(): boolean;
  clearMove(): void;
  /** Bring the move to a point of its clip (0-1); afresh: from its start, even when it is there. */
  seek(key: string, frac: number, afresh?: boolean): void;
  /** The windows opened (the mouse is theirs) or closed (it aims again). */
  showLab(on: boolean): void;
  dropFoe(kind: FoeKind, still: boolean): void;
  clearFoes(): void;
  notice(text: string, sub: string): void;
}
