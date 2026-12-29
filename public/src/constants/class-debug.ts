import type { ClassId, DebuffId, HitAnchor } from "@/types";
import { ANCHOR_HINTS, HIT_ANCHORS } from "./collision";

/** What a move with no hits of its own hits with, once given some. */
export const DEFAULT_RIDE: Record<ClassId, HitAnchor> = {
  cleric: "right",
  archer: "body",
};

/** The debuffs a class's hits can leave. */
export const CLASS_DEBUFFS: Record<ClassId, readonly DebuffId[]> = {
  cleric: ["shock"],
  archer: [],
};

/** What a class calls what it hits with, where that is not a mace and a shield: name, and how a hit's place reads on it. */
const OWN_ANCHORS: Partial<
  Record<
    ClassId,
    Partial<Record<HitAnchor, readonly [name: string, hint: string]>>
  >
> = {
  archer: {
    right: ["Draw hand", "From her drawing hand."],
    left: ["Bow", "From the grip of the bow."],
  },
};
export const anchorName = (id: ClassId, on: HitAnchor) =>
  OWN_ANCHORS[id]?.[on]?.[0] ?? HIT_ANCHORS.find(([, a]) => a === on)![0];
export const anchorHint = (id: ClassId, on: HitAnchor) =>
  OWN_ANCHORS[id]?.[on]?.[1] ?? ANCHOR_HINTS[on];

/** What each hand hits with, on whichever model: the first of these nodes it has, and the point on it (m). */
export const HAND_NODES: Record<
  "right" | "left",
  readonly (readonly [string, readonly [number, number, number]])[]
> = {
  right: [
    ["Mace", [0, 0.67, 0]],
    ["J_Bip_R_Hand", [0, 0, 0]],
  ],
  left: [
    ["Shield", [0, 0.1, 0.02]],
    ["Bow_Rest", [0, 0, 0]],
  ],
};
