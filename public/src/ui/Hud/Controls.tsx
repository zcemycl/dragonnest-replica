import { useEffect, useState } from "react";
import { useHud } from "@/game";
import { Key } from "../bits";

export function Preview() {
  const pace = useHud((s) => s.pace);
  const speed =
    pace === 0 ? "Stop" : `${pace === 1 ? "1" : pace === 0.5 ? "½" : "¼"}×`;
  const rows: [string[], string][] = [
    [["Drag"], "Orbit"],
    [["Right drag"], "Pan"],
    [["Scroll"], "Zoom"],
    [["V"], "Front, side, back"],
    [["T"], `Slow / stop (${speed})`],
    [["F"], pace === 0 ? "Resume" : "Freeze"],
    [["1", "="], "Skills"],
    [["Click"], "Attack"],
    [["W", "A", "S", "D"], "Walk"],
    [["Q", "E"], "Turn him"],
    [["Esc"], "Menu"],
  ];
  return (
    <dl className="absolute top-5 right-5 hidden grid-cols-[auto_auto] gap-x-3 gap-y-1.5 bg-ink/55 p-4 text-sm md:grid">
      {rows.map(([k, v]) => (
        <div key={v} className="contents">
          <dt className="flex justify-end gap-1">
            {v === "Skills" ? (
              <>
                <Key>1</Key>
                <span>to</span>
                <Key>=</Key>
              </>
            ) : (
              k.map((x) => <Key key={x}>{x}</Key>)
            )}
          </dt>
          <dd className="text-white">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Controls() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 14000);
    return () => clearTimeout(t);
  }, []);
  const debugMode = useHud((s) => s.debug);
  if (!show) return null;
  const rows: [string[], string][] = [
    [["W", "A", "S", "D"], "Ahead, left, back, right"],
    [["Mouse"], "Aim and turn"],
    [["[", "]"], "Turn speed"],
    [["Click"], "Attack"],
    [["Shift"], "Dodge (or tap a direction twice)"],
    [
      ["Right click"],
      "Kicks (Cleric: right leg then left; Archer: Wheel Kick, then in Combat mode Faint Kick). Archer, in a dodge: Air Snipe; in Combat mode Whirl Dash, or Rising Spin by an open foe",
    ],
    [
      ["Space"],
      "Jump. Archer: with a foe in the air, Aerial Step; with a direction in a jump or dodge, handspring",
    ],
    [["Tab"], "Put away / draw weapon"],
    [["1", "="], "Skills"],
    [["Z"], "Switch mode (skill row)"],
    [["Esc"], debugMode ? "Windows and mouse" : "Pause"],
  ];
  return (
    <dl className="absolute top-5 right-5 hidden animate-rise grid-cols-[auto_auto] gap-x-3 gap-y-1.5 bg-ink/55 p-4 text-sm md:grid">
      {rows.map(([k, v]) => (
        <div key={v} className="contents">
          <dt className="flex justify-end gap-1">
            {v === "Skills" ? (
              <>
                <Key>1</Key>
                <span>to</span>
                <Key>0</Key>
                <Key>-</Key>
                <Key>=</Key>
              </>
            ) : (
              k.map((x) => <Key key={x}>{x}</Key>)
            )}
          </dt>
          <dd className="text-white">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
