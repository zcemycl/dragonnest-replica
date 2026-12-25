import { useEffect, useRef, useState } from "react";
import { classById, useHud, type Game, type Skill } from "@/game";
import { SkillIcon, css, tintVars } from "./bits";

/** Phones and tablets. The left of the screen is a move stick that appears where the thumb lands; the rest turns the
 *  view as the mouse does. Attack, dodge, jump and the awakening sit at the right thumb; every skill is a labelled tile
 *  on a strip along the bottom, which scrolls sideways when the kit is long. */

const STICK = 56; // px from the stick's centre to full push
const STICK_SIDE = 0.45; // the share of the screen's width, from the left, where a touch grabs the stick
const SKILL_HOLD = 90; // ms a finger rests on a skill before it casts; a quicker swipe scrolls the strip instead

/** Safe-area insets (notches, home bar) as the edges of the controls' box. */
const SAFE: React.CSSProperties = {
  top: "env(safe-area-inset-top, 0px)",
  right: "env(safe-area-inset-right, 0px)",
  bottom: "env(safe-area-inset-bottom, 0px)",
  left: "env(safe-area-inset-left, 0px)",
};

function Pads({ game }: { game: Game }) {
  const stick = useRef<{ id: number; x: number; y: number } | null>(null),
    looks = useRef(new Map<number, { x: number; y: number }>());
  const [knob, setKnob] = useState<{
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);
  const end = (e: React.PointerEvent) => {
    if (stick.current?.id === e.pointerId) {
      stick.current = null;
      game.setStick(null);
      setKnob(null);
    }
    looks.current.delete(e.pointerId);
  };
  return (
    <div
      className="pointer-events-auto absolute inset-0 touch-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        if (!stick.current && e.clientX < window.innerWidth * STICK_SIDE) {
          stick.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          setKnob({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
        } else looks.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }}
      onPointerMove={(e) => {
        const s = stick.current;
        if (s?.id === e.pointerId) {
          let dx = e.clientX - s.x,
            dy = e.clientY - s.y;
          const d = Math.hypot(dx, dy);
          if (d > STICK) {
            dx *= STICK / d;
            dy *= STICK / d;
          }
          game.setStick(-dx / STICK, -dy / STICK);
          setKnob({ x: s.x, y: s.y, dx, dy });
          return;
        }
        const l = looks.current.get(e.pointerId);
        if (!l) return;
        game.touchLook(e.clientX - l.x, e.clientY - l.y, e.timeStamp);
        l.x = e.clientX;
        l.y = e.clientY;
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {knob ? (
        <div
          className="absolute size-32 -translate-1/2 rounded-full border-2 border-white/30 bg-ink/30"
          style={{ left: knob.x, top: knob.y }}
        >
          <div
            className="absolute top-1/2 left-1/2 size-14 -translate-1/2 rounded-full border-2 border-white/60 bg-white/25"
            style={{ marginLeft: knob.dx, marginTop: knob.dy }}
          />
        </div>
      ) : (
        <div
          aria-hidden
          className="absolute bottom-6 left-8 grid size-28 place-items-center rounded-full border-2 border-white/15 text-xs text-white/40"
        >
          Move
        </div>
      )}
    </div>
  );
}

/** A round button that acts while it is held (on = finger down). */
function Round({
  label,
  size,
  on,
  children,
  className = "",
  style,
}: {
  label: string;
  size: string;
  on: (down: boolean) => void;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [down, setDown] = useState(false);
  const up = () => {
    if (down) {
      setDown(false);
      on(false);
    }
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      style={style}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDown(true);
        on(true);
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
      className={`pointer-events-auto absolute grid touch-none place-items-center rounded-full border-2 text-white transition-transform select-none ${down ? "scale-90" : ""} ${size} ${className}`}
    >
      {children}
    </button>
  );
}

function Actions({ game }: { game: Game }) {
  const c = classById(useHud((s) => s.classId)),
    gauge = useHud((s) => s.gauge),
    ready = gauge >= 100;
  return (
    <div className="absolute right-3 bottom-3 size-52" style={tintVars(c.tint)}>
      <Round
        label="Attack"
        size="size-24"
        on={(d) => game.setAttack(d)}
        className="right-0 bottom-0 border-(--tint) bg-ink/55 shadow-[0_0_20px_var(--tint)]"
      >
        <SkillIcon kind="finisher" className="size-10 text-(--core)" />
      </Round>
      <Round
        label="Dodge"
        size="size-16"
        on={(d) => d && game.touchDodge()}
        className="right-28 bottom-1 border-white/40 bg-ink/55"
      >
        <span className="text-xs font-bold">Dodge</span>
      </Round>
      <Round
        label="Jump"
        size="size-16"
        on={(d) => d && game.touchJump()}
        className="right-4 bottom-28 border-white/40 bg-ink/55"
      >
        <span className="text-xs font-bold">Jump</span>
      </Round>
      {c.awakening && (
        <Round
          label={`${c.awakening.name} (awakening)`}
          size="size-16"
          on={(d) => d && game.cast("ult")}
          className={`right-24 bottom-22 border-(--tint) ${ready ? "animate-ready" : "opacity-60"}`}
          style={{
            background: ready
              ? "radial-gradient(circle, var(--tint), var(--deep))"
              : `conic-gradient(var(--tint) ${gauge * 3.6}deg, rgb(5 7 13 / 0.7) 0)`,
          }}
        >
          <SkillIcon kind="nova" className="size-7" />
        </Round>
      )}
    </div>
  );
}

function SkillTile({
  game,
  s,
  i,
  cd,
}: {
  game: Game;
  s: Skill;
  i: number;
  cd: number;
}) {
  const timer = useRef(0),
    cast = useRef(false),
    [down, setDown] = useState(false);
  const go = () => {
    if (cast.current) return;
    cast.current = true;
    game.holdSkill(i, true);
  };
  const stop = (fire: boolean) => {
    clearTimeout(timer.current);
    setDown(false);
    if (fire) go(); // a quick tap: cast now
    if (cast.current) game.holdSkill(i, false);
    cast.current = false;
  };
  const k = cd / s.cd;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`${s.name}: ${s.desc}`}
      onPointerDown={() => {
        cast.current = false;
        setDown(true);
        timer.current = window.setTimeout(go, SKILL_HOLD);
      }}
      onPointerUp={() => stop(true)}
      onPointerCancel={() => stop(false)}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex w-[4.25rem] shrink-0 snap-start flex-col items-center gap-1 transition-transform select-none ${down ? "scale-92" : ""}`}
    >
      <span
        className="relative grid size-13 place-items-center overflow-hidden rounded-lg border-2 bg-ink/75"
        style={{ borderColor: css(s.tint[1]), color: css(s.tint[0]) }}
      >
        <span
          className="absolute inset-0 opacity-50"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${css(s.tint[1])}, ${css(s.tint[2])} 70%)`,
          }}
        />
        <SkillIcon kind={s.steps[0].kind} className="relative size-7" />
        {k > 0 && (
          <>
            <span
              className="absolute inset-0"
              style={{
                background: `conic-gradient(rgb(5 7 13 / 0.82) ${k * 360}deg, transparent 0)`,
              }}
            />
            <span className="absolute text-lg font-bold text-white tabular-nums">
              {Math.ceil(cd)}
            </span>
          </>
        )}
      </span>
      <span className="line-clamp-2 w-full text-center text-[0.68rem] leading-tight font-semibold text-white [text-shadow:0_1px_3px_black]">
        {s.name}
      </span>
    </button>
  );
}

/** Every skill of the class, in order, each with its name: no pages to flip on a phone. */
function Strip({ game }: { game: Game }) {
  const c = classById(useHud((s) => s.classId)),
    cds = useHud((s) => s.cds);
  return (
    <div className="pointer-events-auto absolute bottom-2 flex touch-pan-x snap-x gap-1 overflow-x-auto overscroll-x-contain rounded-xl bg-ink/35 p-1.5 [scrollbar-width:none] landscape:right-56 landscape:left-[24%] portrait:inset-x-2 portrait:bottom-56">
      {c.skills.map((s, i) => (
        <SkillTile key={s.name} game={game} s={s} i={i} cd={cds[i] ?? 0} />
      ))}
    </div>
  );
}

function TopButtons({ game }: { game: Game }) {
  const practice = useHud((s) => s.practice),
    pace = useHud((s) => s.pace),
    [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const btn =
    "pointer-events-auto grid h-10 min-w-10 place-items-center rounded-lg border border-white/30 bg-ink/60 px-2.5 text-sm font-semibold text-white";
  return (
    <div className="absolute top-2 right-2 flex gap-2">
      {practice && (
        <button type="button" className={btn} onClick={() => game.touchView()}>
          View
        </button>
      )}
      {practice && (
        <button type="button" className={btn} onClick={() => game.touchPace()}>
          {pace === 0 ? "Stop" : pace === 1 ? "1×" : pace === 0.5 ? "½×" : "¼×"}
        </button>
      )}
      {practice && (
        <button
          type="button"
          className={btn}
          onClick={() => game.touchFreeze()}
        >
          {pace === 0 ? "Resume" : "Freeze"}
        </button>
      )}
      {document.fullscreenEnabled && (
        <button
          type="button"
          className={btn}
          aria-label={full ? "Leave full screen" : "Full screen"}
          onClick={() =>
            (full
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
            ).catch(() => undefined)
          }
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            {full ? (
              <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
            ) : (
              <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />
            )}
          </svg>
        </button>
      )}
      <button
        type="button"
        className={btn}
        aria-label="Pause"
        onClick={() => game.setPaused(true)}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="currentColor"
          aria-hidden
        >
          <rect x="6" y="4" width="4" height="16" rx="1" />
          <rect x="14" y="4" width="4" height="16" rx="1" />
        </svg>
      </button>
    </div>
  );
}

/** Held sideways the arena shows more: a hint for the first seconds when the phone is upright. */
function Sideways() {
  const [show, setShow] = useState(
    () => matchMedia("(orientation: portrait)").matches,
  );
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 6000);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <p className="absolute inset-x-0 top-16 mx-auto w-fit animate-rise rounded-full bg-ink/70 px-4 py-1.5 text-sm text-white">
      Turn your phone sideways for a wider view
    </p>
  );
}

export function TouchControls({ game }: { game: Game }) {
  return (
    <div className="pointer-events-none absolute" style={SAFE}>
      <Pads game={game} />
      <Strip game={game} />
      <Actions game={game} />
      <TopButtons game={game} />
      <Sideways />
    </div>
  );
}
