import type { ArenaDef } from "../types";
import { bruteSpec } from "./foe-brute";
import { goblinSpec } from "./foe-goblin";
import type { FoeKind } from "./foe-profiles";
import type { RigSpec } from "./types";

export function foeSpec(kind: FoeKind, foe: ArenaDef["foe"]): RigSpec {
  if (kind === "grunt" || kind === "thrower") return goblinSpec(kind, foe);
  return bruteSpec(kind, foe);
}
