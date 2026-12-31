import { listenKeys } from "./keyboard";
import { listenPointer } from "./pointer";
import { listenMap } from "./scene-map";
import type { GameHost } from "../host";

export type Listen = <K extends keyof WindowEventMap>(
  t: EventTarget,
  e: K,
  f: (ev: WindowEventMap[K]) => void,
) => void;

/** Hooks up every listener of the arena; `self.off` takes them down again. */
export function listen(self: GameHost) {
  const on: Listen = (t, e, f) => {
    t.addEventListener(e, f as EventListener);
    self.off.push(() => t.removeEventListener(e, f as EventListener));
  };
  on(window, "resize", self.resize);
  listenKeys(self, on);
  listenPointer(self, on);
  listenMap(self, on);
}
