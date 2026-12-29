import { aerialOf, canBeAerial, setAerial } from "@/game";
import { useDebug } from "@/hooks";
import type { MoveKeyProps } from "@/types";
import { Choice } from "./Choice";

const AERIAL = [
  ["No", false],
  ["Yes", true],
] as const;

/** Whether the picked skill is an air attack. */
export function AerialChoice({ moveKey }: MoveKeyProps) {
  const on = useDebug(() => aerialOf(moveKey));
  if (!canBeAerial(moveKey)) return null;
  return (
    <Choice
      label="Aerial"
      value={on}
      options={AERIAL}
      hint={
        on
          ? "An air attack: used in the air it stays there, and need not land to strike."
          : "A ground attack: blacked out while off the floor."
      }
      onChange={(v) => setAerial(moveKey, v)}
    />
  );
}
