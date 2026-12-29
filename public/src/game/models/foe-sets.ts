import type { SkinProfile } from "../skin";
import type { ArenaDef } from "../types";
import { MOSSBACK, SPORECAP, THORNLING, WARDEN } from "./foe-mist";
import {
  type FoeKind,
  GOBLIN,
  GOBLIN_MODEL,
  GOBLIN_RELEASE,
  OX,
  OX_MODEL,
  PIG,
  PIG_MODEL,
} from "./foe-profiles";
import type { RigSpec } from "./types";

/** The model that plays one kind of monster, and what its rig needs with it. */
export interface FoeSkin {
  url: string;
  skin: SkinProfile;
  riseTime?: number;
  release?: RigSpec["release"];
}

type FoeSet = Record<FoeKind, FoeSkin>;

const VILLAGE_FOES: FoeSet = {
  grunt: { url: GOBLIN_MODEL, skin: GOBLIN.grunt, riseTime: 0.95 },
  thrower: {
    url: GOBLIN_MODEL,
    skin: GOBLIN.thrower,
    riseTime: 0.95,
    release: GOBLIN_RELEASE,
  },
  brute: { url: PIG_MODEL, skin: PIG, riseTime: 1.3 },
  boss: { url: OX_MODEL, skin: OX },
};

const MIST_FOES: FoeSet = {
  grunt: { url: "models/thornling.glb", skin: THORNLING, riseTime: 0.95 },
  thrower: {
    url: "models/sporecap.glb",
    skin: SPORECAP,
    riseTime: 0.95,
    release: GOBLIN_RELEASE, // the same Throw, and a "Rock" bone to let go of
  },
  brute: { url: "models/mossback.glb", skin: MOSSBACK, riseTime: 1.3 },
  boss: { url: "models/warden.glb", skin: WARDEN },
};

export const foeSet = (arena: ArenaDef) =>
  arena.mist ? MIST_FOES : VILLAGE_FOES;

export const foeModels = (arena: ArenaDef) => [
  ...new Set(Object.values(foeSet(arena)).map((f) => f.url)),
];
