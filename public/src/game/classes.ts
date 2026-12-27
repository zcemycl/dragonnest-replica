import type { ClassDef, Costume } from "./types";
import { ARCHER } from "@/constants";
import { CLERIC } from "@/constants";

export const CLASSES: ClassDef[] = [CLERIC, ARCHER];

/**
 * The rows of a class's bar, each the indices of its skills: by Skill.row where the class switches rows,
 * else twelve at a time.
 */
export function barRows({ skills }: ClassDef, size = 12) {
  const rows: number[][] = [];
  skills.forEach((s, i) =>
    (rows[s.row ?? Math.floor(i / size)] ??= []).push(i),
  );
  return rows;
}

export const classById = (id: string) =>
  CLASSES.find((c) => c.id === id) ?? CLASSES[0];

/** The costume picked for a class (its first when the pick is unknown), or undefined when it has none. */
export const costumeOf = (def: ClassDef, id: string): Costume | undefined =>
  def.costumes?.find((c) => c.id === id) ?? def.costumes?.[0];

/** The model to load for a class in the picked costume. */
export const modelOf = (def: ClassDef, costume: string) =>
  costumeOf(def, costume)?.model ?? def.model;
