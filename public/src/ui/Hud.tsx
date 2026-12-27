import { useEffect, useState } from "react";
import { DebugPanel } from "@/components";
import {
  MOUSE_MAX,
  barRows,
  classById,
  skillMove,
  useHud,
  type Game,
} from "@/game";
import { useDebug, useOnlyMove } from "@/hooks";
import { Key, SkillIcon, css, tintVars } from "./bits";
import { TouchControls } from "./Touch";

/** Name, ribbon and a line of light running to the skill's emblem. */
function SkillBanner() {
  const b = useHud((s) => s.banner),
    touch = useHud((s) => s.touch);
  if (!b) return null;
  return (
    <div
      key={b.id}
      className={`absolute inset-x-4 animate-banner md:inset-x-10 ${touch ? "top-[22%]" : "bottom-36 md:bottom-40"}`}
      style={tintVars(b.tint)}
    >
      <p
        className={`wide font-semibold text-white uppercase [text-shadow:0_1px_6px_rgb(0_0_0/0.9)] ${b.awakening ? "text-2xl md:text-4xl" : "text-lg md:text-2xl"}`}
      >
        {b.name}
      </p>
      <div className="mt-1 flex items-center">
        <span className="ribbon bg-linear-to-b from-(--tint) to-(--deep) px-5 py-1 text-sm font-semibold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">
          {b.ribbon}
        </span>
        <span className="h-0.5 flex-1 origin-left animate-line bg-linear-to-r from-(--tint) to-(--core) shadow-[0_0_12px_2px_var(--tint)]" />
        <span className="grid size-12 animate-badge place-items-center rounded-full border-2 border-(--tint) bg-ink/80 text-(--core) shadow-[0_0_18px_var(--tint)]">
          <SkillIcon kind={b.kind} className="size-6" />
        </span>
      </div>
    </div>
  );
}

const BAR_LABELS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="];

/** The bar along the bottom: twelve slots on 1-0, - and =; Z switches to the next row; R is the awakening, when the class has one. */
function Skills({ game }: { game: Game }) {
  const c = classById(useHud((s) => s.classId)),
    cds = useHud((s) => s.cds),
    gauge = useHud((s) => s.gauge),
    page = useHud((s) => s.page),
    only = useOnlyMove()?.[1], // debug mode: the picked move turns the others off
    ready = gauge >= 100;
  const rows = barRows(c, BAR_LABELS.length),
    pages = rows.length;
  return (
    <div className="pointer-events-auto flex items-end gap-1.5 md:gap-2">
      {pages > 1 && (
        <button
          type="button"
          tabIndex={-1}
          title="Switch to the other row of skills"
          onClick={() => game.flipPage()}
          className="mr-1 flex h-13 w-10 flex-col items-center justify-center rounded-md border border-bone/30 bg-ink/75 text-white md:h-14"
        >
          <span className="rounded-sm bg-bone/20 px-1 text-xs font-bold">
            Z
          </span>
          <span className="mt-1 text-xs tabular-nums">
            {c.modes?.[page] ?? `${page + 1}/${pages}`}
          </span>
        </button>
      )}
      {BAR_LABELS.map((key, slot) => {
        const i = rows[page]?.[slot] ?? -1,
          s = c.skills[i];
        if (!s)
          return (
            <span
              key={key}
              className="relative grid size-11 place-items-center rounded-md border border-bone/10 bg-ink/40 md:size-14"
            >
              <span className="absolute top-0.5 left-1.5 text-xs font-bold text-bone/40">
                {key}
              </span>
            </span>
          );
        const k = (cds[i] ?? 0) / s.cd,
          off = !!only && skillMove(s) !== only;
        return (
          <button
            key={key}
            type="button"
            tabIndex={-1}
            title={`${s.name}: ${s.desc}`}
            disabled={off}
            onClick={() => game.cast(i)}
            className={`relative grid size-11 place-items-center overflow-hidden rounded-md border bg-ink/75 md:size-14 ${off ? "opacity-20 grayscale" : ""}`}
            style={{ borderColor: css(s.tint[1]), color: css(s.tint[0]) }}
          >
            <span
              className="absolute inset-0 opacity-50"
              style={{
                background: `radial-gradient(circle at 50% 35%, ${css(s.tint[1])}, ${css(s.tint[2])} 70%)`,
              }}
            />
            <SkillIcon
              kind={s.steps[0].kind}
              className="relative size-6 md:size-7"
            />
            {k > 0 && (
              <>
                <span
                  className="absolute inset-0"
                  style={{
                    background: `conic-gradient(rgb(5 7 13 / 0.82) ${k * 360}deg, transparent 0)`,
                  }}
                />
                <span className="absolute text-lg font-bold text-white tabular-nums">
                  {Math.ceil(cds[i])}
                </span>
              </>
            )}
            <span className="absolute top-0.5 left-1.5 text-xs font-bold text-white">
              {key}
            </span>
          </button>
        );
      })}
      {c.awakening && (
        <button
          type="button"
          tabIndex={-1}
          title={`${c.awakening.name}: ${c.awakening.desc}`}
          disabled={!!only && skillMove(c.awakening) !== only}
          onClick={() => game.cast("ult")}
          style={tintVars(c.tint)}
          className={`relative ml-1 grid size-14 place-items-center rounded-full md:size-18 ${ready ? "animate-ready text-white" : "text-bone/45"}`}
        >
          <span
            className="absolute inset-0 rounded-full"
            style={{
              background: `conic-gradient(var(--tint) ${gauge * 3.6}deg, rgb(239 230 212 / 0.15) 0)`,
            }}
          />
          <span
            className="absolute inset-1.5 rounded-full bg-ink"
            style={
              ready
                ? {
                    background:
                      "radial-gradient(circle, var(--tint), var(--deep))",
                  }
                : undefined
            }
          />
          <SkillIcon kind="finisher" className="relative size-7 md:size-9" />
          <span className="absolute -top-1.5 rounded-sm bg-ink px-1.5 text-xs font-bold text-white">
            R
          </span>
        </button>
      )}
    </div>
  );
}

function Vitals() {
  const hp = useHud((s) => s.hp),
    max = useHud((s) => s.maxHp),
    ward = useHud((s) => s.ward),
    arrows = useHud((s) => s.arrows),
    c = classById(useHud((s) => s.classId)),
    k = hp / max;
  return (
    <div className="w-56 md:w-72">
      <div className="mb-1 flex items-baseline justify-between [text-shadow:0_1px_4px_rgb(0_0_0/0.9)]">
        <span className="wide font-bold text-white">
          {c.name}
          {ward > 0 && (
            <span
              className="ml-2 text-sm font-semibold text-[#9cc4ff]"
              aria-label={`Ward: ${ward} parries left`}
            >
              Ward ×{ward}
            </span>
          )}
          {arrows > 0 && (
            <span
              className="ml-2 text-sm font-semibold text-[#b8f59a] tabular-nums"
              aria-label={`Sniper Stand: ${arrows} arrows left`}
            >
              Arrows ×{arrows}
            </span>
          )}
        </span>
        <span className="text-sm font-semibold text-white tabular-nums">
          {Math.ceil(hp)} / {max}
        </span>
      </div>
      <div
        className="relative h-4 -skew-x-20 overflow-hidden border border-white/30 bg-ink/80"
        role="progressbar"
        aria-label="Health"
        aria-valuenow={Math.ceil(hp)}
        aria-valuemax={max}
      >
        <span
          className="absolute inset-y-0 left-0 bg-white/70 transition-[width] duration-700"
          style={{ width: `${k * 100}%` }}
        />
        <span
          className={`absolute inset-y-0 left-0 bg-linear-to-b ${k < 0.3 ? "from-[#ff9a7a] to-[#c01a1a]" : "from-[#b8f27a] to-[#3a9a2a]"}`}
          style={{ width: `${k * 100}%` }}
        />
      </div>
    </div>
  );
}

function Combo() {
  const n = useHud((s) => s.combo);
  if (n < 3) return null;
  return (
    <div className="absolute top-[42%] right-6 text-right italic md:right-12">
      <span
        key={n}
        className="inline-block animate-pop text-6xl font-extrabold text-white tabular-nums [text-shadow:0_0_22px_#ff8a1e,0_3px_0_#7a2a04] md:text-8xl"
      >
        {n}
      </span>
      <span className="wide block text-lg font-bold text-gold [text-shadow:0_2px_4px_black]">
        hits
      </span>
    </div>
  );
}

function Boss() {
  const b = useHud((s) => s.boss),
    touch = useHud((s) => s.touch);
  if (!b) return null;
  return (
    <div
      className={`absolute inset-x-0 mx-auto animate-rise text-center ${touch ? "top-2 w-[min(40rem,42vw)]" : "top-5 w-[min(40rem,80vw)]"}`}
    >
      <p className="font-title text-lg text-gold [text-shadow:0_2px_6px_black] md:text-xl">
        {b.name}
      </p>
      <div
        className="relative mt-1 h-3.5 overflow-hidden border border-gold/60 bg-ink/80"
        role="progressbar"
        aria-label={b.name}
        aria-valuenow={Math.ceil((b.hp / b.max) * 100)}
      >
        <span
          className="absolute inset-y-0 left-0 bg-gold/80 transition-[width] duration-700"
          style={{ width: `${(b.hp / b.max) * 100}%` }}
        />
        <span
          className="absolute inset-y-0 left-0 bg-linear-to-b from-[#ff8a5a] to-[#a0101a]"
          style={{ width: `${(b.hp / b.max) * 100}%` }}
        />
      </div>
    </div>
  );
}

function Notice() {
  const n = useHud((s) => s.notice),
    paused = useHud((s) => s.paused);
  if (!n || paused) return null;
  return (
    <div
      key={n.id}
      className="absolute inset-x-4 top-[20%] animate-notice text-center"
    >
      <p className="gilded text-4xl md:text-7xl">{n.text}</p>
      <p className="wide mt-2 text-base text-white [text-shadow:0_1px_6px_black] md:text-xl">
        {n.sub}
      </p>
    </div>
  );
}

function Wave() {
  const w = useHud((s) => s.wave),
    all = useHud((s) => s.waves),
    foes = useHud((s) => s.foes),
    boss = useHud((s) => !!s.boss),
    touch = useHud((s) => s.touch);
  if (!w) return null;
  return (
    <div
      className={`absolute font-semibold text-white [text-shadow:0_1px_5px_black] ${touch ? "top-16 left-3 text-sm" : `left-5 md:left-8 ${boss ? "top-20 md:top-6" : "top-5"}`}`}
    >
      <p className="wide">
        Wave {w} of {all}
      </p>
      <p className="text-sm text-bone/90 tabular-nums">{foes} standing</p>
    </div>
  );
}

function MouseSpeed() {
  const n = useHud((s) => s.mouse),
    id = useHud((s) => s.mouseNote),
    paused = useHud((s) => s.paused),
    [seen] = useState(id);
  if (id === seen) return null; // only after a change, not at the start of every run
  return (
    <div
      key={id}
      role="status"
      className={`${paused ? "invisible" : ""} absolute inset-x-0 bottom-36 mx-auto w-56 animate-note bg-ink/75 px-4 py-2.5 text-sm text-white`}
    >
      <p className="flex justify-between">
        <span>Turn speed</span>
        <span className="font-bold tabular-nums">{n}</span>
      </p>
      <div className="mt-1.5 h-1.5 bg-white/20">
        <span
          className="block h-full bg-gold"
          style={{ width: `${(n / MOUSE_MAX) * 100}%` }}
        />
      </div>
    </div>
  );
}

function Preview() {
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

function Controls() {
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
      "In a dodge: Air Snipe; in Combat mode Whirl Dash, or Rising Spin by an open foe",
    ],
    [["Space"], "Jump"],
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

/** Debug mode with its windows hidden: what is being tested, and the way back to the windows and the mouse. */
function DebugBar({ game }: { game: Game }) {
  const pick = useOnlyMove();
  return (
    <div className="pointer-events-auto absolute inset-x-0 top-5 mx-auto flex w-fit items-center gap-3 bg-ink/75 px-4 py-2 text-sm text-white">
      {pick && (
        <span>
          Only <b className="text-gold">{pick[0]}</b> · click to play
        </span>
      )}
      <button
        type="button"
        tabIndex={-1}
        className="hover:text-gold"
        onClick={() => game.debugTools.togglePanel()}
      >
        <Key>`</Key> or <Key>Esc</Key> Windows and mouse
      </button>
    </div>
  );
}

export function Hud({ game }: { game: Game }) {
  const hurt = useHud((s) => s.hurt),
    practice = useHud((s) => s.practice),
    debugMode = useHud((s) => s.debug),
    windows = useDebug((s) => s.open) && debugMode, // the debug windows take the key list's corner
    touch = useHud((s) => s.touch);
  return (
    <div className="pointer-events-none absolute inset-0">
      {hurt > 0 && (
        <div
          key={hurt}
          className="absolute inset-0 animate-hurt shadow-[inset_0_0_140px_30px_rgb(200_0_20/0.8)]"
        />
      )}
      {touch && <TouchControls game={game} />}
      {practice ? (
        !touch && <Preview />
      ) : (
        <>
          <Wave />
          <Boss />
          <Combo />
          {!touch && !windows && <Controls />}
        </>
      )}
      <Notice />
      <MouseSpeed />
      {debugMode && !windows && <DebugBar game={game} />}
      {debugMode && <DebugPanel game={game} />}
      <SkillBanner />
      {touch ? (
        <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] origin-top-left scale-85">
          <Vitals />
        </div>
      ) : (
        <>
          <div className="absolute bottom-24 left-4 md:bottom-28 md:left-8">
            <Vitals />
          </div>
          <div className="absolute inset-x-0 bottom-3 flex justify-center md:bottom-4">
            <Skills game={game} />
          </div>
        </>
      )}
    </div>
  );
}
