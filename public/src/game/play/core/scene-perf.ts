import { fpsRange } from "@/utils/fps";
import { hud } from "../../store";
import type { GameHost } from "../host";

/** Seconds of frames to each point of the graph, and how many points it holds. */
const EVERY = 0.1,
  KEEP = 160,
  W = 260,
  H = 70;
/** Removal on, removal off, and the walking view, which removes nothing by sight. */
const COLOR = { on: "#6ee787", off: "#ffa657", walk: "#8ab4ff" };
type Mode = keyof typeof COLOR;

/** Counts a drawn frame, by the wall clock. */
export function countFrame(self: GameHost) {
  const p = self.perf,
    now = performance.now(),
    gap = (now - p.at) / 1000,
    { sceneMap, sceneCull } = hud.get(),
    mode: Mode = !sceneMap ? "walk" : sceneCull ? "on" : "off";
  p.at = now;
  // back from a pause or a hidden tab, or just switched: start the count afresh
  if (gap > 1 || mode !== p.mode) {
    p.mode = mode;
    p.frames = p.time = 0;
    return;
  }
  p.frames++;
  p.time += gap;
  if (p.time < EVERY) return;
  p.points.push({ fps: p.frames / p.time, mode });
  if (p.points.length > KEEP) p.points.shift();
  p.frames = p.time = 0;
}

/** The readout and graph in the bottom left corner. */
export function drawPerf(self: GameHost) {
  const g = self.overlay,
    { points, calls, triangles } = self.perf,
    x = 12,
    y = self.h - H - 104,
    [bottom, top] = fpsRange(points.map((q) => q.fps)),
    fps = points.at(-1)?.fps ?? 0;
  const average = (mode: Mode) => {
    const of = points.filter((q) => q.mode === mode);
    return of.length
      ? (of.reduce((n, q) => n + q.fps, 0) / of.length).toFixed(0)
      : "–";
  };
  g.save();
  g.globalAlpha = 1;
  g.textAlign = "left";
  g.fillStyle = "rgba(8,6,14,.72)";
  g.fillRect(x, y, W + 16, H + 92);
  const on = hud.get().sceneCull;
  g.font = '700 14px "Saira Variable", sans-serif';
  g.fillStyle = on ? COLOR.on : COLOR.off;
  g.fillText(
    `Removal ${on ? "ON" : "OFF"} · C to switch (acts on the map)`,
    x + 8,
    y + H + 84,
  );
  g.font = '700 16px "Saira Variable", sans-serif';
  g.fillStyle = "#ffffff";
  g.fillText(
    `${fps.toFixed(0)} FPS · ${fps ? (1000 / fps).toFixed(1) : "–"} ms`,
    x + 8,
    y + 20,
  );
  g.font = '500 12px "Saira Variable", sans-serif';
  g.fillText(
    `${calls} draw calls · ${(triangles / 1e6).toFixed(2)}M triangles`,
    x + 8,
    y + 37,
  );
  const gy = y + 45,
    at = (fps: number) => gy + H - ((fps - bottom) / (top - bottom)) * H;
  g.strokeStyle = "rgba(255,255,255,.2)";
  g.lineWidth = 1;
  // the axis fits what the graph now holds, so small dips show
  for (const mark of [bottom, (bottom + top) / 2, top]) {
    g.beginPath();
    g.moveTo(x + 8, at(mark));
    g.lineTo(x + 8 + W, at(mark));
    g.stroke();
    g.fillText(`${Math.round(mark)}`, x + W - 8, at(mark) - 2);
  }
  g.lineWidth = 2;
  for (let i = 1; i < points.length; i++) {
    g.strokeStyle = COLOR[points[i].mode];
    g.beginPath();
    g.moveTo(x + 8 + ((i - 1) / (KEEP - 1)) * W, at(points[i - 1].fps));
    g.lineTo(x + 8 + (i / (KEEP - 1)) * W, at(points[i].fps));
    g.stroke();
  }
  // the averages of what the graph now shows
  let lx = x + 8;
  for (const [mode, name] of [
    ["on", "Removal on"],
    ["off", "off"],
    ["walk", "walking"],
  ] as const) {
    const label = `${name} ${average(mode)}`;
    g.fillStyle = COLOR[mode];
    g.fillText(label, lx, gy + H + 18);
    lx += g.measureText(label).width + 14;
  }
  g.restore();
}
