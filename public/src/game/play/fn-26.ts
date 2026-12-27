import * as THREE from "three";
import { ARENAS } from "../arenas";
import { hud } from "../store";
import { SNIPER } from "@/constants";
import { damp, rand, smooth } from "../util";
import type { GameHost } from "./host";
import { POP } from "./defs-1";
import { POP_ROWS } from "./defs-2";
import { aim } from "./fn-5";
import { maxHp } from "./fn-3";
import { orbiting } from "./fn-1";

export function drawOverlay(self: GameHost, dt: number) {
  const g = self.overlay,
    v = new THREE.Vector3();
  g.clearRect(0, 0, self.w, self.h);
  if (self.cut > 0 || hud.get().phase !== "play") return;
  const at = (p: THREE.Vector3) => {
    v.copy(p).project(self.camera);
    return v.z > 1
      ? null
      : ([(v.x * 0.5 + 0.5) * self.w, (0.5 - v.y * 0.5) * self.h] as const);
  };
  for (const f of self.foes) {
    if (!f.alive || f.kind === "boss" || f.hpShown <= 0) continue;
    const s = at(f.center().setY(f.pos.y + f.rig.spec.scale * 1.75));
    if (!s) continue;
    const w = f.heavy ? 74 : 46,
      k = f.hp / f.maxHp;
    g.globalAlpha = Math.min(1, f.hpShown * 2);
    g.fillStyle = "rgba(8,6,14,.75)";
    g.fillRect(s[0] - w / 2 - 1, s[1] - 1, w + 2, 6);
    g.fillStyle = "#f0503a";
    g.fillRect(s[0] - w / 2, s[1], w * k, 4);
  }
  const head = self.sniper && at(self.heroPos.clone().setY(self.heroPos.y + 2));
  if (head) {
    // the sniper's aim sign over her head: a scope's ring and hairs
    const [x, y] = head;
    g.globalAlpha = 1;
    g.lineCap = "round";
    for (const [w, c] of [
      [5, "rgba(8,6,14,.75)"],
      [2, `#${SNIPER.tint[1].toString(16).padStart(6, "0")}`],
    ] as const) {
      g.lineWidth = w;
      g.strokeStyle = c;
      g.beginPath();
      g.arc(x, y, 10, 0, Math.PI * 2);
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        g.moveTo(x + i * 5, y + j * 5);
        g.lineTo(x + i * 15, y + j * 15);
      }
      g.moveTo(x, y);
      g.lineTo(x, y);
      g.stroke();
    }
  }
  if (!self.shot && !self.ended && !orbiting(self)) {
    // crosshair, red while it is on a foe
    const x = self.w / 2,
      y = self.h / 2,
      hot = !!aim(self).foe,
      gap = hot ? 5 : 7;
    g.globalAlpha = 1;
    g.lineCap = "round";
    for (const [w, c] of [
      [5, "rgba(8,6,14,.7)"],
      [2, hot ? "#ff5540" : "#ffffff"],
    ] as const) {
      g.lineWidth = w;
      g.strokeStyle = c;
      g.beginPath();
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        g.moveTo(x + i * gap, y + j * gap);
        g.lineTo(x + i * (gap + 7), y + j * (gap + 7));
      }
      g.moveTo(x, y);
      g.lineTo(x, y + 0.01);
      g.stroke();
    }
  }
  g.textAlign = "center";
  g.lineJoin = "round";
  self.pops = self.pops.filter((p) => {
    p.t += dt;
    if (p.t > 0.85) return false;
    const s = at(p.p);
    if (!s) return true;
    const k = p.t / 0.85,
      pop = 1 + Math.max(0, 1 - p.t * 9) * 0.9,
      size =
        (p.color
          ? p.color === "steel"
            ? 18
            : 28
          : p.crit
            ? 34
            : p.hostile
              ? 26
              : 22) * pop,
      y = s[1] - 52 * (1 - (1 - k) ** 3) - (p.row ?? 0) * POP_ROWS.height;
    g.globalAlpha = 1 - smooth(0.6, 1, k);
    g.font = `italic 800 ${size}px "Saira Variable", sans-serif`;
    g.lineWidth = size * 0.2;
    g.strokeStyle = p.color
      ? POP[p.color][1]
      : p.crit
        ? "#6a1404"
        : p.hostile
          ? "#3a0008"
          : "#1a1428";
    g.strokeText(p.text, s[0] + p.dx * (0.4 + k), y);
    g.fillStyle = p.color
      ? POP[p.color][0]
      : p.crit
        ? "#ffd23e"
        : p.hostile
          ? "#ff5a5a"
          : "#ffffff";
    g.fillText(p.text, s[0] + p.dx * (0.4 + k), y);
    return true;
  });
  g.globalAlpha = 1;
}

export function pushHud(self: GameHost) {
  const bosses = self.foes.filter((f) => f.kind === "boss" && f.alive);
  hud.set({
    ward: self.parries,
    arrows: self.sniper?.left ?? 0,
    hp: self.hp,
    maxHp: maxHp(self),
    gauge: self.gauge,
    cds: [...self.cds],
    combo: self.combo,
    bestCombo: self.best,
    kills: self.kills,
    damage: self.damage,
    time: self.time,
    foes: self.foes.filter((f) => f.alive).length,
    boss: bosses.length
      ? {
          name: ARENAS[hud.get().arena].boss,
          hp: bosses.reduce((n, f) => n + Math.max(0, f.hp), 0),
          max: bosses.reduce((n, f) => n + f.maxHp, 0),
        }
      : null,
  });
}

export function orbitCamera(self: GameHost, dt: number) {
  const o = self.orb,
    H = self.heroPos;
  o.at.x = damp(o.at.x, H.x + o.pan.x, 8, dt);
  o.at.z = damp(o.at.z, H.z + o.pan.z, 8, dt);
  o.at.y = damp(o.at.y, H.y + 1 + o.pan.y, 6, dt);
  const c = Math.cos(o.pitch),
    d = o.dist * (self.dimT > 0 ? 1.35 : 1);
  self.camera.position.set(
    o.at.x + Math.sin(o.yaw) * c * d,
    o.at.y + Math.sin(o.pitch) * d,
    o.at.z + Math.cos(o.yaw) * c * d,
  );
  self.camera.position.y = Math.max(
    self.camera.position.y,
    self.world!.height(self.camera.position.x, self.camera.position.z) + 0.15,
  );
  const s = self.trauma * self.trauma * 0.15;
  self.camera.position.add(
    new THREE.Vector3(rand(-s, s), rand(-s, s), rand(-s, s)),
  );
  self.camera.lookAt(o.at);
  self.center.set(0.5, 0.5);
}
