import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  baseClip,
  classById,
  clipFrames,
  curveAt,
  debug,
  isTuned,
  useDebug,
  useHud,
  type Game,
  type Hit,
  type Warp,
} from "@/game";

const SPEED = { min: 0.1, max: 2, step: 0.05 },
  BRIGHT = { min: 0.3, max: 2.5, step: 0.05 };

/** The moves to pick from, by the names the game uses, and the clip each plays (skills come from the class). */
const MOVES: [group: string, moves: [name: string, clip: string][]][] = [
  [
    "Basics",
    [
      ["Idle", "IdleFight"],
      ["Walk ahead", "WalkForward"],
      ["Run", "Run"],
      ["Walk back", "WalkBack"],
      ["Walk left", "WalkLeft"],
      ["Walk right", "WalkRight"],
      ["Dodge", "Dodge"],
      ["Jump", "Jump"],
    ],
  ],
  [
    "Attacks",
    [
      ["Attack 1", "Combo1"],
      ["Attack 2", "Combo2"],
      ["Attack 3", "Combo3"],
      ["Finisher", "Combo4"],
      ["Shield blow", "ShieldBlow"],
    ],
  ],
  [
    "Weapon away (Tab)",
    [
      ["Put away", "IdleSheathe"],
      ["Idle, weapon away", "IdleUnarmed"],
      ["Run, weapon away", "RunUnarmed"],
      ["Draw", "IdleDraw"],
    ],
  ],
  [
    "Guard",
    [
      ["Guard stance", "GuardHold"],
      ["Guard walk", "GuardForward"],
      ["Parry", "Parry"],
    ],
  ],
  [
    "Reactions",
    [
      ["Hurt", "Hurt"],
      ["Stagger", "Stagger"],
      ["Knocked into the air", "Air"],
      ["Knocked down", "Down"],
      ["Get up", "Rise"],
    ],
  ],
];

/** The known phases of some moves, from the art scripts' timings (frames, 30 fps): guides under the speed graph. */
const PHASES: Record<string, { cuts: number[]; names: string[] }> = {
  Combo1: { cuts: [7, 13], names: ["Wind-up", "Strike", "Recovery"] },
  Combo2: { cuts: [7, 13], names: ["Wind-up", "Strike", "Recovery"] },
  Combo3: { cuts: [7, 13], names: ["Wind-up", "Strike", "Recovery"] },
  Combo4: { cuts: [13, 20], names: ["Wind-up", "Slam", "Recovery"] },
  S03_GroundFist: {
    cuts: [10, 29, 37],
    names: ["Mace to hip", "Hand raised", "Cross falls", "Mace back"],
  },
  S07_AegisBrace: {
    cuts: [10, 24, 34],
    names: ["Mace to hip", "Down", "Rise", "Mace back"],
  },
  IdleSheathe: { cuts: [13], names: ["Mace to hip", "Hands down"] },
  IdleDraw: { cuts: [17], names: ["Step back, reach", "Mace up"] },
  Jump: { cuts: [7, 17], names: ["Take-off", "In the air", "Landing"] },
};

/** Monsters debug mode can drop, by the names players know them by. */
const MONSTERS: [name: string, kind: Parameters<Game["debugDrop"]>[0]][] = [
  ["Goblin", "grunt"],
  ["Goblin thrower", "thrower"],
  ["Pig", "brute"],
  ["Ox (boss)", "boss"],
];

/** Drop monsters in front of the hero, choose whether they walk and attack or stand still, clear them. */
function Monsters({ game }: { game: Game }) {
  const move = useDebug((s) => s.monstersMove);
  const seg = (on: boolean) =>
    `px-2 py-1 ${on ? "bg-gold text-ink" : "bg-bone/10 hover:text-gold"}`;
  return (
    <div className="flex flex-col gap-1.5 border-t border-bone/15 pt-2">
      <div className="text-bone/70">Monsters (they never lose health)</div>
      <div className="flex flex-wrap gap-1">
        {MONSTERS.map(([n, k]) => (
          <button
            key={k}
            type="button"
            className="bg-bone/10 px-2 py-1 hover:text-gold"
            title={`Drop a ${n} in front of the hero`}
            onClick={() => game.debugDrop(k)}
          >
            + {n}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          className={seg(!move)}
          onClick={() => game.debugMonstersMove(false)}
        >
          Standing still
        </button>
        <button
          type="button"
          className={seg(move)}
          onClick={() => game.debugMonstersMove(true)}
        >
          Moving and attacking
        </button>
        <button
          type="button"
          className="ml-auto bg-bone/10 px-2 py-1 hover:text-gold"
          onClick={() => game.debugClearMonsters()}
        >
          Clear all
        </button>
      </div>
    </div>
  );
}

/** Typing here (a slider's arrow keys) must not walk, cast or attack; ` still hides the panel. */
function keep(e: KeyboardEvent) {
  if (e.code === "Backquote") e.preventDefault();
  else e.stopPropagation();
}

const btn = "bg-bone/10 px-2 py-1 hover:text-gold disabled:opacity-40";

function Slider({
  label,
  hint,
  value,
  range,
  onChange,
}: {
  label: ReactNode;
  hint?: string;
  value: number;
  range: { min: number; max: number; step: number };
  onChange: (v: number) => void;
}) {
  return (
    <label className="grid grid-cols-[minmax(0,1fr)_8rem_3.2rem_1.2rem] items-center gap-2 py-0.5">
      <span className="truncate">
        {label}
        {hint && <span className="ml-1 text-bone/45">{hint}</span>}
      </span>
      <input
        type="range"
        className="accent-gold"
        {...range}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="text-right tabular-nums">×{value.toFixed(2)}</span>
      <button
        type="button"
        className={value === 1 ? "invisible" : "text-bone/70 hover:text-gold"}
        title="Back to ×1"
        onClick={() => onChange(1)}
      >
        ↺
      </button>
    </label>
  );
}

/** A plain number slider with its unit (the hit settings). */
function Num({
  label,
  value,
  min,
  max,
  step,
  unit = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="grid grid-cols-[4.2rem_minmax(0,1fr)_3.4rem] items-center gap-2">
      <span className="text-bone/70">{label}</span>
      <input
        type="range"
        className="accent-cyan-300"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="text-right tabular-nums">
        {Number.isInteger(step) ? value : value.toFixed(1)}
        {unit}
      </span>
    </label>
  );
}

// the speed graph: frames across, speed up (log scale, so ×0.5 and ×2 sit as far from ×1)
const GW = 392,
  GH = 150,
  PAD = { l: 30, r: 8, t: 8, b: 18 },
  LO = Math.log2(0.1),
  HI = Math.log2(4),
  GRID = [0.25, 0.5, 1, 2, 4];
const snap = (v: number) => {
  const r = Math.round(v * 20) / 20;
  return Math.abs(r - 1) < 0.06 ? 1 : r;
};

/**
 * A move's speed as a broken line you drag: each point is a frame and a speed, straight between them. Drag a point
 * (up faster, down slower), click the graph to add one, double-click a point to take it away. The ends stay on the
 * first and last frames. Phases of the move show underneath, your hits as cyan lines, the playhead in red.
 */
function SpeedGraph({
  clip,
  n,
  points,
  frame,
  here,
  hits,
  onChange,
}: {
  clip: string;
  n: number;
  points: Warp["points"];
  frame: number;
  here: boolean;
  hits: Hit[];
  onChange: (p: Warp["points"]) => void;
}) {
  const ref = useRef<SVGSVGElement>(null),
    [drag, setDrag] = useState<number | null>(null),
    [sel, setSel] = useState<number | null>(null);
  const x = (f: number) => PAD.l + (f / n) * (GW - PAD.l - PAD.r),
    y = (v: number) =>
      PAD.t +
      (1 - (Math.log2(Math.max(0.1, v)) - LO) / (HI - LO)) *
        (GH - PAD.t - PAD.b);
  const read = (e: PointerEvent) => {
    const b = ref.current!.getBoundingClientRect(),
      px = e.clientX - b.left,
      py = e.clientY - b.top;
    const f = Math.round(((px - PAD.l) / (GW - PAD.l - PAD.r)) * n),
      v = 2 ** (LO + (1 - (py - PAD.t) / (GH - PAD.t - PAD.b)) * (HI - LO));
    return {
      f: Math.min(n, Math.max(0, f)),
      v: snap(Math.min(4, Math.max(0.1, v))),
    };
  };
  const move = (e: PointerEvent) => {
    if (drag === null) return;
    const { f, v } = read(e),
      p = points.map((q) => [...q] as [number, number]),
      last = p.length - 1;
    const lo = drag === 0 ? 0 : p[drag - 1][0] + 1,
      hi = drag === last ? n : p[drag + 1][0] - 1;
    p[drag] = [
      drag === 0 ? 0 : drag === last ? n : Math.min(hi, Math.max(lo, f)),
      v,
    ];
    onChange(p);
  };
  const add = (e: PointerEvent) => {
    const { f, v } = read(e);
    if (points.some(([pf]) => pf === f)) return;
    const p = [...points, [f, v] as [number, number]].sort(
      (a, b) => a[0] - b[0],
    );
    onChange(p);
    const i = p.findIndex(([pf]) => pf === f);
    setSel(i);
    setDrag(i);
    ref.current!.setPointerCapture(e.pointerId);
  };
  const remove = (i: number) => {
    if (i === 0 || i === points.length - 1) return;
    onChange(points.filter((_, j) => j !== i));
    setSel(null);
  };
  const ph = PHASES[baseClip(clip)],
    edges = ph ? [0, ...ph.cuts, n] : [];
  const line = points.map(([f, v]) => `${x(f)},${y(v)}`).join(" "),
    area = `${x(0)},${y(1)} ${line} ${x(n)},${y(1)}`;
  const s = sel !== null && sel < points.length ? points[sel] : null;
  return (
    <div className="flex flex-col gap-1">
      <svg
        ref={ref}
        width={GW}
        height={GH}
        className="cursor-crosshair touch-none bg-black/30 select-none"
        onPointerDown={(e) => {
          if (e.button === 0) add(e);
        }}
        onPointerMove={move}
        onPointerUp={() => setDrag(null)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* the move's phases */}
        {ph?.names.map((nm, i) => (
          <g key={nm}>
            <rect
              x={x(edges[i])}
              y={GH - PAD.b}
              width={x(edges[i + 1]) - x(edges[i])}
              height={PAD.b}
              fill={
                i % 2 ? "rgb(239 230 212 / 0.07)" : "rgb(239 230 212 / 0.14)"
              }
            />
            <text
              x={(x(edges[i]) + x(edges[i + 1])) / 2}
              y={GH - 5}
              fontSize={9}
              textAnchor="middle"
              fill="rgb(239 230 212 / 0.6)"
            >
              {nm}
            </text>
          </g>
        ))}
        {GRID.map((g) => (
          <g key={g}>
            <line
              x1={PAD.l}
              x2={GW - PAD.r}
              y1={y(g)}
              y2={y(g)}
              stroke={
                g === 1 ? "rgb(239 230 212 / 0.45)" : "rgb(239 230 212 / 0.12)"
              }
              strokeDasharray={g === 1 ? "" : "2 3"}
            />
            <text
              x={PAD.l - 4}
              y={y(g) + 3}
              fontSize={9}
              textAnchor="end"
              fill="rgb(239 230 212 / 0.55)"
            >
              ×{g}
            </text>
          </g>
        ))}
        <polygon points={area} fill="rgb(243 198 107 / 0.16)" />
        <polyline
          points={line}
          fill="none"
          stroke="rgb(243 198 107)"
          strokeWidth={2}
        />
        {hits.map((h, i) => (
          <line
            key={i}
            x1={x(h.f)}
            x2={x(h.f)}
            y1={PAD.t}
            y2={GH - PAD.b}
            stroke="rgb(103 232 249)"
            strokeDasharray="3 2"
          />
        ))}
        {here && (
          <line
            x1={x(frame)}
            x2={x(frame)}
            y1={0}
            y2={GH}
            stroke="rgb(239 68 68)"
            strokeWidth={1.5}
          />
        )}
        {points.map(([f, v], i) => (
          <circle
            key={i}
            cx={x(f)}
            cy={y(v)}
            r={i === sel ? 6 : 5}
            className="cursor-grab"
            fill={i === sel ? "rgb(255 255 255)" : "rgb(243 198 107)"}
            stroke="rgb(20 16 12)"
            strokeWidth={1.5}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button === 2) return remove(i);
              setSel(i);
              setDrag(i);
              ref.current!.setPointerCapture(e.pointerId);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              remove(i);
            }}
          >
            <title>{`frame ${f} · ×${v.toFixed(2)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex items-center gap-2 text-bone/60">
        {s ? (
          <>
            <span>
              Point at frame <b className="text-bone tabular-nums">{s[0]}</b>,
              speed <b className="text-gold tabular-nums">×{s[1].toFixed(2)}</b>
            </span>
            {sel !== 0 && sel !== points.length - 1 && (
              <button
                type="button"
                className={btn}
                onClick={() => remove(sel!)}
              >
                Remove point
              </button>
            )}
          </>
        ) : (
          <span>
            Click the graph to add a point · drag points · double-click to
            remove
          </span>
        )}
      </div>
    </div>
  );
}

const NEW_HIT: Omit<Hit, "f"> = {
  r: 2.5,
  ahead: 1.2,
  arc: 120,
  dmg: 60,
  launch: 0,
  push: 3,
};

/** The move's hits: each lands on its frame with its own area and force; they replace the move's own damage when set. */
function Hits({
  game,
  clip,
  n,
  frame,
}: {
  game: Game;
  clip: string;
  n: number;
  frame: number;
}) {
  const hits = useDebug((s) => s.hits[clip]) ?? [],
    [open, setOpen] = useState<number | null>(null);
  const save = (h: Hit[]) => {
    const all = { ...debug.get().hits };
    if (h.length) all[clip] = [...h].sort((a, b) => a.f - b.f);
    else delete all[clip];
    debug.set({ hits: all });
  };
  const edit = (i: number, patch: Partial<Hit>) =>
    save(hits.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const addHere = () => {
    const h = { ...(hits[hits.length - 1] ?? NEW_HIT), f: frame };
    const next = [...hits, h].sort((a, b) => a.f - b.f);
    save(next);
    setOpen(next.indexOf(h));
  };
  return (
    <div className="flex flex-col gap-1.5 border-t border-bone/15 pt-2">
      <div className="flex items-center justify-between">
        <span className="text-bone/70">
          Hits{" "}
          <span className="text-bone/45">
            (replace the move&apos;s own damage once set)
          </span>
        </span>
        <button
          type="button"
          className={`${btn} text-cyan-300`}
          onClick={addHere}
        >
          + Hit at frame {frame}
        </button>
      </div>
      {!hits.length && (
        <div className="text-bone/45">
          No hits of yours: the move deals its own damage. Hold it on a frame
          and add one; add more for a multi-hit.
        </div>
      )}
      {hits.map((h, i) => (
        <div key={i} className="bg-cyan-300/5 outline outline-cyan-300/20">
          <div className="flex items-center gap-2 px-2 py-1">
            <button
              type="button"
              className="flex-1 text-left hover:text-cyan-300"
              onClick={() => setOpen(open === i ? null : i)}
            >
              <b className="text-cyan-300">Hit {i + 1}</b> · frame {h.f} ·{" "}
              {h.dmg} dmg · r {h.r.toFixed(1)}m ·{" "}
              {h.arc >= 360 ? "all round" : `${h.arc}°`}
            </button>
            <button
              type="button"
              className="text-bone/60 hover:text-gold"
              title="Show this frame"
              onClick={() => game.debugScrub(clip, h.f / n)}
            >
              ◎
            </button>
            <button
              type="button"
              className="text-bone/60 hover:text-red-400"
              title="Remove this hit"
              onClick={() => save(hits.filter((_, j) => j !== i))}
            >
              ✕
            </button>
          </div>
          {open === i && (
            <div className="flex flex-col gap-1 px-2 pb-2">
              <Num
                label="Frame"
                value={h.f}
                min={0}
                max={n}
                step={1}
                onChange={(v) => edit(i, { f: v })}
              />
              <Num
                label="Damage"
                value={h.dmg}
                min={0}
                max={400}
                step={5}
                onChange={(v) => edit(i, { dmg: v })}
              />
              <Num
                label="Size"
                value={h.r}
                min={0.3}
                max={8}
                step={0.1}
                unit="m"
                onChange={(v) => edit(i, { r: v })}
              />
              <Num
                label="Ahead"
                value={h.ahead}
                min={-2}
                max={8}
                step={0.1}
                unit="m"
                onChange={(v) => edit(i, { ahead: v })}
              />
              <Num
                label="Arc"
                value={h.arc}
                min={10}
                max={360}
                step={5}
                unit="°"
                onChange={(v) => edit(i, { arc: v })}
              />
              <Num
                label="Launch"
                value={h.launch}
                min={0}
                max={14}
                step={0.5}
                onChange={(v) => edit(i, { launch: v })}
              />
              <Num
                label="Push"
                value={h.push}
                min={0}
                max={10}
                step={0.5}
                onChange={(v) => edit(i, { push: v })}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * The picked move: it loops on the hero. Its speed is a graph you shape (frames across, speed up); its hits are a list
 * you add to. The overall speed multiplies the whole graph. Turn X-ray on to see the hits land.
 */
function Adjust({
  game,
  name,
  clip,
}: {
  game: Game;
  name: string;
  clip: string;
}) {
  const w = useDebug((s) => s.warp[clip]),
    speed = useDebug((s) => s.speed[clip] ?? 1),
    hits = useDebug((s) => s.hits[clip]) ?? [],
    here = useDebug((s) => s.current === clip),
    at = useDebug((s) => s.at),
    paused = useDebug((s) => s.paused);
  const n = clipFrames(clip),
    frame = here ? Math.round(at * n) : 0,
    points: Warp["points"] =
      w && w.points.length >= 2
        ? w.points
        : [
            [0, 1],
            [n, 1],
          ];
  const setPoints = (p: Warp["points"]) =>
    debug.set({ warp: { ...debug.get().warp, [clip]: { points: p } } });
  const setSpeed = (v: number) => {
    const next = { ...debug.get().speed };
    if (v === 1) delete next[clip];
    else next[clip] = v;
    debug.set({ speed: next });
  };
  const step = (d: number) =>
    game.debugScrub(clip, Math.min(n, Math.max(0, frame + d)) / n);
  const resetSpeed = () => {
    const warp = { ...debug.get().warp },
      sp = { ...debug.get().speed };
    delete warp[clip];
    delete sp[clip];
    debug.set({ warp, speed: sp });
  };
  const avg = points.reduce(
    (t, _, i) =>
      i
        ? t +
          (points[i][0] - points[i - 1][0]) /
            ((curveAt(points, points[i][0]) +
              curveAt(points, points[i - 1][0])) /
              2)
        : t,
    0,
  );
  return (
    <div className="flex flex-col gap-1.5 border-t border-bone/15 pt-2">
      <div className="flex items-baseline justify-between gap-2">
        <strong className="text-sm text-gold">{name}</strong>
        <span className="text-bone/50 tabular-nums">
          {baseClip(clip)} · frame {frame}/{n} · plays in{" "}
          {(avg / 30 / speed).toFixed(2)}s
        </span>
      </div>
      <Slider
        label="Overall speed"
        value={speed}
        range={SPEED}
        onChange={setSpeed}
      />
      <SpeedGraph
        clip={clip}
        n={n}
        points={points}
        frame={frame}
        here={here}
        hits={hits}
        onChange={setPoints}
      />
      <input
        type="range"
        className="accent-gold"
        min={0}
        max={n}
        step={1}
        value={frame}
        title="Drag to hold the move at a frame"
        onChange={(e) => game.debugScrub(clip, Number(e.target.value) / n)}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          className={btn}
          onClick={() => (here ? game.debugPause() : game.debugPlay(clip))}
        >
          {here && !paused ? "❚❚ Pause" : "▶ Play"}
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => step(-1)}
          title="One frame back"
        >
          ◀ frame
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => step(1)}
          title="One frame on"
        >
          frame ▶
        </button>
        <button
          type="button"
          className={btn}
          onClick={resetSpeed}
          title="Speed back to as made"
        >
          Flat speed
        </button>
      </div>
      <Hits game={game} clip={clip} n={n} frame={frame} />
    </div>
  );
}

/**
 * Debug mode's panel (` hides it): pick a move by its game name; it loops on the hero and only its own adjustments
 * show. Settings are kept between visits; Set hands a move's speed curve and hits to the fight (its own hits follow the curve; hits of yours replace them);
 * Copy set moves puts them on the clipboard to bake into the game.
 */
export function DebugPanel({ game }: { game: Game }) {
  const on = useDebug((s) => s.open),
    clips = useDebug((s) => s.clips),
    speed = useDebug((s) => s.speed),
    warp = useDebug((s) => s.warp),
    hits = useDebug((s) => s.hits),
    live = useDebug((s) => s.live),
    xray = useDebug((s) => s.xray),
    brightness = useDebug((s) => s.brightness),
    def = classById(useHud((s) => s.classId));
  const [pick, setPick] = useState<[string, string] | null>(null),
    [copied, setCopied] = useState(false);
  if (!on) return null;
  // every skill, each timed on its own ("clip@Skill name": Ward and Beacon share a clip); the shield guard plays the guard stance
  const has = new Set(clips),
    skills: [string, string][] = [];
  for (const s of [...def.skills, ...(def.awakening ? [def.awakening] : [])]) {
    const clip =
      s.anim ??
      (s.steps.some((x) => x.kind === "guard") ? "GuardHold" : undefined);
    if (clip && has.has(clip))
      skills.push([s.name, s.anim ? `${s.anim}@${s.name}` : clip]);
  }
  const groups = [
    ...MOVES.slice(0, 2),
    ["Skills", skills] as [string, [string, string][]],
    ...MOVES.slice(2),
  ]
    .map(([g, ms]) => [g, ms.filter(([, c]) => has.has(baseClip(c)))] as const)
    .filter(([, ms]) => ms.length);
  // the draft (what the panel shows and previews) against what the fight plays (set)
  const isSet = (c: string) => isTuned(c, true);
  const unsaved = (c: string) =>
    (speed[c] ?? 1) !== (live.speed[c] ?? 1) ||
    JSON.stringify(
      warp[c]?.points.some(([, v]) => v !== 1) ? warp[c] : null,
    ) !== JSON.stringify(live.warp[c] ?? null) ||
    JSON.stringify(hits[c] ?? []) !== JSON.stringify(live.hits[c] ?? []);
  const choose = (name: string, clip: string) => {
    setPick([name, clip]);
    // a set move opens on what is set; one without keeps whatever draft it has
    if (isSet(clip)) {
      const sp = { ...speed },
        w = { ...warp },
        h = { ...hits };
      if (live.speed[clip]) sp[clip] = live.speed[clip];
      else delete sp[clip];
      if (live.warp[clip]) w[clip] = live.warp[clip];
      else delete w[clip];
      if (live.hits[clip]) h[clip] = live.hits[clip];
      else delete h[clip];
      debug.set({ speed: sp, warp: w, hits: h });
    }
    debug.set({ loop: true });
    game.debugPlay(clip);
  };
  const copy = () => {
    const names = Object.fromEntries(
        groups.flatMap(([, ms]) => ms.map(([n, c]) => [c, n])),
      ),
      out = {
        brightness,
        moves: Object.keys({ ...live.speed, ...live.warp, ...live.hits })
          .filter(isSet)
          .map((c) => ({
            move: names[c] ?? c,
            clip: baseClip(c),
            frames: clipFrames(c),
            speed: live.speed[c] ?? 1,
            curve: live.warp[c]?.points ?? [],
            hits: live.hits[c] ?? [],
          })),
      };
    void navigator.clipboard?.writeText(JSON.stringify(out, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div
      className="pointer-events-auto absolute top-5 left-5 z-50 flex max-h-[calc(100%-2.5rem)] w-[26rem] flex-col gap-2 overflow-y-auto bg-ink/85 p-3 text-xs text-bone shadow-lg"
      onKeyDown={keep}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <strong className="text-sm text-gold">Debug mode</strong>
        <span className="text-bone/60">No health lost · ` hides this</span>
      </div>
      <label
        className={`flex cursor-pointer items-center gap-2 px-2 py-1 ${xray ? "bg-cyan-300/15 text-cyan-200" : "bg-bone/10"}`}
        title="Show every hit area as it lands, and everyone's body"
      >
        <input
          type="checkbox"
          className="accent-cyan-300"
          checked={xray}
          onChange={(e) => debug.set({ xray: e.target.checked })}
        />
        X-ray: show hit areas
        {xray && (
          <span className="ml-auto text-[10px] text-bone/60">
            <span className="text-amber-300">■</span> game&apos;s{" "}
            <span className="text-cyan-300">■</span> yours{" "}
            <span className="text-neutral-400">■</span> replaced{" "}
            <span className="text-red-400">■</span> struck{" "}
            <span className="text-green-400">○</span> you{" "}
            <span className="text-orange-400">○</span> foes
          </span>
        )}
      </label>
      <div className="text-bone/70">1. Pick what to adjust</div>
      {groups.map(([g, ms]) => (
        <div key={g} className="flex flex-col gap-1">
          <div className="text-[10px] tracking-wide text-bone/45 uppercase">
            {g}
          </div>
          <div className="flex flex-wrap gap-1">
            {ms.map(([n, c]) => (
              <button
                key={c}
                type="button"
                className={`px-2 py-1 ${pick?.[1] === c ? "bg-gold text-ink" : "bg-bone/10 hover:text-gold"}`}
                onClick={() => choose(n, c)}
              >
                {n}
                {isSet(c) && <span className="ml-1 text-[10px]">✓</span>}
                {unsaved(c) && (
                  <span className="ml-1 text-[9px]" title="Changed, not set">
                    ●
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      ))}
      {pick ? (
        <>
          <div className="mt-1 text-bone/70">
            2. Adjust it (it loops on the hero)
          </div>
          <Adjust game={game} name={pick[0]} clip={pick[1]} />
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="bg-gold px-3 py-1.5 font-semibold text-ink hover:brightness-110"
              title="The fight plays this move with this speed and these hits"
              onClick={() => {
                game.debugSet(pick[1], pick[0]);
                setPick(null);
              }}
            >
              ✓ Set — try it in the fight
            </button>
            <button
              type="button"
              className={btn}
              title="Back to the fight without setting this"
              onClick={() => {
                setPick(null);
                game.debugStop();
              }}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="text-bone/45">
          ✓ set: the fight plays it your way · ● changed, not set yet
        </div>
      )}
      <Monsters game={game} />
      <div className="mt-1 border-t border-bone/15 pt-2">
        <Slider
          label="Brightness"
          value={brightness}
          range={BRIGHT}
          onChange={(v) => debug.set({ brightness: v })}
        />
      </div>
      <div className="flex gap-2">
        <button type="button" className={btn} onClick={copy}>
          {copied ? "Copied" : "Copy set moves"}
        </button>
        <button
          type="button"
          className={btn}
          onClick={() =>
            debug.set({
              speed: {},
              warp: {},
              hits: {},
              live: { speed: {}, warp: {}, hits: {} },
              brightness: 1,
            })
          }
        >
          Reset all
        </button>
      </div>
    </div>
  );
}
