import { BAR, BAR_KEYS } from "@/constants";
import { barRows } from "../../classes";
import { held } from "../combat/targets";
import { WALK_KEYS } from "../constants";
import type { Listen } from "./input";
import { nextPace, nextView, toggleFreeze } from "./lab";
import { setPaused } from "./run";
import { orbiting, playing } from "./state";
import { flipPage } from "./touch";
import { toggleSceneAttack, toggleSceneView } from "./scene";
import { toggleSceneMap } from "./scene-map";
import { toggleSceneCull } from "./scene-cull";
import type { GameHost } from "../host";
import { cast } from "../moves/cast";
import { may } from "../moves/debug";
import { dodge } from "../moves/dodge";
import { jump, tapWalk } from "../moves/jump";
import { toggleSheathe } from "../moves/sheathe";
import { hud, setMouse } from "../../store";

export function listenKeys(self: GameHost, on: Listen) {
  on(window, "keydown", (e) => {
    if (hud.get().phase !== "play") return;
    if (e.code === "Escape" || e.code === "KeyP") {
      if (!e.repeat) setPaused(self, !hud.get().paused);
      return;
    }
    // By printed character first, then by position, so brackets work on any keyboard layout.
    const faster =
        e.key === "]" || (e.key !== "[" && e.code === "BracketRight"),
      slower = e.key === "[" || (e.key !== "]" && e.code === "BracketLeft");
    if (faster || slower) {
      setMouse(hud.get().mouse + (faster ? 1 : -1));
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || !playing(self)) return;
    if (
      [
        "Space",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Tab",
      ].includes(e.code)
    )
      e.preventDefault();
    self.keys.add(e.code);
    if (e.repeat) return;
    if (self.scene) {
      // the scene preview only walks and looks, and lets the monsters loose
      if (e.code === "KeyF") toggleSceneAttack(self);
      if (e.code === "KeyV") toggleSceneView(self);
      if (e.code === "KeyM") toggleSceneMap(self);
      if (e.code === "KeyC") toggleSceneCull(self);
      return;
    }
    if (held(self) !== null) self.debugTools.resume();
    if (WALK_KEYS.includes(e.code)) tapWalk(self, e.code, e.timeStamp);
    if (e.code === "KeyJ") self.debugTools.stop();
    const slot = BAR_KEYS.indexOf(e.code);
    const skill = barRows(self.def, BAR)[hud.get().page]?.[slot];
    if (skill !== undefined) cast(self, skill);
    if (e.code === "KeyZ" && !e.repeat) flipPage(self);
    if (
      (e.code === "ShiftLeft" || e.code === "ShiftRight") &&
      may(self, "Dodge")
    )
      dodge(self);
    if (orbiting(self) && e.code === "KeyV") nextView(self);
    if (self.practice && e.code === "KeyT") nextPace(self);
    if (self.practice && e.code === "KeyF") toggleFreeze(self);
    if (e.code === "Space" && may(self, "Jump")) jump(self);
    if (
      e.code === "Tab" &&
      may(self, self.sheathed ? "IdleDraw" : "IdleSheathe")
    )
      toggleSheathe(self);
    if (e.code === "Backquote") self.debugTools.togglePanel();
  });
  on(window, "keyup", (e) => {
    self.keys.delete(e.code);
  });
  on(window, "blur", () => {
    self.keys.clear();
    self.mouse = self.drag = false;
    self.stick = null;
  });
}
