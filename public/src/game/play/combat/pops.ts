import { chest } from "../core/timing";
import type { GameHost } from "../host";
import type { Pop } from "../types";

/** Words over his head. */
export function popOver(
  self: GameHost,
  text: string,
  {
    up = 1.9,
    ...o
  }: Partial<Pick<Pop, "hostile" | "color" | "dx">> & {
    up?: number;
  } = {},
) {
  self.pops.push({
    p: chest(self).setY(self.heroPos.y + up),
    t: 0,
    text,
    crit: false,
    hostile: false,
    dx: 0,
    ...o,
  });
}
