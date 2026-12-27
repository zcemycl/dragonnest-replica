import * as THREE from "three";
import type {
  ClassDef,
  ClassId,
  Missile,
  Skill,
  Step,
  StepKind,
  Tint,
} from "./types";
import { barRows, CLASSES, classById, modelOf } from "./classes";
import { ARENAS } from "./arenas";
import {
  GOBLIN,
  GOBLIN_MODEL,
  GOBLIN_RELEASE,
  OX,
  OX_MODEL,
  PIG,
  PIG_MODEL,
  foeSpec,
  heroSpec,
  type FoeKind,
  type RigSpec,
} from "./models";
import { vfxGeometry } from "./vfx";
import { Rig, type Action } from "./rig";
import { loadCostume, loadSkin } from "./skin";
import { Foe, HERO_MASS, type Reaction } from "./foe";
import { Fx } from "./fx";
import { Post } from "./post";
import { Stage } from "./stage";
import { ARENA_RADIUS, World } from "./world";
import { hud, setMouse } from "./store";
import {
  BOW,
  DODGE_SHOT,
  SALTO,
  CLIP_FPS,
  HEAVY_HIT_DMG,
  LOBBY_START,
  SHOT_RADIUS,
  SNIPER,
  AIR_RAIN,
  WHIRL_DASH,
  EAGLE_DIVE,
  RISING_SPIN,
  AIR_SNIPE,
  ARROW_SHOWER,
  HIT_TYPES,
  XRAY_COLORS,
} from "@/constants";
import type {
  Drawn,
  Hit,
  HitAnchor,
  HitType,
  Landing,
  FightMode,
  Reach,
  RunMode,
  Shape,
  Solid,
  Throw,
  Tick,
} from "@/types";
import { hurtOf, solidOf, touches } from "./bodies";
import { Carried } from "./carried";
import { contact } from "./contact";
import { clipFrames, tempo } from "./debug";
import { debug } from "./debug-store";
import { throwOf } from "./effects";
import { hitsInPlay, onWeapon } from "./hits";
import { iframesInPlay, within } from "./iframes";
import { ball, beam, front, lay, middle, pillar, placeOn } from "./shapes";
import { DebugTools } from "./debug-tools";
import { MoveClock } from "./move-clock";
import { Flying, flightGhosts, trailFlight } from "./flight";
import { covered, floorSize } from "./floor";
import { openZone, tintOf } from "./zone";
import { baseClip, skillKey, skillMove } from "./rhythm";
import { sfx } from "./audio";
import {
  TAU,
  clamp,
  damp,
  dampAngle,
  forward,
  lerp,
  rand,
  smooth,
  wrapAngle,
} from "./util";

/** What a timer or task belongs to: the cast that made it (its castId, 0 for none) and the move's clock it runs on. */
interface Origin {
  owner: number;
  clock: MoveClock | null;
}
interface Task extends Origin {
  t: number;
  dur: number;
  fn: (k: number, dt: number) => void;
  end?: () => void;
}
/** What a blow does to each foe it reaches; from: where it came from, for the push. */
interface Blow {
  launch?: number;
  push?: number;
  tint: Tint;
  heavy?: boolean;
  power?: 1 | 2 | 3;
  from: THREE.Vector3;
  /** Its effect; without one it follows from launch and push. */
  throw?: Throw;
  /** Foes it strikes wherever its shape is, while they are in the hero's reach. */
  follow?: ReadonlySet<Foe>;
  /** Foes it has struck already: it leaves them alone, and adds the ones it strikes. */
  seen?: Set<Foe>;
  /** Seconds its shape shows in X-ray. */
  life?: number;
  /** The kind of hit it comes from, for X-ray. */
  type?: HitType;
  /** Holds the foes it strikes (carry), leaves those held where they are (keep), or without it takes them off him. */
  grip?: "keep" | { hit: Hit; secs: number };
}

interface Shot {
  /** How it throws what it hits, when not by launch and push alone. */
  throw?: Throw;
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  r: number;
  dmg: number;
  launch: number;
  tint: Tint;
  gravity?: number;
  /** It goes through the foes it strikes; the ones it has struck. */
  pierce?: Set<Foe>;
  burst?: number;
  spin?: number;
  /** Lobbed high: it strikes nothing on the way, only where it comes down. */
  lob?: boolean;
  /** How hard it lands on a foe; left out, it goes by its launch and push. */
  power?: 1 | 2 | 3;
  /** Falling to this height, it levels off and flies on. */
  level?: number;
  hostile?: boolean;
  trail?: number;
  floor?: boolean;
  /** A hostile one: strong enough to break off his move. */
  stops?: boolean;
}
/** Fill and outline of the reaction words over big foes and bosses. */
const POP = {
  steel: ["#d6dbe6", "#20242e"],
  amber: ["#ffa53a", "#4a1800"],
  gold: ["#ffe066", "#4a3000"],
} as const;
/** One go of a move: its hits still to come, the foes their shapes have touched. */
/** For a skill that lands on foes: how near straight ahead they are (cosine), and how close together make a crowd (m). */
const LAND = { cone: 0.8, crowd: 3.4 };

interface Go {
  left: Hit[];
  touched: Set<Foe>;
  /** The move's own time: a projectile keeps to it, and flies on when he is cut short. */
  origin: Origin;
  /** Seconds between two of its frames. */
  span(from: number, to: number): number;
  /** A plain attack: the first foe struck draws him in after it. */
  press: boolean;
  /** A held skill was let go: its hit stops striking. */
  over?: boolean;
  /** Light on each foe struck. */
  each?: (f: Foe) => void;
}
interface Pop {
  p: THREE.Vector3;
  t: number;
  text: string;
  crit: boolean;
  hostile: boolean;
  dx: number;
  /** Lines up from its place, clear of the numbers before it. */
  row?: number;
  color?: "steel" | "amber" | "gold";
}

/** The model each foe kind wears. */
const FOE_MODEL: Record<FoeKind, string> = {
  grunt: GOBLIN_MODEL,
  thrower: GOBLIN_MODEL,
  brute: PIG_MODEL,
  boss: OX_MODEL,
};
/** Longest a wave waits for a foe model still loading (ms) before primitives stand in. */
const WAIT_MODEL = 20000;
const HERO_HP = 1000;
const WAVE_HEAL = 180;
const HP_REGEN = 3;
const WAVES: FoeKind[][] = [
  Array(9).fill("grunt"),
  [...Array(10).fill("grunt"), "thrower", "thrower", "thrower"],
  [...Array(7).fill("grunt"), "thrower", "thrower", "brute", "brute"],
  ["boss", ...Array(5).fill("grunt")],
];
/** Seconds the caster is committed to each kind of step. */
/** How high an Air Rain has her at a frame of its clip (art: archer01/draw.py, ar_height). */
/** How high an Air Snipe has her at a frame of its clip. */
function airSnipeHeight(f: number) {
  const { off, top, fall, touch, up, sink } = AIR_SNIPE;
  if (f <= off || f >= touch) return 0;
  if (f <= top) return up * (1 - (1 - (f - off) / (top - off)) ** 2.2);
  if (f <= fall) return up - sink * ((f - top) / (fall - top)) ** 2;
  return (up - sink) * (1 - ((f - fall) / (touch - fall)) ** 2);
}

function airRainHeight(f: number, from = 0) {
  const { off, top, end, touch, up, sink } = AIR_RAIN;
  if (f >= touch) return 0;
  if (f <= top) {
    // from: how high she already is, when called in a jump
    const x = Math.max(0, (f - off) / (top - off));
    return from + (up - from) * (1 - (1 - x) ** 2.2);
  }
  if (f <= end) return up - sink * ((f - top) / (end - top)) ** 2;
  return (up - sink) * (1 - ((f - end) / (touch - end)) ** 2);
}

const LOCK: Record<StepKind, (s: Step) => number> = {
  spin: (s) => (s.n ?? 1) * 0.13 + 0.12,
  charge: (s) => (s.dur ? s.dur + 0.45 : 0.38),
  leap: () => 0.88,
  waves: (s) => (s.n ?? 1) * 0.17 + 0.18,
  beam: (s) => (s.dur ?? 1) + 0.15,
  meteor: () => 0.6,
  nova: () => 0.5,
  sanctum: () => 0.5,
  channel: (s) => (s.dur ?? 3) + 0.3,
  beacon: () => 0.75,
  ward: () => 0.75,
  guard: () => 0.15,
  sniper: () => SNIPER.plant,
  rain: () => AIR_RAIN.dur - 0.05, // the clip starts with the lead-in
  shower: () => ARROW_SHOWER.dur - 0.05,
  drill: () => WHIRL_DASH.spring + WHIRL_DASH.drill + WHIRL_DASH.land - 0.05,
  soar: () => {
    const { crouch, turns, turn, fall, land } = RISING_SPIN;
    return crouch + turns * turn + fall + land - 0.05;
  },
  dive: () => {
    const { spin, drop, plant, flip, stand } = EAGLE_DIVE;
    return spin + drop + plant + flip + stand - 0.05;
  },
  vortex: () => 0.55,
  volley: (s) => 0.25 + (s.n ?? 1) * 0.035,
  roller: () => 0.5,
  flurry: (s) => (s.n ?? 1) * 0.115 + 0.15,
  pillars: () => 0.55,
  tornado: () => 0.55,
  finisher: () => 1.7,
  blow: () => 0.62,
  cross: () => 0.5,
};
/** A channel with no key to hold runs this long (s); then the mace comes down over CHANNEL_END. */
const CHANNEL_HOLD = 1,
  CHANNEL_END = 0.3;
/** Debug mode: the longest step of a move's time (s) while skipping to a frame, and the most steps taken. */
const SEEK = { step: 1 / 60, max: 900 };
/** Damage numbers: hits closer than gap (s) stack, up to max lines of height px. */
const POP_ROWS = { gap: 0.6, max: 6, height: 30 };
/** What a hit that carries does as it strikes; its own effect comes when it lets go. */
const HELD: Throw = { effect: "stagger", launch: 0, push: 0 };
/** How far from the hero (m) a foe his move has touched can still be struck by the rest of its hits. */
const FOLLOW_REACH = 3;
const EMBER: Tint = [0xfff0c0, 0xff7a20, 0x901800];
const CUT_IN = 1.15;
/** The skill bar: twelve slots on keys 1-0, - and =. */
export const BAR = 12;
export const BAR_KEYS = [
  "Digit1",
  "Digit2",
  "Digit3",
  "Digit4",
  "Digit5",
  "Digit6",
  "Digit7",
  "Digit8",
  "Digit9",
  "Digit0",
  "Minus",
  "Equal",
];
const UP = new THREE.Vector3(0, 1, 0);
/** How far the mouse can swing the view, in radians: to each side of the way the hero faces, up to the sky, and down to the ground. */
const LOOK = { side: 1.05, up: 0.6, down: 0.3 };
/** How fast a shield rush turns after the crosshair (higher is snappier): at 5 it covers most of a quarter turn in 0.3 s. */
const RUSH_TURN = 5;
/** Up and down has its own slow speed, untouched by the mouse speed setting: radians per pixel, and a top speed in rad/s. */
const TILT = { step: 0.00035, max: 0.5 };
/** How far down the view tilts while an Air Snipe is aimed (radians). */
const SNIPE_DOWN = 0.9;
/** How far right of the hero the camera sits, as a share of its distance, so the hero never covers the aim. */
const SHOULDER = 0.2;
/** Radians the view turns left or right per pixel of mouse travel, for each step of the mouse speed setting. */
const MOUSE_STEP = 0.00015;
/** Radians the view turns per pixel of a finger drag, per step of the turn speed setting: at the default 8, a swipe across a phone is about a half turn. */
const TOUCH_STEP = 0.00026;
/** Walking speed in m/s for each direction. */
const PACE = { ahead: 6.4, side: 5.6, back: 4.4 };
/** Walking behind the raised shield (m/s), any direction. */
const GUARD_PACE = 2.4;
/** The dodge of a class that has none of its own: one fencing step (ClassDef.dodge). */
const STEP_ASIDE = { dur: 0.36, busy: 0.3, len: 2 };
/** What an arrow of hers does to a foe: it staggers it, a big one too (power 2; bosses shrug it off). */
const ARROW_STAGGER: Throw = { effect: "stagger", launch: 0, push: 0 };
/** A Sniper Stand arrow sends it up instead, a big one too. */
const ARROW_THROW: Throw = { ...throwOf(BOW.lift, 3), lift: true };
/** A direction key pressed again within this many ms of its last press dodges that way. */
const DOUBLE_TAP = 180;
/** The keys a double tap dodges on. */
const WALK_KEYS = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowLeft",
  "ArrowDown",
  "ArrowRight",
];
/** The renderer's exposure as tuned; the debug panel's brightness scales it. */
const EXPOSURE = 1.12;
/** Tab: putting the weapon away (mace on the hip, bow on the back) and taking it back (s; clips IdleSheathe and IdleDraw). */
const SHEATHE_TIME = 1,
  DRAW_TIME = 0.8;
/** Too many hits: this many landing within STAGGER_WINDOW seconds knock him off balance into the Stagger clip. */
/** Damage taken in a Sniper Stand or an Arrow Shower, all told, that knocks her out of it. */
const BREAK_DMG = 100;
const STAGGER_HITS = 3,
  STAGGER_WINDOW = 2.5,
  STAGGER_TIME = 0.9;

export class Game {
  readonly fx = new Fx();
  readonly heroPos = new THREE.Vector3();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly post: Post;
  private readonly stage = new Stage();
  private readonly camera = new THREE.PerspectiveCamera(58, 1.6, 0.1, 420);
  private readonly overlay: CanvasRenderingContext2D;
  private world?: World;
  private hero?: Rig;
  private def: ClassDef = CLASSES[0];
  private foes: Foe[] = [];
  private shots: Shot[] = [];
  private tasks: Task[] = [];
  private timers: ({ t: number; fn: () => void } & Origin)[] = [];
  private pops: Pop[] = [];
  private specs = new Map<FoeKind, RigSpec>();
  private mats = new Map<string, THREE.Material>();
  private w = 1;
  private h = 1;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private slowFrames = 0;
  private fastFrames = 0;
  // hero
  private hp = HERO_HP;
  private vy = 0;
  private yaw = 0;
  private busy = 0;
  private safe = 0;
  private combo = 0;
  private comboT = 0;
  private chain = 0;
  private chainT = 0;
  private queued = false;
  private gauge = 55;
  private cds: number[] = [];
  private dodgeCd = 0;
  private knock = new THREE.Vector3();
  private attackLock = 0;
  private rooted = false;
  private airCast = false;
  /** The cast that is a Rising Spin. */
  private soarId = 0;
  private holdKey = "";
  /** Hits left on the Cleric's ward (skill 4): each hit that lands while any are left is parried for no damage. */
  private parries = 0;
  /** Seconds the ward has left. */
  private wardT = 0;
  private parryCd = 0;
  /** Shield guard: seconds left with the shield up (every hit blocked, he walks slowly, nothing else). */
  private guardT = 0;
  /** The mace is on the hip (Tab, standing idle): he runs facing the way he goes; any move of the fight takes it back. */
  private sheathed = false;
  /** When the hits that have landed on him recently struck (game time), for the stagger. */
  private hitsTaken: number[] = [];
  /** The cast in progress (0: none), and what to undo if a parry cuts it short. */
  private castId = 0;
  /** The plain attack under way, 0 for none: like a cast, a strong blow breaks it off. */
  private swingId = 0;
  /** The bow is up: how far the shot is (0-1, 1: drawn and waiting), whether its arrow is gone, and seconds until the bow sinks. It never roots her: the legs walk on. */
  private bow: {
    t: number;
    loosed: boolean;
    hold: number;
    since: number;
  } | null = null;
  /** Fast clicking speeds the bow up: when the last click came, and the pace it asks for. */
  private readonly click = { at: 0, pace: BOW.pace as number };
  /** The archer's dodge while a second press can still make it a salto: the way that dodge went, seconds left, and the way asked for. */
  private leap: {
    way: number;
    run: Task;
    left: number;
    next: number | null;
  } | null = null;
  /** The archer's last dodge (or salto) while a right click can still turn it into an Air Snipe: seconds left, whether the click came, and the way that dodge went. */
  private snipe: { left: number; asked: boolean; way: number } | null = null;
  /** The cast that is an Air Snipe whose arrow has gone: still in the air, an air skill may follow it. */
  private snipeFall = 0;
  /** An Air Snipe up to its release: the view turns and tilts freely. foe: whom it is turned to until the player moves it. */
  private snipeAim: { foe: Foe | null; fire: boolean } | null = null;
  /** The archer's last dodge while a click can still turn it into a Dodge Shot: where the shot would take her, the run that moves her, seconds left, and whether the click came. */
  private dodged: {
    to: THREE.Vector3;
    run?: Task;
    left: number;
    shot: boolean;
  } | null = null;
  /** The Sniper Stand: she is planted, with this many arrows left of this damage. */
  private sniper: { left: number; dmg: number } | null = null;
  /** The cast that is an Arrow Shower: unlike other skills, a dodge breaks it off. */
  private showerId = 0;
  /** Damage taken since the Sniper Stand or Arrow Shower began. */
  private endured = 0;
  /** When she was last clicked in this jump (ms): a second click soon after calls Air Rain. */
  private airClick = 0;
  private onInterrupt: (() => void)[] = [];
  private readonly carried = new Carried();
  private wardSign: ReturnType<Fx["shieldSign"]> | null = null;
  // run
  private wave = -1;
  private waveDelay = 0;
  private power = 1;
  private time = 0;
  private kills = 0;
  private damage = 0;
  private best = 0;
  private ended = false;
  // feel
  private stop = 0;
  private slow = 1;
  private slowT = 0;
  private trauma = 0;
  private cut = 0;
  private shot: THREE.Vector3 | null = null;
  private dim = 0;
  private dimT = 0;
  private ids = 0;
  /** Debug mode: the clocks of the moves under way, the latest move's, and the jump's while he is up. */
  private clocks: MoveClock[] = [];
  private move: MoveClock | null = null;
  private rise: MoveClock | null = null;
  /** The hits striking this step, once the clip is there; at: a shape that stays where it landed. */
  private due: { hit: Hit; go: Go; seen: Set<Foe>; at?: Shape }[] = [];
  private go: Go | null = null;
  /** Where the skill under way lands on the ground, when it aims at a spot. */
  private landing: THREE.Vector3 | null = null;
  /** Where the move's hits out of the sky come down, settled as it starts. */
  private falls = new Map<Hit, THREE.Vector3>();
  /** Debug mode: where the picked move starts each time; walking moves it. */
  private readonly home = new THREE.Vector3();
  private strayed = true;
  /** Debug mode: skipping ahead to a frame, without sound, damage or shake. */
  private quiet = false;
  readonly debugTools = new DebugTools({
    hero: () => this.hero ?? null,
    heroAt: () =>
      this.hero && this.heroAlive ? { pos: this.heroPos, yaw: this.yaw } : null,
    foes: () => this.foes,
    bodies: () => this.xrayBodies(),
    hitGhosts: (h, frame) => this.hitGhosts(h, frame),
    laidFrom: (h) => this.laidFrom(h),
    perform: (key) => this.perform(key),
    settled: () => this.settled(),
    clearMove: () => this.clearMove(),
    seek: (key, frac, afresh) => this.seek(key, frac, afresh),
    showLab: (on) => (on ? this.enterLab() : this.lockPointer()),
    dropFoe: (kind, still) => this.dropDebugFoe(kind, still),
    clearFoes: () => this.clearFoes(),
    notice: (text, sub) => hud.set({ notice: { id: ++this.ids, text, sub } }),
  });
  private get debugMode() {
    return this.debugTools.on;
  }
  /** The mouse is free and drags the view round him: the skill preview, and debug mode while its windows are open. */
  private get orbiting() {
    return this.practice || this.debugTools.lab;
  }
  private runId = 0;
  /** Foe groups held back while their models load, and a count that cancels them when a run is cleared. */
  private waiting = 0;
  private spawnRun = 0;
  private hudT = 0;
  private wide = 0;
  private tilt = 0.1;
  private readonly swipe = { x: 0, y: 0, at: 0 };
  private readonly aimed = new THREE.Vector3();
  private camYaw = Math.PI;
  private camPitch = 0.1;
  private anchor = 0;
  private camDist = 6.4;
  private zoom = 1;
  private readonly camAt = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly camPos = new THREE.Vector3();
  private readonly center = new THREE.Vector2(0.5, 0.5);
  private readonly keys = new Set<string>();
  private mouse = false;
  private drag = false;
  /** The last press of a direction key that a second one can still turn into a dodge. */
  private tap: { code: string; at: number } | null = null;
  /** The touch move stick, x to his left and z ahead; null while it isn't pushed. */
  private stick: { x: number; z: number } | null = null;
  // skill preview: no foes, no cooldowns, and a free camera that orbits the hero
  private practice = false;
  private readonly orb = {
    yaw: 0,
    pitch: 0.22,
    dist: 5.5,
    at: new THREE.Vector3(),
    pan: new THREE.Vector3(),
    moved: 0,
    view: 0,
    /** What the drag under way does. */
    drag: "look" as "look" | "turn" | "pan",
  };
  private pace = 1;
  private paceWas = 1;
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    overlay: HTMLCanvasElement,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = EXPOSURE;
    this.overlay = overlay.getContext("2d")!;
    this.post = new Post(this.renderer);
    this.dpr = Math.min(window.devicePixelRatio, 1.75);
    this.listen();
    this.resize();
    this.preview(hud.get().classId);
    void loadSkin(GOBLIN_MODEL).catch(() => undefined); // the first foes, fetched while the class is being picked
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.runId++;
    cancelAnimationFrame(this.raf);
    this.off.forEach((f) => f());
    this.world?.dispose();
    this.renderer.dispose();
  }

  // ---- flow --------------------------------------------------------------

  preview(id: ClassId) {
    const d = classById(id);
    this.stage.setHero(d, modelOf(d, hud.get().costume));
  }

  begin(
    id: ClassId,
    arena: number,
    level: number,
    mode: RunMode = "fight",
    fight: FightMode = hud.get().fight,
  ) {
    const practice = mode === "practice";
    sfx.unlock();
    this.def = classById(id);
    arena = Math.max(0, Math.min(arena, ARENAS.length - 1));
    hud.set({ fight });
    this.clearRun();
    this.practice = practice;
    this.debugTools.on = mode === "debug";
    this.pace = 1;
    hud.set({
      phase: "splash",
      classId: id,
      arena,
      fight,
      hp: this.hp,
      maxHp: this.maxHp,
      level,
      paused: false,
      practice,
      pace: 1,
      debug: this.debugMode,
    });
    this.stage.setHero(this.def, modelOf(this.def, hud.get().costume));
    const armed = this.stage.start();
    sfx.awaken();
    // Build once his weapon is out (building stalls the picture), and stay until the arena's shaders have compiled.
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
      run = ++this.runId;
    const ready = armed
      .then(() =>
        run === this.runId
          ? Promise.race([this.build(arena), wait(15000)])
          : undefined,
      )
      .catch((e) => console.error(e));
    void Promise.all([ready, wait(LOBBY_START.hold * 1000)]).then(() => {
      if (run === this.runId && hud.get().phase === "splash") this.enter();
    });
  }

  private async build(arena: number) {
    const def = ARENAS[arena];
    if (this.world?.def !== def) {
      this.world?.dispose();
      this.world = new World(def);
      this.specs.clear();
    }
    if (this.hero) {
      this.hero.root.removeFromParent();
      this.hero.dispose();
    }
    const spec = heroSpec(this.def);
    const model = modelOf(this.def, hud.get().costume);
    if (model)
      spec.model = await loadCostume(model, this.def.model).catch((e) => {
        console.warn("hero model failed, using primitives", e);
        return undefined;
      });
    this.hero = new Rig(spec);
    this.sheathed = false;
    this.debugTools.attach(this.hero);
    this.world.scene.add(
      this.hero.root,
      this.fx.root,
      this.debugTools.xray.root,
    );
    this.fx.earth.set(def.ground[2]).lerp(new THREE.Color(def.rock[1]), 0.45);
    // Only the small foes hold up the start (the first waves are all goblins); the pig and the ox load once the fight is on (enter).
    // The skill preview has no foes, so it waits for none.
    if (!this.practice) await this.loadFoes(["grunt", "thrower"]);
    this.fx.camera = this.camera;
    this.camera.position.set(0, 3, -8);
    await this.renderer.compileAsync(this.world.scene, this.camera);
  }

  /** Loads the models of these foe kinds (each file once; skin.ts caches them) and makes their specs. A model that fails
   *  leaves the primitives standing in. Grunts and throwers are the goblin (art/characters/goblin), brutes the pig
   *  monster (art/characters/pig), the boss the ox (art/characters/ox). */
  private loadFoes(kinds: FoeKind[]): Promise<void> {
    const world = this.world;
    return Promise.all(
      kinds.map(async (k) => {
        if (this.specs.has(k)) return;
        const url = FOE_MODEL[k],
          model = await loadSkin(url).catch((e) => {
            console.warn(url, "failed, using primitives", e);
            return undefined;
          });
        if (this.world !== world || !world || this.specs.has(k)) return; // the arena changed while it loaded
        const spec = foeSpec(k, world.def.foe);
        if (model && (k === "grunt" || k === "thrower"))
          Object.assign(spec, {
            model,
            skin: GOBLIN[k],
            riseTime: 0.95,
            release: k === "thrower" ? GOBLIN_RELEASE : undefined,
          });
        if (model && k === "brute")
          Object.assign(spec, { model, skin: PIG, riseTime: 1.3 });
        if (model && k === "boss") Object.assign(spec, { model, skin: OX });
        this.specs.set(k, spec);
      }),
    ).then(() => undefined);
  }

  private enter() {
    const s = hud.get();
    if (!this.world || !this.hero) return this.toSelect();
    this.power = 1 + s.level * 0.28;
    this.heroPos.set(0, 0, -9);
    this.yaw = this.camYaw = this.anchor = 0;
    this.camPitch = this.tilt = 0.1;
    this.camAt.copy(this.heroPos).setY(1.3);
    this.camPos.set(0, 5, -18);
    this.stage.rest();
    this.waveDelay = 0.9;
    this.ended = false;
    const a = ARENAS[s.arena];
    if (this.practice) {
      this.heroPos.set(0, 0, 0);
      this.camAt.set(0, 1.3, 0);
      this.orb.at.set(0, 1, 0);
      this.orb.pan.set(0, 0, 0);
      this.orb.yaw = 0.7;
      this.orb.pitch = 0.22;
      this.orb.dist = 4.5;
      this.orb.view = 3;
      this.orb.drag = "look";
      this.paceWas = 1;
      hud.set({
        phase: "play",
        wave: 0,
        waves: 0,
        banner: null,
        boss: null,
        pace: 1,
        notice: {
          id: ++this.ids,
          text: "Skill preview",
          sub: hud.get().touch
            ? "Drag to look around · View, speed and Freeze at the top"
            : "Drag to orbit · Right-drag to pan · T slow / stop · F freeze · V views",
        },
      });
      return;
    }
    hud.set({
      phase: "play",
      wave: 0,
      waves: this.debugMode ? 0 : WAVES.length,
      banner: null,
      boss: null,
      notice: this.debugMode
        ? {
            id: ++this.ids,
            text: "Debug mode",
            sub: hud.get().touch
              ? "Drag to turn him · no health lost"
              : "Drag to turn him · Right-drag to look around him · Shift-drag to pan · V views",
          }
        : { id: ++this.ids, text: a.name, sub: a.sub },
    });
    if (this.debugMode) this.enterLab();
    else this.lockPointer();
    void this.loadFoes(["brute", "boss"]); // the big ones, in the background while the goblins are fought; ready long before wave 3
  }

  toSelect() {
    this.clearRun();
    this.practice = false;
    this.debugTools.end();
    hud.set({ practice: false, debug: false });
    this.stage.rest();
    document.exitPointerLock?.();
    hud.set({
      phase: "select",
      paused: false,
      boss: null,
      banner: null,
      notice: null,
    });
  }

  setPaused(p: boolean) {
    if (hud.get().phase !== "play") return;
    hud.set({ paused: p });
    this.keys.clear();
    this.mouse = false;
    this.stick = null;
    if (p) document.exitPointerLock?.();
    else if (!this.orbiting) this.lockPointer();
  }

  private clearRun() {
    this.carried.release();
    for (const f of this.foes) {
      f.rig.root.removeFromParent();
      f.rig.dispose();
    }
    for (const s of this.shots) s.mesh.removeFromParent();
    this.spawnRun++;
    this.waiting = 0;
    this.foes = [];
    this.shots = [];
    this.tasks = [];
    this.timers = [];
    this.pops = [];
    this.fx.clear();
    this.hp = this.maxHp;
    this.vy = 0;
    this.busy =
      this.safe =
      this.combo =
      this.comboT =
      this.chain =
      this.kills =
      this.damage =
      this.best =
      this.time =
      this.dodgeCd =
      this.attackLock =
        0;
    this.gauge = 55;
    this.cds = this.def.skills.map(() => 0);
    hud.set({ page: 0 });
    this.knock.set(0, 0, 0);
    this.rooted = this.airCast = this.queued = false;
    // a move cut off by the end of the last run
    this.castId = this.swingId = 0;
    this.bow = this.dodged = this.leap = null;
    this.snipe = null;
    this.snipeAim = null;
    this.onInterrupt = [];
    this.clocks = [];
    this.due = [];
    this.move = this.rise = this.go = this.landing = null;
    this.endWard();
    this.endGuard();
    this.endSniper();
    this.hitsTaken = [];
    this.wave = -1;
    this.stop = this.trauma = this.cut = this.dim = this.dimT = this.wide = 0;
    this.shot = null;
    this.slow = 1;
    this.slowT = 0;
  }

  private spawn(kinds: FoeKind[], near?: THREE.Vector3) {
    // A kind whose model is still on its way (a slow connection): hold the group until it lands, at most WAIT_MODEL, then go with primitives.
    const missing = [...new Set(kinds)].filter((k) => !this.specs.has(k));
    if (missing.length) {
      const run = this.spawnRun,
        world = this.world;
      this.waiting++;
      void Promise.race([
        this.loadFoes(missing),
        new Promise((r) => setTimeout(r, WAIT_MODEL)),
      ]).then(() => {
        if (run !== this.spawnRun || this.world !== world || !world) return;
        this.waiting--;
        for (const k of missing)
          if (!this.specs.has(k)) this.specs.set(k, foeSpec(k, world.def.foe));
        this.spawn(kinds, near);
      });
      return;
    }
    const base = near
      ? Math.atan2(near.x, near.z)
      : Math.atan2(-this.heroPos.x, -this.heroPos.z);
    kinds.forEach((k, i) => {
      const lead = k === "boss" && kinds.indexOf("boss") === i;
      const a = base + (lead ? 0 : ((i % 5) - 2) * 0.19 + rand(-0.06, 0.06)),
        d = lead ? 17 : ARENA_RADIUS - 1 - Math.floor(i / 5) * 1.6;
      this.after(k === "boss" ? 0.2 : i * 0.06, () => {
        const f = new Foe(
          k,
          this.specs.get(k)!,
          new THREE.Vector3(Math.sin(a) * d, 0.1, Math.cos(a) * d),
          this.power,
          this.hpMul,
        );
        f.immortal = this.debugMode;
        this.foes.push(f);
        this.world!.scene.add(f.rig.root);
      });
    });
  }
  summonAdds(n: number) {
    this.spawn(this.pack(Array(n).fill("grunt")));
  }

  /** Abyss doubles every foe in the pack, and every health bar. */
  private get hpMul() {
    return hud.get().fight === "abyss" ? 2 : 1;
  }
  private get maxHp() {
    return HERO_HP * this.hpMul;
  }
  private pack(kinds: FoeKind[]) {
    return hud.get().fight === "abyss" ? [...kinds, ...kinds] : kinds;
  }

  private nextWave() {
    this.wave++;
    const boss = this.wave === WAVES.length - 1;
    this.spawn(this.pack(WAVES[this.wave]));
    const a = ARENAS[hud.get().arena];
    hud.set({
      wave: this.wave + 1,
      ...(this.wave > 0
        ? {
            notice: {
              id: ++this.ids,
              text: boss ? a.boss : `Wave ${this.wave + 1}`,
              sub: boss ? "Stay out of the red" : "They keep coming",
            },
          }
        : {}),
    });
    if (this.wave > 0) {
      this.hp = Math.min(this.maxHp, this.hp + WAVE_HEAL * this.hpMul);
      if (boss) sfx.roar();
    }
    this.waveDelay = 1.5;
  }

  // ---- helpers for skills and foes ----------------------------------------

  get heroAlive() {
    return this.hp > 0;
  }
  mayAttack(f: Foe) {
    return (
      this.foes.reduce(
        (n, o) => n + (o !== f && o.alive && o.attacking ? 1 : 0),
        0,
      ) < 3
    );
  }
  shake(v: number) {
    if (this.quiet) return;
    this.trauma = Math.min(1, this.trauma + v);
  }
  /**
   * Timers and tasks remember what they belong to and pass it on to what they start, so a parry can stop the skill in
   * progress at once (interrupt) and a re-timed move keeps its parts together. detach() runs code whose work outlives
   * the cast.
   */
  private owner = 0;
  private clock: MoveClock | null = null;
  private as<T>({ owner, clock }: Origin, fn: () => T) {
    const o = this.owner,
      c = this.clock;
    this.owner = owner;
    this.clock = clock;
    try {
      return fn();
    } finally {
      this.owner = o;
      this.clock = c;
    }
  }
  private detach<T>(fn: () => T) {
    return this.as({ owner: 0, clock: this.clock }, fn);
  }
  private after(t: number, fn: () => void) {
    if (t > 0)
      this.timers.push({ t, fn, owner: this.owner, clock: this.clock });
    else fn();
  }
  /** A move starts; its clip plays over len seconds as made (at: see MoveClock). */
  private startClock(key: string, len: number, at?: () => number | null) {
    if (!key) return null;
    const { made } = debug.get();
    if (made[key] !== len) debug.set({ made: { ...made, [key]: len } });
    this.move = new MoveClock(key, len, tempo, at);
    this.clocks.push(this.move);
    return this.move;
  }
  /** What a hit is laid out from: him, where the skill lands, or a weapon, turned by q (null: he holds none there). */
  private hitFrom(on: HitAnchor) {
    if (on === "body") return { p: this.heroPos.clone(), q: null };
    if (on === "spot")
      return { p: (this.landing ?? this.landingSpot([0, 8])).clone(), q: null };
    const p = new THREE.Vector3(),
      q = new THREE.Quaternion(),
      held = this.hero?.weaponFrame(on, p, q);
    if (!p.lengthSq()) this.chest(p).add(forward(this.yaw, 0.9)); // no such weapon: at arm's length
    return { p, q: held ? q : null };
  }
  /** Where a hit's shape is now. A weapon's own turns with it; anything else faces the way he does. */
  private hitShape({ type, on, shape }: Hit): Shape {
    const { p, q } = this.hitFrom(on);
    return q && type === "physical" && shape.kind !== "floor"
      ? placeOn(shape, p, q)
      : lay(shape, p, this.yaw);
  }
  /** A hit that flies, about to leave from where its shape is now. */
  private flying(h: Hit) {
    const { reach } = h.fly!,
      s = this.hitShape(h);
    return new Flying(
      h,
      s.kind === "floor" ? ball(middle(s), 0.25) : s,
      { pos: this.heroPos, yaw: this.yaw },
      h.on === "spot"
        ? (this.falls.get(h) ?? this.landingAt(reach))
        : typeof reach === "number"
          ? null
          : this.landingSpot(reach),
    );
  }
  /** For the Collision window: a hit's shape now, and for one that flies its way and the area it strikes, at a frame. */
  private hitGhosts(h: Hit, frame: number) {
    if (!h.fly) return [{ shape: this.hitShape(h), fill: true }];
    const k = clamp((frame - h.f) / Math.max(1, (h.to ?? h.f) - h.f), 0, 1);
    return flightGhosts(
      () => this.flying(h),
      h.fly,
      k,
      (at) => this.foes.some((f) => f.alive && this.reaches(at, f)),
    );
  }
  /** What a hit's area is laid from: where a projectile lands, or what the hit is on. */
  private laidFrom(h: Hit) {
    return h.fly ? this.flying(h).end : this.hitFrom(h.on).p;
  }
  /** A projectile leaves. On its way it strikes what its shape touches; where it ends, all of its landing area. */
  private launch(h: Hit, go: Go) {
    const { fx } = this,
      shot = this.flying(h),
      { land, way } = h.fly!,
      tint = h.look ? tintOf(h.look, this.def.tint) : this.def.tint,
      seen = new Set<Foe>(),
      r =
        shot.shape.kind === "round"
          ? shot.shape.r
          : shot.shape.half.length() / 2;
    const touches = (s: Solid) =>
      this.foes.some((f) => f.alive && !seen.has(f) && this.reaches(s, f));
    const strikes = (s: Solid) =>
      this.strike(s, h.dmg, { ...this.blowOfHit(h, shot.behind), seen });
    this.run(go.span(h.f, h.to ?? h.f), (k) => {
      if (shot.over) return;
      shot.to(k, touches, strikes);
      if (way) this.shown(shot.shape, 0.05, h.type);
      if (!shot.over) {
        if (h.look) trailFlight(fx, h.look, tint, shot.at, r);
        return;
      }
      const area = shot.area();
      if (h.look) fx.flash(shot.at, tint, seen.size || land ? 1.6 : 0.8);
      if (!land || !area) return;
      // whoever stopped it has been struck; one that goes through lands as a blow of its own
      this.landArea(h, land, area, go, h.fly!.pierce ? new Set() : seen);
    });
  }
  /** What a projectile strikes where it ends: at once, or for as long as its area stays. */
  private landArea(
    h: Hit,
    { shape, tick, inside }: Landing,
    area: Shape,
    go: Go,
    seen: Set<Foe>,
  ) {
    const hit: Hit = {
      ...h,
      fly: undefined,
      to: undefined,
      shape,
      tick,
      inside,
    };
    if (h.look) {
      const r = Math.sqrt(floorSize(covered(area)) / Math.PI);
      this.fx.boom(
        middle(area).setY(0),
        r * 0.55,
        tintOf(h.look, this.def.tint),
      );
      sfx.boom(Math.min(1, r * 0.25));
      this.shake(Math.min(0.4, r * 0.1));
    }
    if (tick) return this.keepStriking(hit, tick, go, area, seen);
    if (h.look)
      openZone(this.fx, hit, () => area, this.def.tint, 0.35).step(0.3, []);
    this.due.push({ hit, go, seen, at: area });
  }
  /** What a hit does as a blow, pushing away from a point. */
  private blowOfHit(h: Hit, from: THREE.Vector3): Blow {
    return {
      type: h.type,
      throw: h,
      power: h.power ?? 3,
      life: h.tick?.every ?? (h.to ? 0.04 : 0.45),
      tint: this.def.tint,
      heavy: h.effect === "blow" || h.dmg >= HEAVY_HIT_DMG,
      from,
    };
  }
  /** The hits due this step, landing where their shapes are now. */
  private landHits() {
    for (const { hit: h, go, seen, at } of this.due.splice(0)) {
      if (!this.heroAlive || !this.world) continue;
      if (h.fly) {
        this.as(go.origin, () => this.launch(h, go));
        continue;
      }
      const before = seen.size,
        shape = at ?? this.hitShape(h);
      const away = at || h.on === "spot" ? middle(shape) : this.heroPos.clone(),
        swung = h.type === "physical" && onWeapon(h) && !h.to && !h.tick;
      this.strike(shape, h.dmg, {
        ...this.blowOfHit(h, away),
        follow: swung ? go.touched : undefined,
        seen,
        grip:
          h.carry !== undefined
            ? { hit: h, secs: h.tick?.secs ?? go.span(h.f, h.carry) }
            : at && h.effect === "stagger"
              ? "keep"
              : undefined,
      });
      if (seen.size === before) continue;
      if (go.each) [...seen].slice(before).forEach(go.each);
      if (go.press) this.pressIn();
      go.press = false;
    }
  }
  /**
   * Lands a move's hits on their frames. len: its clip's seconds; null for a move that paces its own clip, whose hits
   * land as the clip reaches them.
   */
  private scheduleHits(key: string, len: number | null, press = false) {
    const hits = hitsInPlay(key),
      n = clipFrames(key);
    this.go = null;
    this.falls = new Map(
      hits
        .filter((h) => h.fly && h.on === "spot")
        .map((h) => [h, this.landingAt(h.fly!.reach)]),
    );
    if (!hits.length) return;
    const [fall] = this.falls.values();
    if (fall && this.landing) this.landing = fall.clone(); // what the skill draws comes down with it
    const go: Go = {
      left: [...hits].sort((a, b) => a.f - b.f),
      touched: new Set(),
      origin: { owner: 0, clock: this.clock },
      span: (a, b) => ((b - a) / n) * (len ?? n / CLIP_FPS),
      press,
    };
    this.go = go;
    const land = (hit: Hit) => {
      go.left = go.left.filter((h) => h !== hit);
      const { f, to = f, tick } = hit,
        seen = new Set<Foe>();
      if (tick) return this.keepStriking(hit, tick, go);
      if (hit.fly) return void this.due.push({ hit, go, seen });
      const area = this.hitShape(hit),
        secs = go.span(f, to);
      if (hit.look)
        openZone(
          this.fx,
          hit,
          () => area,
          this.def.tint,
          Math.max(0.35, secs),
        ).step(0.3, []);
      if (to > f) this.run(secs, () => this.due.push({ hit, go, seen }));
      else this.due.push({ hit, go, seen });
    };
    let held = hits.filter((h) => h.carry !== undefined && !h.tick);
    const until = (h: Hit) => Math.max(h.carry!, h.to ?? h.f) / n;
    if (len === null)
      this.run(
        this.busy,
        () => {
          const at = this.hero!.currentAt;
          held.filter((h) => until(h) <= at).forEach((h) => this.letGo(h));
          held = held.filter((h) => until(h) > at);
          go.left.filter((h) => h.f / n <= at).forEach(land);
        },
        () => held.forEach((h) => this.letGo(h)),
      );
    else {
      for (const h of hits) this.after((h.f / n) * len, () => land(h));
      for (const h of held) this.after(until(h) * len, () => this.letGo(h));
    }
  }
  /** The foes a hit has carried come off it, and only now does its effect send them off. */
  private letGo(hit: Hit) {
    const { x, z } = this.heroPos,
      power = hit.power ?? 3;
    for (const f of this.carried.release(hit)) {
      if (this.quiet || hit.effect === "stagger") continue;
      const re = f.hit(0, f.pos.x - x, f.pos.z - z, hit, power);
      this.react(f, re, f.center(), this.def.tint, power);
    }
  }
  /**
   * A hit that moves with him stops when he is cut short; one that stays where it landed (at) lasts its time. seen: whom
   * its first strike leaves alone.
   */
  private keepStriking(
    hit: Hit,
    { every, secs, moves }: Tick,
    go: Go,
    at = moves || hit.fly ? undefined : this.hitShape(hit),
    seen = new Set<Foe>(),
  ) {
    const start = () => {
      const zone =
        !hit.fly && (hit.look || hit.inside)
          ? openZone(
              this.fx,
              hit,
              () => at ?? this.hitShape(hit),
              this.def.tint,
              secs,
              moves,
            )
          : null;
      const end = () => {
        zone?.end();
        this.letGo(hit);
      };
      if (moves && zone) this.onInterrupt.push(zone.end);
      let t = every,
        left = Math.ceil(secs / every - 1e-6);
      this.run(
        secs,
        (_k, dt) => {
          if (go.over && !at) return end();
          zone?.step(dt, this.foes);
          if ((t += dt) < every || !left) return;
          t -= every;
          left--;
          this.due.push({ hit, go, seen, at });
          seen = new Set();
        },
        end,
      );
    };
    if (at) this.detach(start);
    else start();
  }
  /**
   * The weapon crosses a foe between two frames, so the shape of a single-frame hit to come is followed all the way;
   * whoever it touches, the hits that follow strike too.
   */
  private followHits() {
    const go = this.go,
      next = go?.left[0];
    if (!next || next.type !== "physical" || !onWeapon(next)) return;
    const shape = this.hitShape(next);
    for (const f of this.foes)
      if (f.alive && this.reaches(shape, f)) go.touched.add(f);
  }
  private run(dur: number, fn: Task["fn"], end?: () => void) {
    this.tasks.push({
      t: 0,
      dur,
      fn,
      end,
      owner: this.owner,
      clock: this.clock,
    });
  }
  private hitstop(s: number) {
    if (this.quiet) return;
    this.stop = Math.max(this.stop, s);
  }
  private slowmo(s: number, k: number) {
    this.slowT = s;
    this.slow = k;
  }
  private focusOn(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    if (v.z < 1)
      this.center.set(
        clamp(v.x * 0.5 + 0.5, 0.1, 0.9),
        clamp(v.y * 0.5 + 0.5, 0.15, 0.85),
      );
  }
  private readonly tip = new THREE.Vector3();
  private chest(out = new THREE.Vector3()) {
    return out.copy(this.heroPos).setY(this.heroPos.y + 0.85);
  }

  /** Tilts the view up or down. A mostly sideways swipe doesn't tilt at all, so a hand that drifts a little keeps the aim level. */
  private tiltView(dx: number, dy: number, now: number) {
    const s = this.swipe,
      fade = Math.exp(-Math.max(0, now - s.at) / 80);
    s.at = now;
    s.x = s.x * fade + Math.abs(dx);
    s.y = s.y * fade + Math.abs(dy);
    const want =
      this.tilt + dy * TILT.step * smooth(0.35, 0.8, s.y / (s.x + 0.001));
    // Never far ahead of the view, so it stops when the mouse stops.
    this.tilt = clamp(
      clamp(want, this.camPitch - 0.05, this.camPitch + 0.05),
      -LOOK.up,
      this.snipeAim ? SNIPE_DOWN : LOOK.down,
    );
    if (this.snipeAim && dy) this.snipeAim.foe = null; // the player aims now
  }
  /** Where the camera belongs and which way it looks: behind the hero and over the right shoulder (straight behind him with debug mode's windows open). */
  private view() {
    const w = this.wide,
      side = this.debugTools.lab ? 0 : SHOULDER * (1 - w),
      p = lerp(this.camPitch, Math.max(this.camPitch, 0.22), w),
      d = this.camDist,
      c = Math.cos(p);
    const dir = new THREE.Vector3(
        Math.sin(this.camYaw) * c,
        -Math.sin(p),
        Math.cos(this.camYaw) * c,
      ),
      eye = forward(this.camYaw - Math.PI / 2, d * side)
        .add(this.camAt)
        .addScaledVector(dir, -d);
    eye.y = Math.max(eye.y, this.world!.height(eye.x, eye.z) + 0.35);
    return { eye, dir };
  }
  /** What the crosshair is on: a foe, the floor, or a point far ahead. Nothing is steered toward foes. */
  private aim(pad = 0.1) {
    const { eye, dir } = this.view(),
      flat = Math.hypot(dir.x, dir.z),
      past =
        ((this.heroPos.x - eye.x) * dir.x + (this.heroPos.z - eye.z) * dir.z) /
        (flat * flat);
    let t = dir.y < -0.01 ? Math.min(45, -eye.y / dir.y) : 45,
      foe: Foe | undefined;
    t = Math.max(t, past + 1);
    for (const f of this.foes) {
      if (!f.alive) continue;
      const dx = f.pos.x - eye.x,
        dz = f.pos.z - eye.z,
        at = (dx * dir.x + dz * dir.z) / (flat * flat),
        y = eye.y + dir.y * at - f.pos.y;
      if (
        at > past &&
        at < t + f.radius &&
        Math.abs(dx * dir.z - dz * dir.x) / flat < f.radius + pad &&
        y > -0.5 &&
        y < f.rig.spec.scale * 1.5 + pad
      ) {
        t = at;
        foe = f;
      }
    }
    return { point: eye.addScaledVector(dir, t), foe };
  }
  /** Turns and tilts the view so that the crosshair rests on a foe. */
  private lookAtFoe(f: Foe) {
    if (this.debugTools.lab) return;
    const { eye } = this.view(), // over her shoulder, so not the way she herself sees it
      dx = f.pos.x - eye.x,
      dz = f.pos.z - eye.z,
      y = f.pos.y + f.rig.spec.scale * 0.8;
    this.camYaw = Math.atan2(dx, dz);
    this.tilt = clamp(
      Math.atan2(eye.y - y, Math.hypot(dx, dz)),
      -LOOK.up,
      SNIPE_DOWN,
    );
  }
  /** Turns the hero to the crosshair and remembers the spot for skills that land somewhere. */
  private takeAim() {
    const p = this.aimed.copy(this.aim(0.4).point),
      dx = p.x - this.heroPos.x,
      dz = p.z - this.heroPos.z;
    this.yaw =
      this.camYaw +
      clamp(wrapAngle(Math.atan2(dx, dz) - this.camYaw), -0.6, 0.6);
  }
  /** Distance to the nearest foe straight ahead, so a lunge stops short of it. */
  private reach(range: number) {
    let best = Infinity;
    for (const f of this.foes) {
      const dx = f.pos.x - this.heroPos.x,
        dz = f.pos.z - this.heroPos.z,
        d = Math.hypot(dx, dz) - f.radius;
      if (
        f.alive &&
        d < range &&
        Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw)) < 0.5
      )
        best = Math.min(best, d);
    }
    return best;
  }
  /** Direction held on WASD, measured from the way the hero faces: 0 ahead, a quarter turn is left. */
  private held(): number | null {
    if (this.stick) return Math.atan2(this.stick.x, this.stick.z);
    const k = this.keys,
      x =
        (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) -
        (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0),
      z =
        (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) -
        (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    return x || z ? Math.atan2(x, z) : null;
  }
  /** Swings the view sideways. Mid-skill the hero can't turn, so the view stops at the limit; otherwise the hero turns to keep up. */
  private turnView(by: number) {
    if (this.debugTools.lab) {
      this.orb.yaw += by;
      return this.faceView();
    }
    if (this.snipeAim) this.snipeAim.foe = null;
    if (this.rooted && !this.snipeAim) {
      const now = wrapAngle(this.camYaw - this.anchor),
        max = Math.max(LOOK.side, Math.abs(now));
      by = clamp(now + by, -max, max) - now;
    }
    this.camYaw += by;
  }
  /** The aimed spot on the floor, no further than `range`. */
  private spot(range: number) {
    const d = this.aimed.clone().sub(this.heroPos).setY(0);
    return this.inside(d.clampLength(0, range).add(this.heroPos).setY(0));
  }
  /**
   * Where he aims, no nearer than near and no further than far. Aimed past that, it is where the most foes stand in front
   * of him within it (the nearest of equals) instead.
   */
  private landingSpot([near, far]: readonly [number, number]) {
    const { heroPos: H } = this,
      ahead = forward(this.yaw),
      aim = this.aimed.clone().sub(H).setY(0),
      at = (d: THREE.Vector3) => {
        const way = d.length() > 0.05 ? d.clone().normalize() : ahead;
        return this.inside(
          H.clone()
            .addScaledVector(way, clamp(d.length(), near, far))
            .setY(0),
        );
      };
    if (aim.length() <= far) return at(aim);
    const foes = this.foes.filter((f) => f.alive);
    let best: THREE.Vector3 | null = null,
      most = 1,
      nearest = Infinity;
    for (const f of foes) {
      const d = f.pos.clone().sub(H).setY(0),
        away = d.length();
      if (away > far || d.dot(ahead) < away * LAND.cone) continue;
      const p = at(d),
        n = foes.filter(
          (o) => Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < LAND.crowd,
        ).length;
      if (n < most || (n === most && away >= nearest)) continue;
      best = p;
      most = n;
      nearest = away;
    }
    return best ?? at(aim);
  }
  /** Where one with this reach comes down: always that far ahead, or where he aims between two distances. */
  private landingAt(reach: Reach) {
    return typeof reach === "number"
      ? this.inside(forward(this.yaw, reach).add(this.heroPos).setY(0))
      : this.landingSpot(reach);
  }
  private inside(p: THREE.Vector3, pad = 0.6) {
    const r = Math.hypot(p.x, p.z),
      m = ARENA_RADIUS - pad;
    if (r > m) {
      p.x *= m / r;
      p.z *= m / r;
    }
    return p;
  }

  /** A hit with no power given: crushing if it throws hard, hard if it lifts or shoves, light otherwise. */
  private powerOf(launch: number, push: number): 1 | 2 | 3 {
    return launch >= 9 || push >= 8 ? 3 : launch > 2 || push >= 5 ? 2 : 1;
  }

  /** Numbers off one foe in quick succession climb, so each can be read. */
  private popRow(f: Foe) {
    const was = this.popped.get(f),
      row = was && this.time - was.at < POP_ROWS.gap ? was.row + 1 : 0;
    this.popped.set(f, { at: this.time, row });
    return row % POP_ROWS.max;
  }
  private readonly popped = new WeakMap<Foe, { at: number; row: number }>();
  private strikeFoe(
    f: Foe,
    dmg: number,
    from: THREE.Vector3,
    launch: number,
    push: number,
    tint: Tint,
    power = this.powerOf(launch, push),
    thrown = throwOf(launch, push),
  ): Reaction {
    for (const shape of hurtOf(f.kind, f.pos, f.yaw))
      this.debugTools.xray.flash(shape, XRAY_COLORS.struck, 0.3);
    if (this.quiet) return "armor";
    const crit = Math.random() < 0.24,
      d = Math.round(dmg * rand(0.9, 1.12) * (crit ? 1.8 : 1)),
      wasAlive = f.alive;
    const re = f.hit(d, f.pos.x - from.x, f.pos.z - from.z, thrown, power);
    const c = f.center();
    this.fx.hit(
      c
        .clone()
        .add(
          new THREE.Vector3(rand(-0.3, 0.3), rand(-0.2, 0.4), rand(-0.3, 0.3)),
        ),
      tint,
      f.heavy ? 1.3 : 0.9,
    );
    const row = this.popRow(f);
    this.pops.push({
      p: c.clone().setY(c.y + 0.6),
      t: 0,
      text: String(d),
      crit,
      hostile: false,
      dx: (row % 2 ? 1 : -1) * rand(8, 22),
      row,
    });
    if (this.pops.length > 70) this.pops.shift();
    this.react(f, re, c, tint, power);
    this.combo++;
    this.comboT = 3.2;
    this.best = Math.max(this.best, this.combo);
    this.damage += d;
    if (this.cut <= 0 && !this.dimT)
      this.gauge = Math.min(100, this.gauge + 0.55);
    if (wasAlive && !f.alive) {
      this.kills++;
      this.gauge = Math.min(100, this.gauge + 2);
      if (f.kind === "boss") this.felled(f);
    }
    return re;
  }

  /**
   * What the player sees and feels from one blow: light hits glance off armour with steel sparks and a dull tick; breaking a
   * big foe's guard flashes orange with a heavier pause; throwing one up or down hits hardest. Big foes and bosses say so in words.
   */
  private tagT = new WeakMap<Foe, number>();
  private react(
    f: Foe,
    re: Reaction,
    c: THREE.Vector3,
    tint: Tint,
    power: number,
  ) {
    const fx = this.fx,
      w = f.weight,
      tag = (text: string, color: Pop["color"], gap = 0) => {
        if (gap && this.time - (this.tagT.get(f) ?? -9) < gap) return;
        this.tagT.set(f, this.time);
        this.pops.push({
          p: c.clone().setY(c.y + 1.1),
          t: 0,
          text,
          crit: false,
          hostile: false,
          dx: 0,
          color,
        });
      };
    const steel: Tint = [0xffffff, 0xd8dce8, 0x6a7080],
      amber: Tint = [0xfff0c0, 0xff9a2a, 0xa03a08];
    switch (re) {
      case "armor":
        fx.sparks(c, steel, power === 1 ? 6 : 12, 6, 0.4);
        sfx.clank();
        this.feel(
          power === 1 ? 0.016 : power === 2 ? 0.045 : 0.07,
          power === 1 ? 0.04 : 0.2,
        );
        tag(w === "boss" ? "Unstoppable" : "Armor", "steel", 1.6);
        break;
      case "flinch":
        this.feel(0.03, 0.08);
        break;
      case "juggle":
        fx.sparks(c, tint, 5, 4, 0.8);
        this.feel(0.045, 0.1);
        break;
      case "stagger":
        fx.burst(c, f.radius * 1.4, amber, 0.25);
        fx.sparks(c, amber, 14, 7, 0.6);
        sfx.hit(true);
        this.feel(0.08, 0.3);
        tag("Stagger!", "amber");
        break;
      case "launch":
        if (w === "big") {
          fx.burst(c, f.radius * 1.6, amber, 0.3);
          fx.ring(f.pos, f.radius * 2.4, tint, 0.4);
          sfx.hit(true);
          this.feel(0.1, 0.4);
          tag("Launch!", "gold");
        } else this.feel(0.055, 0.18);
        break;
      case "knockdown":
        fx.burst(c, f.radius * 1.5, amber, 0.3);
        fx.puff(f.pos, 10, 2.2);
        fx.decal("crack", f.pos, f.radius * 2, tint[1], 1.4);
        sfx.hit(true);
        this.feel(0.1, 0.45);
        tag("Down!", "gold");
        break;
      case "kill":
        this.feel(w === "small" ? 0.05 : 0.12, w === "small" ? 0.15 : 0.5);
        break;
    }
  }
  /** Hit-pause and shake from one blow; the strongest blow of the frame wins. */
  private feel(stop: number, shake: number) {
    this.hitstop(stop);
    this.shake(shake);
  }

  /** A ground blow round p, r in radius (see pillar). */
  private area(
    p: THREE.Vector3,
    r: number,
    dmg: number,
    o: Omit<Blow, "from"> & { from?: THREE.Vector3 },
  ) {
    return this.strike(pillar(p, r), dmg, { ...o, from: o.from ?? p });
  }
  /** A blow filling a shape: every foe whose body it reaches is struck. Returns how many. */
  private strike(shape: Shape, dmg: number, o: Blow) {
    this.shown(shape, o.life ?? 0.45, o.type);
    let n = 0;
    for (const f of this.foes) {
      if (!f.alive || o.seen?.has(f)) continue;
      if (!this.reaches(shape, f) && !this.follows(o, f)) continue;
      o.seen?.add(f);
      const carry = typeof o.grip === "object" ? o.grip : null;
      if (!o.grip) this.carried.drop(f);
      this.strikeFoe(
        f,
        dmg,
        o.from,
        o.launch ?? 0,
        o.push ?? 3,
        o.tint,
        o.power ?? this.powerOf(o.launch ?? 0, o.push ?? 3),
        carry ? HELD : o.throw,
      );
      if (carry) this.carried.take(f, carry.hit, carry.secs);
      n++;
    }
    if (n) {
      sfx.hit(o.heavy);
      this.post.kick(o.heavy ? 0.13 : 0.035);
      if (o.heavy) this.feel(0.05, 0.2);
    } // a heavy skill keeps its weight whatever it hits
    return n;
  }
  private follows(o: Blow, f: Foe) {
    const dx = f.pos.x - this.heroPos.x,
      dz = f.pos.z - this.heroPos.z;
    return !!o.follow?.has(f) && Math.hypot(dx, dz) < FOLLOW_REACH + f.radius;
  }
  /** Whether a blow's shape reaches a foe's body. */
  private reaches(shape: Shape, f: Foe) {
    return touches(shape, f.kind, f.pos, f.yaw);
  }
  /** Debug mode: a blow's shape flashes in X-ray (a running sweep, every step). */
  private shown<T extends Shape>(
    shape: T,
    life = 0.08,
    type: HitType = "physical",
  ) {
    this.debugTools.xray.flash(shape, HIT_TYPES[type].hex, life);
    return shape;
  }
  /** As a plain attack lands he presses in after it, keeping the foe in reach. */
  private pressIn() {
    const room = this.reach(3.5),
      press = room < Infinity ? clamp(room - 0.8, 0, 0.6) : 0;
    if (press > 0)
      this.run(0.14, (_k, dt) => {
        this.heroPos.add(forward(this.yaw, (press / 0.14) * dt));
        this.inside(this.heroPos);
      });
  }
  /** His body is there to be hit: not in an i-frame of the move he is in. */
  private get exposed() {
    const hero = this.hero;
    if (!hero || !this.heroAlive || this.safe > 0) return false;
    const key = hero.moveKey ?? hero.currentClip;
    return !within(iframesInPlay(key), hero.currentAt * clipFrames(key));
  }
  private reachesHero(shape: Shape) {
    return this.exposed && touches(shape, "hero", this.heroPos, this.yaw);
  }
  /** A monster's blow: whether it reaches the hero's body. Shown in X-ray for life seconds. */
  foeBlow(shape: Shape, life = 0.4) {
    if (this.quiet) return false;
    this.debugTools.xray.flash(shape, XRAY_COLORS.foeBlow, life);
    return this.reachesHero(shape);
  }

  /** In a skill or a plain attack. */
  private get acting() {
    return !!(this.castId || this.swingId || this.sniper) || this.shooting;
  }
  /** Stop the skill or attack in progress at once: its pending steps and running tasks are dropped, he is free to move. */
  private interrupt() {
    const id = this.castId || this.swingId;
    this.bow = this.dodged = this.leap = null;
    this.snipe = null;
    this.snipeAim = null;
    this.endSniper();
    if (!id || this.cut > 0) return; // the awakening's cut-in plays out
    this.timers = this.timers.filter((t) => t.owner !== id);
    this.tasks = this.tasks.filter((t) => t.owner !== id);
    for (const f of this.onInterrupt) f();
    this.onInterrupt = [];
    this.castId = this.swingId = 0;
    this.hero?.stop(); // a skill's clip gives way to nothing else
    this.rooted = false;
    this.busy = 0;
    this.attackLock = 0;
    this.airCast = false;
    this.move = null;
    this.go = null;
    this.carried.release();
  }

  /** Her Air Snipe's arrow has gone and she is still coming down. */
  private get snipeFalling() {
    return (
      !!this.castId && this.castId === this.snipeFall && this.heroPos.y > 0.01
    );
  }
  private get showering() {
    return !!this.castId && this.castId === this.showerId;
  }

  /** The next hits that land on him are parried for no damage, until they are used up or secs pass: a shield sign over his head. */
  private raiseWard(hits: number, secs: number) {
    this.endWard();
    this.parries = hits;
    this.wardT = secs;
    this.wardSign = this.fx.shieldSign(() =>
      this.chest().setY(this.heroPos.y + 2.15),
    );
  }
  private endWard() {
    this.parries = this.wardT = 0;
    this.wardSign?.end();
    this.wardSign = null;
  }
  /** Debug mode's switch: the class's ward up or down, without the skill. */
  setWard(on: boolean) {
    const s = this.def.skills
      .flatMap((k) => k.steps)
      .find((k) => k.kind === "ward");
    if (on && s) this.raiseWard(s.n ?? 1, s.dur ?? 30);
    else this.endWard();
  }

  /** Out of the Sniper Stand, arrows spent or not: its cooldown runs from here. */
  private endSniper() {
    if (!this.sniper) return;
    this.sniper = null;
    if (this.hero) this.hero.stance = null;
    const slot = this.def.skills.findIndex((s) => s.anim === SNIPER.clip);
    if (slot >= 0) this.cds[slot] = this.def.skills[slot].cd;
  }
  private endGuard() {
    this.guardT = 0;
    if (this.hero) this.hero.guard = false;
  }

  /** The shield takes a blow: it lights up where it lands, sparks fly off its face, and the shock goes into the ground at his feet. */
  private shieldHit() {
    const blue: Tint = [0xf2f8ff, 0x7ab8ff, 0x1a3a9a],
      gold: Tint = [0xffffff, 0xffd060, 0xa06a10],
      H = this.heroPos;
    const face = this.hero!.shieldFace(new THREE.Vector3()) ?? this.chest();
    this.fx.flash(face, blue, 1);
    this.fx.burst(face, 0.6, blue, 0.2);
    this.fx.light(face, blue[1], 18, 0.3);
    this.fx.sparks(face, gold, 16, 7, 0.5);
    this.fx.sparks(face, blue, 8, 5, 0.8);
    // a tiny shield-rush footfall where the force goes into the ground: a few pebble spikes and a wisp of dust, smaller than a foot
    const g = forward(this.yaw, 0.12).add(H).setY(0);
    this.fx.spikes(g, 0.11, 4, blue, true, 0.22);
    this.fx.puff(g, 2, 0.35, 0xc8b898, 1.2, 0.45);
    sfx.hit();
    this.shake(0.14);
    this.hitstop(0.05);
  }

  /**
   * Solid bodies, each a primitive shape (see BODIES). Every pair whose shapes touch is pushed apart along the ground, each side
   * moving by the other's share of the mass: the hero walks goblins aside and they jostle him, a brute or the boss doesn't
   * give an inch to either and shoulders them out of its way. Bodies in the air (juggled, jumping) pass over the rest;
   * a hero rooted in a cast holds his ground against small foes. A foe pinned at the arena wall passes the push back.
   */
  private collide() {
    const H = this.heroPos,
      solid = (f: Foe) => f.alive && f.pos.y < 0.5,
      heroSolid = H.y < 0.8 && !this.ended;
    const share = (mine: number, theirs: number) =>
      mine === Infinity
        ? theirs === Infinity
          ? 0.5
          : 0
        : theirs === Infinity
          ? 1
          : theirs / (mine + theirs);
    const hero = () => solidOf("hero", H, this.yaw),
      body = (f: Foe) => solidOf(f.kind, f.pos, f.yaw);
    for (let pass = 0; pass < 2; pass++) {
      // two passes settle a crowd pressed together
      for (let i = 0; i < this.foes.length; i++) {
        const a = this.foes[i];
        if (!solid(a)) continue;
        for (let j = i + 1; j < this.foes.length; j++) {
          const b = this.foes[j];
          if (!solid(b)) continue;
          const p = this.part(body(a), body(b));
          if (!p) continue;
          const ka = share(a.mass, b.mass),
            kb = share(b.mass, a.mass);
          a.pos.x -= p.x * ka;
          a.pos.z -= p.z * ka;
          b.pos.x += p.x * kb;
          b.pos.z += p.z * kb;
        }
        if (!heroSolid) continue;
        const p = this.part(hero(), body(a));
        if (!p) continue;
        const hold = !!this.sniper || (this.rooted && a.mass < Infinity),
          kh = hold ? 0 : share(HERO_MASS, a.mass),
          kf = hold ? 1 : share(a.mass, HERO_MASS);
        H.x -= p.x * kh;
        H.z -= p.z * kh;
        a.pos.x += p.x * kf;
        a.pos.z += p.z * kf;
        const r = Math.hypot(a.pos.x, a.pos.z),
          lim = ARENA_RADIUS - a.radius; // pinned at the wall: the push comes back
        if (r > lim) {
          a.pos.x *= lim / r;
          a.pos.z *= lim / r;
          const back = this.part(body(a), hero());
          if (back) {
            H.x += back.x;
            H.z += back.z;
          }
        }
      }
    }
    this.inside(H);
  }
  /** How far, along the ground, b must move away from a to stop touching it; null when apart. */
  private part(a: Solid, b: Solid) {
    const c = contact(a, b);
    if (!c) return null;
    let x = c.n.x,
      z = c.n.z,
      flat = Math.hypot(x, z);
    if (flat < 1e-3) {
      // one is on top of the other: part them by their middles
      const d = middle(b).sub(middle(a));
      x = d.x || 1;
      z = d.z;
      flat = 1;
      const l = Math.hypot(x, z);
      x /= l;
      z /= l;
    } else {
      x /= flat;
      z /= flat;
    }
    const d = Math.min(c.depth / Math.max(flat, 0.3), 1);
    return { x: x * d, z: z * d };
  }

  /** Buffs come before the skill he is in (.cursor/rules/game-combat.mdc): the damage they leave of a hit, or null when one takes it. */
  private throughBuffs(dmg: number): number | null {
    // a ward parries the hit: no damage, no stagger, but the parry cuts short the skill or attack he is in
    if (this.parries > 0) {
      if (this.parryCd > 0) return null;
      this.parryCd = 0.35;
      if (!this.debugTools.lab) this.parries--; // debug mode's windows open: it doesn't wear out
      this.interrupt();
      this.shieldHit();
      this.pops.push({
        p: this.chest().setY(this.heroPos.y + 1.9),
        t: 0,
        text: this.parries ? `Parry ${this.parries}` : "Ward broken",
        crit: false,
        hostile: false,
        dx: 0,
      });
      this.wardSign?.pulse();
      if (!this.parries) this.endWard();
      if (this.hero!.hasClip("Parry")) this.hero!.skill("Parry", 0.43); // the shield comes up to take it
      return null;
    }
    return dmg;
  }
  /** A blow that reached him. stops: strong enough to break off the move he is in; any other only hurts, until too many land. */
  hurtHero(dmg: number, from: THREE.Vector3, push: number, stops: boolean) {
    if (!this.heroAlive || this.ended) return;
    // shield guard: every hit, from anywhere, lands on the raised shield; no damage, no stagger, he only slides back a little
    if (this.guardT > 0) {
      this.shieldHit();
      this.knock
        .copy(this.heroPos)
        .sub(from)
        .setY(0)
        .normalize()
        .multiplyScalar(Math.min(push, 6) * 0.25);
      this.pops.push({
        p: this.chest().setY(this.heroPos.y + 1.9),
        t: 0,
        text: "Block",
        crit: false,
        hostile: false,
        dx: rand(-20, 20),
        color: "steel",
      });
      return;
    }
    const left = this.throughBuffs(dmg);
    if (left === null) return;
    const d = Math.round(left * rand(0.9, 1.1));
    if (!this.debugMode) this.hp -= d;
    const goesOn = this.acting && !stops;
    const breaks =
      (!!this.sniper || this.showering) && (this.endured += d) >= BREAK_DMG;
    this.combo = 0;
    sfx.hurt();
    this.shake(goesOn ? 0.2 : 0.45);
    for (const s of hurtOf("hero", this.heroPos, this.yaw))
      this.debugTools.xray.flash(s, XRAY_COLORS.struck, 0.25);
    this.post.kick(0.1, 0.22, 0xff1020);
    this.hero!.glow.uFlash.value = 0.8;
    this.pops.push({
      p: this.chest().setY(this.heroPos.y + 1.9),
      t: 0,
      text: `-${d}`,
      crit: false,
      hostile: true,
      dx: 0,
    });
    this.hitsTaken = this.hitsTaken.filter(
      (t) => this.time - t < STAGGER_WINDOW,
    );
    this.hitsTaken.push(this.time);
    if (
      (this.hitsTaken.length >= STAGGER_HITS || breaks) &&
      this.hero!.hasClip("Stagger")
    ) {
      // one hit too many: knocked off balance, whatever he was doing stops, and he can't act until he finds his feet
      this.hitsTaken = [];
      this.interrupt();
      this.hero!.skill("Stagger", STAGGER_TIME);
      this.knock
        .copy(this.heroPos)
        .sub(from)
        .setY(0)
        .normalize()
        .multiplyScalar(push * 1.6);
      this.busy = Math.max(this.busy, STAGGER_TIME);
      this.attackLock = STAGGER_TIME;
      this.shake(0.6);
      this.pops.push({
        p: this.chest().setY(this.heroPos.y + 2.3),
        t: 0,
        text: "Staggered",
        crit: false,
        hostile: true,
        dx: 0,
        color: "amber",
      });
    } else if (!goesOn) {
      if (this.acting) {
        this.interrupt();
        this.pops.push({
          p: this.chest().setY(this.heroPos.y + 2.3),
          t: 0,
          text: "Interrupted",
          crit: false,
          hostile: true,
          dx: 0,
          color: "amber",
        });
      }
      this.knock
        .copy(this.heroPos)
        .sub(from)
        .setY(0)
        .normalize()
        .multiplyScalar(push);
      this.hero!.stop();
      this.hero!.play("hurt", 0.45);
      this.busy = Math.max(this.busy, 0.3);
      this.attackLock = 0.3;
    }
    hud.set({ hurt: ++this.ids });
    if (this.hp <= 0) {
      this.hp = 0;
      this.ended = true;
      this.tasks = [];
      this.hero!.play("down", 1, true);
      this.slowmo(1.2, 0.3);
      this.after(1.1, () => {
        hud.set({ phase: "defeat" });
        this.pushHud();
        document.exitPointerLock?.();
      });
    }
  }

  private felled(f: Foe) {
    this.ended = true;
    this.slowmo(1.5, 0.22);
    this.focusOn(f.center());
    this.post.kick(0.45, 0.6);
    this.fx.boom(f.center(), 6, this.def.tint);
    sfx.boom(2);
    this.safe = 9;
    for (const o of this.foes)
      if (o.alive)
        o.hit(99999, o.pos.x - f.pos.x, o.pos.z - f.pos.z, throwOf(9, 5));
    this.after(1.5, () => {
      this.hero?.play("cheer", 9, true);
      sfx.win();
    });
    this.after(2.7, () => {
      hud.set({ phase: "clear" });
      this.pushHud();
      document.exitPointerLock?.();
    });
  }

  private material(kind: Missile, t: Tint) {
    const glowing =
        kind === "arrow" ||
        kind === "sword" ||
        kind === "lance" ||
        kind === "orb" ||
        kind === "ice",
      key = glowing ? `g${t[1]}` : "solid";
    let m = this.mats.get(key);
    if (!m) {
      m = glowing
        ? new THREE.MeshBasicMaterial({
            vertexColors: true,
            color: new THREE.Color(t[1])
              .lerp(new THREE.Color(0xffffff), 0.22)
              .multiplyScalar(1.5),
            fog: false,
          })
        : new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.5,
            emissive: 0xffffff,
            emissiveIntensity: 0.08,
          });
      this.mats.set(key, m);
    }
    return m;
  }
  private missile(kind: Missile, t: Tint, scale: number) {
    const m = new THREE.Mesh(vfxGeometry(kind), this.material(kind, t));
    m.scale.setScalar(scale);
    m.castShadow = true;
    this.world!.scene.add(m);
    return m;
  }
  private shoot(
    s: Partial<Shot> & Pick<Shot, "mesh" | "pos" | "vel" | "dmg" | "tint">,
  ) {
    this.shots.push({ life: 2, r: 0.5, launch: 0, ...s });
  }

  /** A lobbed missile that lands on `to` in a second: an ember bomb, or a tumbling rock from a goblin's hand. */
  lobBomb(from: THREE.Vector3, to: THREE.Vector3, dmg: number, rock = false) {
    const T = 1.05,
      p = from.clone(),
      target = to.clone().setY(0);
    this.fx.warn(target, 1.9, T);
    this.shoot({
      mesh: rock
        ? this.missile("rock", EMBER, 0.32)
        : this.missile("orb", EMBER, 0.34),
      pos: p,
      vel: new THREE.Vector3(
        (target.x - p.x) / T,
        (0 - p.y) / T + 9 * T,
        (target.z - p.z) / T,
      ),
      gravity: 18,
      dmg,
      tint: EMBER,
      hostile: true,
      burst: 1.9,
      life: 3,
      floor: true,
      spin: rock ? 9 : 0,
    });
  }
  dropRock(p: THREE.Vector3, dmg: number, delay: number) {
    this.inside(p);
    this.fx.warn(p, 2.2, delay + 0.25);
    this.after(delay - 0.25, () =>
      this.shoot({
        mesh: this.missile("rock", EMBER, 1.7),
        pos: p.clone().setY(13),
        vel: new THREE.Vector3(0, -26, 0),
        dmg,
        tint: EMBER,
        hostile: true,
        burst: 2.2,
        life: 3,
        spin: 6,
        floor: true,
        trail: 1,
        stops: true,
      }),
    );
  }

  // ---- hero actions --------------------------------------------------------

  private attack() {
    const { only } = this.debugTools;
    if (only && !this.sniper) this.doMove(only);
    else this.attackNow();
  }
  /** A click of the attack: kept until the move under way is done. */
  private press() {
    if (this.snipeAim) {
      this.snipeAim.fire = true; // the Air Snipe's arrow, before its time is up
      return;
    }
    if (this.dodged && !this.debugTools.only) {
      this.dodged.shot = true;
      return;
    }
    if (this.diveOnClick() || this.rainOnDoubleClick()) return;
    const now = performance.now(),
      gap = (now - this.click.at) / 1000;
    this.click.at = now;
    this.click.pace =
      gap < BOW.shot
        ? clamp((BOW.shot / gap) * 1.15, BOW.pace, BOW.fastest) // a little ahead of the clicks, so none is lost
        : BOW.pace;
    this.queued = true;
  }
  /** A click in a jump with its row of the bar up: Eagle Dive, when it is ready. */
  private diveOnClick() {
    const up = this.hero?.clipName === "Jump" || this.soaring;
    if (!up || this.heroPos.y <= 0.01) return false;
    const slot = this.def.skills.findIndex((s) => s.anim === EAGLE_DIVE.clip),
      skill = this.def.skills[slot];
    if (!skill || skill.row !== hud.get().page || this.cds[slot] > 0)
      return false;
    this.bow = null;
    this.queued = false;
    this.cast(slot);
    return true;
  }
  /** The second of two quick clicks in a jump: Air Rain from where she is, when it is ready. */
  private rainOnDoubleClick() {
    const airborne = this.hero?.clipName === "Jump" || this.snipeFalling;
    if (!airborne || this.heroPos.y <= 0.01) return false;
    const slot = this.def.skills.findIndex((s) => s.anim === AIR_RAIN.clip),
      now = performance.now();
    if (slot < 0 || this.cds[slot] > 0) return false;
    if (now - this.airClick > AIR_RAIN.double * 1000) {
      this.airClick = now; // the first still shoots
      return false;
    }
    this.airClick = 0;
    this.cast(slot);
    return true;
  }
  /** The bow is in the middle of a shot; the next one waits for it. */
  private get shooting() {
    return !!this.bow && this.bow.t < 1;
  }
  private drawBow() {
    const hero = this.hero!;
    if (this.shooting) return;
    this.dodged = null;
    this.takeAim();
    if (hero.playing && hero.clipName !== "Jump") hero.stop(); // the tail of a dodge gives way
    this.bow = { t: 0, loosed: false, hold: BOW.hold, since: 0 };
  }
  /** Moves the shot on, and lets the arrow go when the clip does. */
  private stepBow(dt: number) {
    if (this.sniper) return this.stepSniperShot(dt);
    const hero = this.hero!,
      b = this.bow;
    if (!b) return;
    // a hit, a dodge, a win: whatever else she plays takes the arms back
    if (
      !this.heroAlive ||
      this.ended ||
      (hero.playing && hero.clipName !== "Jump")
    ) {
      this.bow = null;
      return;
    }
    if (b.t >= 1) {
      b.hold -= dt;
      if (b.hold <= 0) this.bow = null;
      return;
    }
    const quick = performance.now() - this.click.at < BOW.shot * 1000;
    b.t = Math.min(
      1,
      b.t + (dt * (quick ? this.click.pace : BOW.pace)) / BOW.shot,
    );
    if (b.t >= BOW.loose && !b.loosed) {
      b.loosed = true;
      this.looseArrow();
    }
  }
  /**
   * The Sniper Stand's shot keeps its own rhythm: she draws by herself from the lunge to the full draw and holds it there.
   * Letting go of the attack looses the arrow (let go sooner, it goes as soon as she is drawn), she is back in a flash, and
   * draws again.
   */
  private stepSniperShot(dt: number) {
    const hero = this.hero!,
      sniper = this.sniper!,
      { draw, snap, back, speed, size, life } = SNIPER,
      { loose } = BOW,
      down = this.mouse || this.keys.has("KeyJ");
    if (down) this.queued = true;
    // still sinking into the lunge, or something else has her
    if (!this.heroAlive || this.ended || hero.playing || this.busy > 0) {
      this.bow = null;
      return;
    }
    const b = (this.bow ??= { t: 0, loosed: false, hold: 0, since: 0 });
    if (b.loosed) {
      b.since += dt;
      if (b.since < back) return;
      if (!sniper.left) {
        this.bow = null;
        this.endSniper(); // the last arrow has gone
      } else this.bow = { t: 0, loosed: false, hold: 0, since: 0 };
      return;
    }
    b.since += dt;
    const was = b.t;
    b.t = loose * clamp((b.since - (draw - snap)) / snap);
    if (was < loose && b.t >= loose) this.sniperStomp();
    if (b.t < loose || down || !this.queued) return;
    this.queued = false;
    b.loosed = true;
    b.since = 0;
    sniper.left--;
    this.looseArrow({
      dmg: sniper.dmg,
      speed,
      size,
      life,
      pierce: true,
      tint: SNIPER.tint as Tint,
      float: true,
    });
    this.fx.ring(this.heroPos, 2, SNIPER.tint as Tint, 0.35);
    this.shake(0.08);
  }
  /** The weight of the draw lands: rocks and dust burst out of the ground in front of her, which cracks. */
  private sniperStomp() {
    const fx = this.fx,
      front = forward(this.yaw, 1.3).add(this.heroPos).setY(0);
    fx.debris(front, 16, 7, 0x8a7c68);
    fx.debris(front, 8, 4, 0x5c5246);
    fx.puff(front, 8, 1.3, 0xc8b898);
    fx.decal("crack", front, 1.5, SNIPER.tint[1], 0.9);
    fx.ring(front, 1.8, SNIPER.tint as Tint, 0.25);
    sfx.boom(0.3);
    this.shake(0.16);
  }
  /**
   * How far through the bow's clip she is (0-1), or null with no shot under way. In the Sniper Stand, after the release she
   * whips back to the start of the next draw instead of playing the clip out.
   */
  private armsAt() {
    const b = this.bow;
    if (!b || !this.sniper) return b?.t ?? null;
    if (!b.loosed) return b.t;
    const { loose } = BOW,
      u = Math.min(1, b.since / SNIPER.back);
    return loose + (1 - loose) * (1 - (1 - u) ** 2);
  }
  /** The Sniper Stand's look: the bow and arrow darken to green as she draws, and green light rises round her feet. */
  private stepSniperLook(dt: number) {
    const b = this.bow,
      drawing = !!this.sniper && !!b && !b.loosed;
    this.hero!.tintBow(
      SNIPER.green,
      drawing ? clamp((b.since / SNIPER.draw) * 2) : 0, // it gathers while she waits
    );
    if (!this.sniper) return;
    const t = SNIPER.tint as Tint;
    if (Math.random() < dt * 14) this.fx.motes(this.heroPos, t, 1, 0.9, 1.6);
    if (Math.floor(this.time / 0.9) !== Math.floor((this.time - dt) / 0.9))
      this.fx.ring(this.heroPos, 1.4, t, 0.8);
  }
  /** Where a Dodge Shot begun here ends: straight back from the way the view looks. */
  private behind() {
    return forward(this.camYaw, -DODGE_SHOT.far).add(this.heroPos).setY(0);
  }
  /** A click during a dodge waits here for the cartwheel to land. */
  private stepDodged(dt: number) {
    const d = this.dodged;
    if (!d) return;
    d.left -= dt;
    if (!this.heroAlive || this.ended || this.guardT > 0) this.dodged = null;
    else if (d.shot && this.busy <= 0) this.dodgeShot(d);
    else if (d.left <= 0) this.dodged = null;
  }
  /** Out of the dodge into a diagonal lunge: she stands dead still and draws. The arrow goes, and throws her back in a flash to `far` metres behind where the dodge began. */
  private dodgeShot(d: NonNullable<Game["dodged"]>) {
    const hero = this.hero!,
      { clip, dur, busy, there, loose, name, dmg, speed, size } = DODGE_SHOT,
      H = this.heroPos;
    this.dodged = this.bow = null;
    this.queued = false;
    this.tasks = this.tasks.filter((t) => t !== d.run); // she plants where the cartwheel has brought her
    this.takeAim();
    hero.stop();
    hero.skill(clip, dur);
    this.busy = this.attackLock = busy;
    this.swingId = ++this.ids;
    const on = () => hero.moveKey === clip; // another dodge cuts it short
    this.as({ owner: this.swingId, clock: this.startClock(clip, dur) }, () => {
      this.after(dur * loose, () => {
        if (!on()) return;
        this.looseArrow({ dmg, speed, size });
        this.fx.puff(H, 5, 1);
        sfx.dodge();
        const way = d.to.clone().sub(H).setY(0);
        let was = 0;
        this.run(dur * (there - loose), (k) => {
          const now = 1 - (1 - k) ** 2; // hardest at the release
          if (on()) H.addScaledVector(way, now - was);
          was = now;
        });
      });
      this.after(dur * there, () => {
        if (on()) this.fx.puff(H, 5, 1);
      });
    });
    if (!this.debugTools.looping)
      hud.set({
        banner: {
          id: ++this.ids,
          name,
          ribbon: "Shot",
          kind: "volley",
          tint: this.def.tint,
          awakening: false,
        },
      });
  }
  /**
   * Whirl Dash: up, then down the slope feet first, spinning, hitting from start to end; the floor, or a foe too big to
   * drill through, ends the dive and she stamps down in the lunge. The clip is scrubbed to match, however long the dive was.
   */
  private whirlDash(s: Step, t: Tint) {
    const {
        frames,
        dive,
        loop,
        plant,
        spring,
        drill,
        land,
        up,
        angle,
        rate,
        every,
        tick,
        r,
        ahead,
        burst,
      } = WHIRL_DASH,
      { fx, heroPos: H } = this,
      hero = this.hero!,
      yaw = this.yaw,
      from = H.y, // above the floor: called in a jump
      top = Math.max(up, from),
      slope = Math.tan(THREE.MathUtils.degToRad(angle)),
      pose = (f: number) => hero.scrub(Math.min(f, frames - 0.01) / frames);
    let time = 0,
      next = 0,
      landed = -1,
      height = 0;
    this.airCast = true;
    this.vy = 0;
    sfx.swing(true);
    fx.puff(H, 8, 1.5);
    fx.ring(H, 2, t);
    // her body and legs: from the hips to past the feet
    const body = () =>
      beam(
        H.clone().setY(H.y + 0.9),
        forward(yaw, 1.2)
          .add(H)
          .setY(H.y + 0.65),
        r,
      );
    const stamp = () => {
      const at = forward(yaw, ahead).add(H).setY(0);
      fx.decal("crack", at, burst, t[1], 0.9);
      fx.ring(at, burst * 1.2, t, 0.35);
      fx.puff(at, 10, 1.8);
      sfx.boom(1);
      this.shake(0.4);
      this.post.kick(0.2);
      this.area(at, burst, s.dmg, {
        launch: 5,
        push: 8,
        tint: t,
        heavy: true,
        from: H.clone().setY(0),
      });
    };
    // the lift, the drill, and the lunge down from wherever it stopped
    const move = (dt: number) => {
      if (time < spring) {
        const x = time / spring;
        H.y = from + (top - from) * (1 - (1 - x) ** 2);
        pose(dive * x);
        return;
      }
      if (landed < 0) {
        const fall = Math.min(H.y, (top / drill) * dt);
        H.y -= fall;
        H.addScaledVector(forward(yaw, 1), (fall / top) * (up / slope)); // the same reach from a jump, only steeper
        this.inside(H);
        pose(dive + (((time - spring) * rate) % 1) * (loop - dive));
        const shape = body();
        const stopped = this.foes.some(
          (f) => f.alive && f.mass === Infinity && this.reaches(shape, f),
        );
        if (H.y > 0 && !stopped) return;
        landed = time;
        height = H.y;
      }
      // down, stamp, hold, stand
      const since = time - landed,
        was = H.y;
      H.y = height * Math.max(0, 1 - since / 0.12);
      if (was > 0 && H.y === 0) stamp();
      else if (height === 0 && since === 0) stamp();
      const x = Math.min(1, since / (spring + drill + land - 0.05 - landed));
      pose(
        x < 0.15
          ? loop + (plant - loop) * (x / 0.15)
          : plant + (frames - plant) * ((x - 0.15) / 0.85),
      );
    };
    this.run(
      spring + drill + land - 0.05,
      (_k, dt) => {
        time += dt;
        move(dt);
        while (time >= next * every) {
          next++;
          this.strike(body(), tick, { push: 2, tint: t, from: H.clone() });
          if (landed >= 0) continue;
          fx.ghost(hero.root, t, 0.3);
          fx.motes(H.clone().setY(H.y + 0.9), t, 4, 0.6, 2);
          sfx.swing();
        }
      },
      () => {
        H.y = 0;
        this.vy = 0;
        this.airCast = false;
        hero.scrub(1);
      },
    );
  }
  /**
   * Eagle Dive: up and forward through a somersault, down on the spot ahead in a Y, then a backflip off the floor, hitting
   * from start to end. The clip is scrubbed to keep its pose with her height.
   */
  private eagleDive(s: Step, t: Tint) {
    const E = EAGLE_DIVE,
      { fx, heroPos: H } = this,
      hero = this.hero!,
      yaw = this.yaw,
      from = H.y, // above the floor: called in a jump
      top = Math.max(E.up, from + 0.6),
      falls = E.spin + E.drop,
      leaves = falls + E.plant,
      lands = leaves + E.flip,
      whole = lands + E.stand - 0.05;
    let time = 0,
      next = 0,
      went = 0,
      stamped = false;
    this.airCast = true;
    this.vy = 0;
    sfx.swing(true);
    fx.puff(H, 8, 1.5);
    fx.ring(H, 2, t);
    const mix = (a: number, b: number, k: number) => a + (b - a) * clamp(k);
    const stamp = () => {
      fx.decal("crack", H, E.burst, t[1], 0.9);
      fx.ring(H, E.burst * 1.2, t, 0.35);
      fx.puff(H, 12, 1.8);
      sfx.boom(1.2);
      this.shake(0.5);
      this.post.kick(0.25);
      this.area(H, E.burst, s.dmg, {
        launch: 6,
        push: 6,
        tint: t,
        heavy: true,
      });
    };
    this.run(
      whole,
      (_k, dt) => {
        time += dt;
        // how far along the ground she is by now, counted forward from where she began
        let gone: number, frame: number;
        if (time < E.spin) {
          const k = time / E.spin;
          H.y = mix(from, top, 1 - (1 - k) ** 2);
          gone = E.ahead * k;
          frame = mix(from > 0.01 ? E.off : 0, E.top, k); // off the floor already: no crouch
        } else if (time < falls) {
          const k = (time - E.spin) / E.drop;
          H.y = top * (1 - k * k);
          gone = E.ahead + E.dive * k;
          frame = mix(E.top, E.hit, k);
        } else if (time < leaves) {
          H.y = 0;
          gone = E.ahead + E.dive;
          frame = mix(E.hit, E.bounce, (time - falls) / E.plant);
        } else {
          const k = clamp((time - leaves) / E.flip);
          H.y = 4 * E.hop * k * (1 - k);
          gone = E.ahead + E.dive - E.back * k;
          frame =
            time < lands
              ? mix(E.bounce, E.down, k)
              : mix(E.down, E.frames, (time - lands) / E.stand);
        }
        H.addScaledVector(forward(yaw, 1), gone - went);
        went = gone;
        this.inside(H);
        hero.scrub(Math.min(frame, E.frames - 0.01) / E.frames);
        if (!stamped && time >= falls) {
          stamped = true;
          stamp();
        }
        while (time >= next * E.every) {
          next++;
          const low = H.clone().setY(H.y + 0.2);
          this.strike(beam(low, low.clone().setY(H.y + 1.7), E.r), E.tick, {
            push: 2,
            tint: t,
            from: H.clone(),
          });
          if (H.y > 0) {
            fx.ghost(hero.root, t, 0.3);
            sfx.swing();
          }
        }
      },
      () => {
        H.y = 0;
        this.vy = 0;
        this.airCast = false;
        hero.scrub(1);
      },
    );
  }
  /**
   * Rising Spin: four somersaults on the spot, facing the foe, climbing all the way, each a hit that floats it up after her,
   * with two green ribbons drawn by her feet, as a gymnast's; then down.
   */
  private risingSpin(s: Step, t: Tint) {
    const R = RISING_SPIN,
      { fx, heroPos: H } = this,
      hero = this.hero!,
      foe = this.spinTarget(),
      from = H.y,
      spins = R.turns * R.turn,
      high = from + R.turns * R.step,
      whole = R.crouch + spins + R.fall + R.land - 0.05;
    if (foe) this.yaw = Math.atan2(foe.pos.x - H.x, foe.pos.z - H.z);
    let time = 0,
      spun = -R.crouch,
      turned = 0,
      next = 0;
    const id = this.castId;
    this.soarId = id;
    this.airCast = true;
    this.vy = 0;
    sfx.swing(true);
    fx.puff(H, 6, 1.2);
    ["J_Bip_L_Foot", "J_Bip_R_Foot"].forEach((bone, side) => {
      const foot = new THREE.Vector3();
      fx.ribbon(
        () =>
          this.castId === id && time > R.crouch && time < R.crouch + spins
            ? hero.nodeWorld(bone, foot)
            : null,
        t,
        R.crouch + spins,
        side * Math.PI,
      );
    });
    this.run(
      whole,
      (_k, dt) => {
        time += dt;
        spun = time - R.crouch;
        let frame: number;
        if (spun < 0) frame = R.off * (time / R.crouch);
        else if (spun < spins) {
          H.y = from + R.step * (spun / R.turn);
          frame = R.off + (R.top - R.off) * (spun / spins);
          if (spun >= turned * R.turn) {
            turned++;
            sfx.swing(true);
            fx.ring(H, 1.2, t, 0.3, 0);
          }
        } else {
          const down = spun - spins,
            k = clamp(down / R.fall);
          H.y = high * (1 - k * k);
          frame =
            down < R.fall
              ? R.top + (R.touch - R.top) * k
              : R.touch + (R.frames - R.touch) * ((down - R.fall) / R.land);
        }
        hero.scrub(Math.min(frame, R.frames - 0.01) / R.frames);
        while (time >= next * R.every) {
          next++;
          // a column from the floor up to her: the foe coming up below is still struck
          const low = H.clone().setY(0);
          this.strike(beam(low, H.clone().setY(H.y + 1.5), R.r), s.dmg, {
            from: low,
            tint: t,
            push: 0,
            throw: { effect: "float", launch: R.lift, push: 0, lift: true },
          });
        }
      },
      () => {
        H.y = 0;
        this.vy = 0;
        this.airCast = false;
        fx.puff(H, 6, 1.2);
        hero.scrub(1);
      },
    );
  }
  /** pierce: it flies on level through every foe in its way, not down to the aimed spot. */
  private looseArrow({
    dmg = BOW.dmg,
    speed = BOW.speed,
    size = 1,
    life = BOW.life,
    pierce = false,
    tint = this.def.tint,
    float = false,
  }: {
    dmg?: number;
    speed?: number;
    size?: number;
    life?: number;
    pierce?: boolean;
    tint?: Tint;
    float?: boolean;
  } = {}) {
    const t = tint,
      p =
        this.hero!.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
        this.chest().add(forward(this.yaw, 0.7));
    this.takeAim(); // she may have walked on since the click
    const to = this.aimed.clone();
    if (pierce) {
      // along the crosshair, so that it also strikes the foes far behind the first
      const near = Math.hypot(to.x - p.x, to.z - p.z);
      to.add(forward(this.camYaw, Math.max(0, SNIPER.meet - near)));
      if (to.y < p.y + 1) to.y = p.y;
    }
    const vel = to.sub(p),
      ahead = forward(this.yaw, 1);
    if (vel.dot(ahead) < 1) vel.copy(ahead); // aimed at her own feet: straight on
    sfx.shot();
    this.fx.flash(p, t, 0.6 * size);
    this.shoot({
      mesh: this.missile("arrow", t, size),
      launch: float ? BOW.lift : 0,
      throw: float ? ARROW_THROW : ARROW_STAGGER,
      power: 2,
      pos: p,
      vel: vel.setLength(speed),
      dmg,
      tint: t,
      burst: 0.9,
      life,
      trail: pierce ? 6 : 1,
      pierce: pierce ? new Set() : undefined,
    });
  }
  /** Arrow i of an Air Rain: at its own spot on the ground ahead, the spots spread evenly over the patch; it bursts on what it meets. */
  private rainArrow(i: number, dmg: number) {
    const { near, far, side, speed, size, burst } = AIR_RAIN,
      p =
        this.hero!.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
        this.chest().add(forward(this.yaw, 0.7)),
      // two irrational steps: no two arrows share a spot and no corner is left bare
      to = forward(this.yaw, near + (far - near) * ((i * 0.7548776662) % 1))
        .add(
          forward(
            this.yaw + Math.PI / 2,
            side * (((i * 0.5698402911 + 0.5) % 1) * 2 - 1),
          ),
        )
        .add(this.heroPos)
        .setY(0);
    sfx.shot();
    this.shoot({
      mesh: this.missile("arrow", this.def.tint, size),
      launch: 0,
      throw: ARROW_STAGGER,
      power: 2,
      pos: p,
      vel: to.sub(p).setLength(speed),
      dmg,
      tint: this.def.tint,
      burst,
      trail: 1,
      floor: true,
    });
  }
  /** Arrow i of an Arrow Shower: up and over, to come down on its own spot of the circle ahead. */
  private showerArrow(i: number, dmg: number) {
    const { range, spread, flight, gravity, size, burst } = ARROW_SHOWER,
      p =
        this.hero!.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
        this.chest().add(forward(this.yaw, 0.7)),
      // evenly over the whole circle: each arrow a spot of its own on a sunflower spiral, out of order
      spot = (i * 37) % 100,
      to = forward(this.yaw, range)
        .add(this.heroPos)
        .add(forward(spot * 2.4, spread * Math.sqrt((spot + 0.5) / 100))),
      vel = to.sub(p).divideScalar(flight);
    vel.y = -p.y / flight + (gravity * flight) / 2;
    if (i % 3 === 0) sfx.shot(); // 20 a second would be one long noise
    this.shoot({
      mesh: this.missile("arrow", this.def.tint, size),
      launch: 0,
      throw: ARROW_STAGGER,
      power: 2,
      pos: p,
      vel,
      gravity,
      dmg,
      tint: this.def.tint,
      burst,
      life: flight * 2,
      trail: 1,
      floor: true,
      lob: true,
    });
  }
  private attackActs(): Action[] {
    return this.def.weapon === "mace"
      ? ["bashA", "bashB", "bashC", "finish"]
      : ["swingA", "swingB", "swingA", "over"];
  }
  private attackNow() {
    if (
      this.frozen ||
      this.busy > 0 ||
      !this.heroAlive ||
      this.ended ||
      this.guardT > 0
    )
      return;
    if (this.sniper?.left === 0) return; // the last shot is still under way
    if (this.def.weapon === "bow") return this.drawBow();
    // the mace chain is three pitch-like throws and a spinning lunge (art/characters/anime_male/combo.py); other weapons swing four times
    const hits = 4;
    const i = this.chainT > 0 ? this.chain % hits : 0,
      last = i === hits - 1;
    this.chain = (i + 1) % hits;
    this.chainT = 0.75;
    const ranged = this.def.ranged,
      t = this.def.tint;
    this.takeAim();
    if (this.hero!.clipName === "Parry") this.hero!.stop(); // a parry's clip gives way
    if (ranged) {
      const dur = last ? 0.46 : 0.26;
      this.busy = dur;
      this.attackLock = dur;
      this.hero!.play(
        last ? "shootB" : i % 2 ? "shootB" : "shootA",
        dur + 0.12,
      );
      sfx.shot();
      const n = last ? 3 : 1;
      this.after(0.06, () => {
        for (let j = 0; j < n; j++) {
          const p = this.chest().add(forward(this.yaw, 0.7)),
            vel = this.aimed
              .clone()
              .sub(p)
              .setLength(30)
              .applyAxisAngle(UP, (j - (n - 1) / 2) * 0.16);
          this.fx.flash(p, t, 0.8);
          this.shoot({
            mesh: this.missile("orb", t, last ? 0.42 : 0.3),
            pos: p,
            vel,
            dmg: last ? 60 : 46,
            tint: t,
            burst: last ? 1.8 : 0.9,
            life: 0.8,
            launch: last ? 6 : 0,
            trail: 1,
          });
        }
      });
      return;
    }
    const mace = this.def.weapon === "mace";
    // mace: each throw's clip plays over `len` so the next begins where it landed (0.65 of the clip); `hit` is when the
    // mace lands, `lunge` when the body travels. The fourth, Combo4, swirls the mace through a full circle and lunges into a heavy slam.
    const M = [
      { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0 },
      { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0 },
      { dur: 0.3, len: 0.46, hit: 0.21, lunge: 0 },
      { dur: 0.75, len: 0.95, hit: 0.52, lunge: 0.33 },
    ][i];
    const dur = mace ? M.dur : [0.27, 0.27, 0.3, 0.5][i],
      r = last ? (mace ? 4.4 : 3.7) : 3;
    this.busy = dur;
    this.attackLock = dur;
    const act = this.attackActs()[i],
      len = mace ? M.len : dur + 0.16,
      key = this.hero!.clipOf(act);
    this.hero!.play(act, len);
    this.swingId = ++this.ids;
    this.as({ owner: this.swingId, clock: this.startClock(key, len) }, () => {
      this.landing = null;
      this.scheduleHits(key || `Combo${i + 1}`, len, !last);
      this.swingAttack(i, r, mace ? M : null);
    });
  }
  /** One swing's lunge and light; mace: the mace throw's hit and lunge times. */
  private swingAttack(
    i: number,
    r: number,
    mace: { hit: number; lunge: number } | null,
  ) {
    const last = i === 3,
      t = this.def.tint;
    sfx.swing(last);
    const ahead = this.reach(mace && last ? 7 : 5.5),
      step =
        ahead < Infinity
          ? clamp(ahead - 1.1, 0, mace && last ? 3.8 : 2.8)
          : mace && last
            ? 1.8
            : 0.8;
    this.after(mace ? mace.lunge : 0, () =>
      this.run(0.14, (_k, dt) => {
        this.heroPos.add(forward(this.yaw, (step / 0.14) * dt));
      }),
    );
    const hitAt = mace ? mace.hit : last ? 0.17 : 0.08;
    this.after(hitAt, () => {
      this.fx.slash(this.heroPos, this.yaw, t, {
        r,
        tilt: (mace ? [1.45, 1.45, 1.45, 1.55] : [-0.22, 0.28, -0.6, 1.45])[i],
        flip: !mace && i === 1,
        dur: last ? 0.34 : 0.25,
      });
      if (this.def.weapon === "daggers" || this.def.weapon === "chakram")
        this.fx.slash(this.heroPos, this.yaw, t, {
          r: r * 0.85,
          tilt: [0.5, -0.4, 0.6, 1.1][i],
          flip: i !== 1,
          dur: 0.3,
        });
      const heavy = mace && last; // the swirling lunge lands harder and shakes the screen
      if (last) {
        const q = forward(this.yaw, 2.2).add(this.heroPos);
        this.fx.ring(q, heavy ? 3.6 : 2.6, t);
        this.fx.puff(q, heavy ? 10 : 6, 1.3);
        this.fx.decal("crack", q, heavy ? 2.4 : 1.7, t[1], 1.4);
      }
      if (heavy) this.shake(0.5);
    });
  }

  /** Debug mode: every body's shapes (solid and hurt) and the shots in flight, for X-ray. */
  private xrayBodies(): Drawn[] {
    const out: Drawn[] = [],
      body = (kind: Foe["kind"] | "hero", pos: THREE.Vector3, yaw: number) => {
        out.push({ shape: solidOf(kind, pos, yaw), color: XRAY_COLORS.solid });
        if (kind === "hero" && !this.exposed) return; // an i-frame
        for (const shape of hurtOf(kind, pos, yaw))
          out.push({
            shape,
            color: kind === "hero" ? XRAY_COLORS.hero : XRAY_COLORS.foe,
          });
      };
    if (this.heroAlive) body("hero", this.heroPos, this.yaw);
    for (const f of this.foes) if (f.alive) body(f.kind, f.pos, f.yaw);
    for (const sh of this.shots)
      out.push({
        shape: ball(sh.pos, sh.hostile ? SHOT_RADIUS.foe : SHOT_RADIUS.hero),
        color: XRAY_COLORS.shot,
      });
    return out;
  }
  /** Debug mode: a monster a few steps in front of the hero, facing him; it never loses health. */
  private dropDebugFoe(kind: FoeKind, still: boolean) {
    if (!this.world) return;
    const world = this.world,
      put = () => {
        if (this.world !== world || !this.debugMode) return;
        if (!this.specs.has(kind))
          this.specs.set(kind, foeSpec(kind, world.def.foe));
        const d = kind === "boss" ? 7 : kind === "brute" ? 4.5 : 3,
          side = (Math.random() - 0.5) * 1.6,
          p = this.heroPos
            .clone()
            .add(forward(this.yaw, d))
            .add(forward(this.yaw + Math.PI / 2, side));
        p.y = 0.1;
        this.inside(p);
        const f = new Foe(
          kind,
          this.specs.get(kind)!,
          p,
          this.power,
          this.hpMul,
        );
        f.immortal = true;
        f.still = still;
        f.yaw = Math.atan2(this.heroPos.x - p.x, this.heroPos.z - p.z);
        if (still) f.stand(p);
        this.foes.push(f);
        world.scene.add(f.rig.root);
      };
    if (this.specs.has(kind)) put();
    else void this.loadFoes([kind]).then(put, put);
  }
  private clearFoes() {
    this.carried.release();
    for (const f of this.foes) {
      f.rig.root.removeFromParent();
      f.rig.dispose();
    }
    this.foes = [];
    hud.set({ boss: null });
  }

  /** Debug mode: a picked move leaves every other one off, and using it by hand ends its loop. */
  private may(key: string | null) {
    const { only } = this.debugTools;
    if (only && only !== key) return false;
    this.debugTools.stop();
    return true;
  }
  /** Do a move by its key the way the fight does it; one that no button makes just plays its clip. */
  private doMove(key: string) {
    const hero = this.hero!,
      { skills, awakening } = this.def,
      hit = this.attackActs().findIndex((a) => hero.clipOf(a) === key),
      slot = skills.findIndex((s) => skillMove(s) === key);
    if (hit >= 0) {
      this.chain = hit;
      this.chainT = 1;
      this.attackNow();
    } else if (slot >= 0) {
      this.cds[slot] = 0;
      this.castNow(slot, "");
    } else if (awakening && skillMove(awakening) === key) {
      this.gauge = 100;
      this.castNow("ult", "");
    } else if (key === "Dodge") {
      this.dodgeCd = 0;
      this.dodge();
    } else if (key === DODGE_SHOT.clip)
      this.dodgeShot({
        to: this.behind(),
        left: 0,
        shot: true,
      });
    else if (key === "Jump") this.jump();
    else if (key === "IdleSheathe" || key === "IdleDraw") {
      this.sheathed = hero.sheathed = key === "IdleDraw";
      this.toggleSheathe();
    } else if (!hero.playing) {
      const clip = baseClip(key),
        len = debug.get().lengths[clip] ?? 1;
      hero.skill(clip, len, key);
      this.landing = null;
      this.as({ owner: 0, clock: this.startClock(key, len) }, () =>
        this.scheduleHits(key, len),
      );
    }
  }
  /** Debug mode: the move from its start: he is back on his spot, standing targets on theirs, the last go wiped. */
  private perform(key: string) {
    const skill = this.def.skills.find((s) => skillMove(s) === key);
    if (skill?.steps.some((s) => s.kind === "ward")) this.endWard(); // it comes up anew
    this.clearMove();
    if (this.strayed) this.home.copy(this.heroPos);
    this.strayed = false;
    this.heroPos.copy(this.home);
    this.camAt.set(this.home.x, this.camAt.y, this.home.z); // he aims along the view
    this.yaw = this.anchor = this.camYaw;
    for (const f of this.foes) if (f.still) f.stand();
    this.doMove(key);
  }
  /** Debug mode: he stands ready and nothing of the last move is still running. */
  private settled() {
    return (
      this.busy <= 0 &&
      !this.bow &&
      !this.rooted &&
      !this.sniper &&
      this.guardT <= 0 &&
      !this.hero!.playing &&
      this.heroPos.y <= 0 &&
      this.held() === null &&
      !this.tasks.some((t) => t.clock || t.owner)
    );
  }
  /** Debug mode: drops the move under way with everything it made. */
  private clearMove() {
    if (!this.hero) return;
    for (const f of this.onInterrupt) f();
    this.onInterrupt = [];
    const other = (t: Origin) => !t.clock && !t.owner;
    this.timers = this.timers.filter(other);
    this.tasks = this.tasks.filter(other);
    this.clocks = [];
    this.due = [];
    this.go = null;
    this.carried.release();
    this.move = this.rise = null;
    this.shots = this.shots.filter((s) => {
      if (!s.hostile) s.mesh.removeFromParent();
      return s.hostile;
    });
    this.castId = this.swingId = 0;
    this.bow = this.dodged = this.leap = null;
    this.snipe = null;
    this.snipeAim = null;
    this.endGuard();
    this.endSniper();
    this.rooted = this.airCast = this.queued = false;
    this.busy = this.safe = this.attackLock = this.chainT = 0;
    this.vy = this.heroPos.y = 0;
    this.knock.set(0, 0, 0);
    this.hero.stop();
    this.fx.clear(this.wardSign?.live); // the ward outlasts the move
    this.debugTools.xray.clear();
  }
  /** Debug mode: brings the move to a point of its clip (0-1), replaying it from its start when it is already past, or afresh. */
  private seek(key: string, frac: number, afresh = false) {
    const hero = this.hero!,
      muted = sfx.muted,
      to = Math.min(frac, 0.999), // at 1 the clip has ended
      on = () => (hero.moveKey ?? hero.currentClip) === key;
    this.quiet = sfx.muted = true;
    try {
      if (afresh || !on() || hero.currentAt > to + 1e-4) {
        this.perform(key);
        this.simulate(1e-4);
      }
      for (let i = 0; i < SEEK.max && !this.settled(); i++) {
        if (on() && hero.currentAt >= to - 1e-4) break;
        const step = SEEK.step / tempo.rate(key, hero.currentAt);
        this.simulate(clamp(hero.secondsTo(to) ?? step, 1e-4, step));
      }
    } finally {
      this.quiet = false;
      for (const f of this.foes) f.rig.root.position.copy(f.pos); // carried or pushed on the way here
      sfx.muted = muted;
      this.post.calm();
    }
  }

  /** Tab, standing idle only (no skill, no move, on the ground): the mace goes onto the left hip, or comes back to hand. */
  private toggleSheathe() {
    const hero = this.hero;
    if (
      !hero ||
      !hero.hasClip("IdleSheathe") ||
      !this.heroAlive ||
      this.ended ||
      this.busy > 0 ||
      this.rooted ||
      !!this.sniper ||
      this.guardT > 0 ||
      hero.playing ||
      this.heroPos.y > 0 ||
      this.held() !== null
    )
      return;
    const away = !this.sheathed,
      dur = away ? SHEATHE_TIME : DRAW_TIME;
    this.sheathed = hero.sheathed = away;
    const key = away ? "IdleSheathe" : "IdleDraw";
    hero.skill(key, dur);
    this.startClock(key, dur);
    this.busy = dur;
  }

  private dodge() {
    const leap = this.leap;
    if (leap && !this.frozen) {
      // the second press waits for the cartwheel to land
      const held = this.held();
      leap.next = held === null ? leap.way : this.camYaw + held;
      return;
    }
    if (
      this.frozen ||
      this.dodgeCd > 0 ||
      !this.heroAlive ||
      this.ended ||
      (this.rooted && !this.showering) ||
      this.cut > 0 ||
      this.guardT > 0
    )
      return;
    if (this.showering) this.interrupt();
    this.dodgeCd = 0.75;
    this.endSniper();
    this.bow = null;
    this.swingId = 0;
    const { dur, busy, len } = this.def.dodge ?? STEP_ASIDE;
    this.busy = busy;
    this.attackLock = 0;
    const held = this.held();
    this.followView();
    if (held !== null) this.yaw = this.camYaw;
    this.hero!.stop(); // out of a parry or a jump too
    this.hero!.play(
      this.hero!.hasClip("Dodge") ? "dodge" : "roll",
      dur,
      false,
      held ?? 0,
    ); // the model's own dodge when it has one
    sfx.dodge();
    this.fx.puff(this.heroPos, 4, 1);
    if (!this.hero!.moveKey) this.safe = Math.max(this.safe, dur + 0.06); // no clip to set i-frames on
    const yaw = this.yaw + (held ?? 0),
      to = this.behind();
    const clock = this.startClock(this.hero!.moveKey ?? "", dur);
    this.as({ owner: 0, clock }, () =>
      this.run(dur - 0.02, (k, dt) => {
        // fast off the mark, slower at the end; the 0.7 is what that leaves of the distance
        const v = len / 0.7 / (dur - 0.02);
        this.heroPos.add(forward(yaw, v * (1 - k * 0.6) * dt));
      }),
    );
    this.dodged =
      this.def.weapon === "bow" && this.hero!.hasClip(DODGE_SHOT.clip)
        ? {
            to,
            run: this.tasks[this.tasks.length - 1],
            left: dur + DODGE_SHOT.late,
            shot: false,
          }
        : null;
    this.snipe = this.hero!.hasClip(AIR_SNIPE.clip)
      ? { left: dur + AIR_SNIPE.late, asked: false, way: yaw }
      : null;
    this.leap = this.hero!.hasClip(SALTO.clip)
      ? {
          way: yaw,
          run: this.tasks[this.tasks.length - 1],
          left: dur + SALTO.late,
          next: null,
        }
      : null;
  }
  /** Up in a Rising Spin: an air attack may cut in. */
  private get soaring() {
    return (
      this.castId !== 0 &&
      this.castId === this.soarId &&
      this.heroPos.y > RISING_SPIN.follow
    );
  }
  /** The nearest foe Rising Spin can be called on: close by, and staggered, or in the air without being thrown. */
  private spinTarget() {
    const H = this.heroPos;
    let best: Foe | null = null,
      near: number = RISING_SPIN.near;
    for (const f of this.foes) {
      if (!f.alive) continue;
      const gap = Math.hypot(f.pos.x - H.x, f.pos.z - H.z) - f.radius,
        open =
          f.state === "stagger" ||
          (f.state === "air" &&
            Math.hypot(f.vel.x, f.vel.z) < RISING_SPIN.thrown);
      if (open && gap <= near) {
        best = f;
        near = gap;
      }
    }
    return best;
  }
  /** A right click with its row of the bar up: Rising Spin, if a foe is open to it; false leaves the click to others. */
  private askSpin() {
    const slot = this.def.skills.findIndex((k) => k.anim === RISING_SPIN.clip),
      skill = this.def.skills[slot];
    if (!skill || skill.row !== hud.get().page || this.cds[slot] > 0)
      return false;
    if (this.rooted || !this.spinTarget()) return false;
    this.snipe = this.leap = this.dodged = this.bow = null;
    this.queued = false;
    this.cast(slot);
    return true;
  }
  /** A right click in or just after a dodge asks for the Air Snipe, or the Whirl Dash on its row of the bar; false: there is no dodge to take it. */
  private askSnipe() {
    if (!this.snipe || this.debugTools.only) return false;
    this.snipe.asked = true;
    return true;
  }
  /** The right click waits here for the dodge to land. */
  private stepSnipe(dt: number) {
    const s = this.snipe;
    if (!s) return;
    s.left -= dt;
    if (!this.heroAlive || this.ended || this.guardT > 0 || this.rooted)
      this.snipe = null;
    else if (s.asked && this.busy <= 0 && this.heroPos.y <= 0.01)
      this.afterDodge();
    else if (!s.asked && s.left <= 0) this.snipe = null;
  }
  /** What the right click does: Whirl Dash (if it has cooled down) with its row of the bar up, else the Air Snipe. */
  private afterDodge() {
    const slot = this.def.skills.findIndex((k) => k.anim === WHIRL_DASH.clip);
    if (slot < 0 || this.def.skills[slot].row !== hud.get().page)
      return this.airSnipe();
    this.snipe = this.leap = this.dodged = this.bow = null;
    this.queued = false;
    this.cast(slot);
  }
  /** Up, two saltos backward, a second in the air to aim, one arrow, and down. */
  private airSnipe() {
    const hero = this.hero!,
      {
        clip,
        name,
        dur,
        frames,
        off,
        top,
        shift,
        loose,
        dmg,
        speed,
        size,
        life,
        level,
      } = AIR_SNIPE,
      H = this.heroPos,
      way = this.snipe?.way ?? this.yaw; // the spins carry her on the way she dodged
    this.snipe = this.leap = this.dodged = this.bow = null;
    this.queued = false;
    this.followView();
    // she turns to the nearest foe, and the crosshair goes onto it
    let foe: Foe | null = null,
      near = Infinity;
    for (const f of this.foes) {
      const d = Math.hypot(f.pos.x - H.x, f.pos.z - H.z);
      if (f.alive && d < near) [foe, near] = [f, d];
    }
    if (foe && !this.debugTools.lab)
      this.camYaw = Math.atan2(foe.pos.x - H.x, foe.pos.z - H.z);
    this.yaw = this.anchor = this.camYaw;
    this.snipeAim = { foe, fire: false };
    hero.stop();
    hero.skill(clip, dur);
    this.busy = this.attackLock = dur - 0.05; // nothing of hers cuts the clip before she is done
    this.swingId = 0;
    const id = ++this.ids;
    this.castId = id;
    this.onInterrupt = [];
    this.rooted = this.airCast = true;
    this.vy = 0;
    sfx.dodge();
    this.fx.puff(H, 8, 1.5);
    let shot = false,
      gone = 0; // how much of the way the saltos have carried her
    this.as({ owner: id, clock: this.startClock(clip, dur) }, () => {
      this.run(
        dur - 0.05,
        () => {
          // the clip's own frame; with the clip gone it counts as over, or she would be carried back
          let f = hero.moveKey === clip ? hero.currentAt * frames : frames;
          // a click while she hangs: on to the release, and she starts down at once
          if (this.snipeAim?.fire && f < top) this.snipeAim.fire = false;
          if (this.snipeAim?.fire && f < loose) {
            const skipped = ((loose - f) / frames) * dur;
            hero.scrub(loose / frames);
            task.t += skipped;
            this.busy -= skipped;
            this.attackLock -= skipped;
            f = loose;
          }
          H.y = airSnipeHeight(f);
          const spun = clamp((f - off) / (top - off));
          if (spun > gone) {
            H.addScaledVector(forward(way, shift), spun - gone);
            gone = spun; // only ever onward
          }
          if (shot) return;
          const on = this.snipeAim?.foe;
          if (on?.alive) this.lookAtFoe(on);
          this.takeAim(); // she faces whatever the crosshair is on
          if (f < loose) return;
          shot = true;
          this.snipeAim = null;
          this.snipeFall = id;
          this.tilt = Math.min(this.tilt, LOOK.down);
          const p =
              hero.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
              this.chest().add(forward(this.yaw, 0.7)),
            vel = this.aimed.clone().sub(p).setLength(speed),
            t = this.def.tint;
          sfx.shot();
          this.fx.flash(p, t, 1.6);
          this.shake(0.12);
          this.shoot({
            mesh: this.missile("arrow", t, size),
            pos: p,
            vel,
            dmg,
            tint: t,
            life,
            level,
            throw: ARROW_STAGGER,
            power: 2,
            trail: 4,
            pierce: new Set(),
          });
        },
        () => {
          H.y = 0;
          this.airCast = this.rooted = false;
          this.castId = 0;
          this.fx.puff(H, 6, 1.2);
        },
      );
      const task = this.tasks[this.tasks.length - 1];
    });
    if (!this.debugTools.looping)
      hud.set({
        banner: {
          id: ++this.ids,
          name,
          ribbon: "Shot",
          kind: "rain",
          tint: this.def.tint,
          awakening: false,
        },
      });
  }
  /** A second dodge press waits here for the cartwheel to land. */
  private stepLeap(dt: number) {
    const l = this.leap;
    if (!l) return;
    l.left -= dt;
    if (
      !this.heroAlive ||
      this.ended ||
      this.guardT > 0 ||
      this.rooted ||
      !!this.sniper ||
      this.airCast ||
      this.heroPos.y > 0.01
    )
      this.leap = null;
    else if (l.next !== null && this.busy <= 0) this.salto(l.run, l.next);
    else if (l.next === null && l.left <= 0) this.leap = null;
  }
  /** A side salto the way `way` (in the world), further than the dodge. */
  private salto(cartwheel: Task, way: number) {
    const hero = this.hero!,
      { clip, dur, busy, len, height, off, down } = SALTO,
      H = this.heroPos;
    this.leap = this.dodged = this.bow = null;
    this.snipe = null;
    this.queued = false;
    this.swingId = 0;
    this.tasks = this.tasks.filter((t) => t !== cartwheel);
    this.dodgeCd = 0.75;
    this.busy = busy;
    this.attackLock = 0;
    this.followView();
    this.yaw = this.camYaw;
    hero.stop();
    hero.play("salto", dur, false, wrapAngle(way - this.yaw));
    this.snipe = hero.hasClip(AIR_SNIPE.clip)
      ? { left: dur + AIR_SNIPE.late, asked: false, way }
      : null;
    sfx.dodge();
    this.fx.puff(H, 6, 1.2);
    this.airCast = true; // the height is the salto's own, not gravity's
    this.vy = 0;
    this.as(
      { owner: 0, clock: this.startClock(hero.moveKey ?? clip, dur) },
      () =>
        this.run(
          dur - 0.02,
          (k, dt) => {
            H.addScaledVector(forward(way, 1), (len / (dur - 0.02)) * dt);
            H.y = height * Math.sin(Math.PI * clamp((k - off) / (down - off)));
          },
          () => {
            H.y = 0;
            this.airCast = false;
            this.fx.puff(H, 4, 1);
          },
        ),
    );
  }

  /** Two quick presses of the same direction key dodge; the dodge goes where the keys held point. */
  private tapWalk(code: string, at: number) {
    const twice = this.tap?.code === code && at - this.tap.at <= DOUBLE_TAP;
    this.tap = twice ? null : { code, at };
    if (twice && this.may("Dodge")) this.dodge();
  }

  private jump() {
    if (
      this.frozen ||
      this.heroPos.y > 0.01 ||
      this.rooted ||
      !!this.sniper ||
      this.guardT > 0 ||
      !this.heroAlive ||
      this.busy > 0.1
    )
      return;
    this.vy = 8.6;
    this.airClick = 0;
    this.fx.puff(this.heroPos, 3, 0.7);
    if (!this.hero!.hasClip("Jump")) return;
    const len = (2 * 8.6) / 24; // the clip spans the time in the air: it lands as he does
    this.hero!.skill("Jump", len);
    this.rise = this.startClock("Jump", len);
  }

  // ---- touch (phones and tablets): the on-screen controls in ui/Touch.tsx call these -------------

  private get playing() {
    return hud.get().phase === "play" && !hud.get().paused;
  }
  private get frozen() {
    return this.practice && this.pace === 0;
  }
  /** The move stick: x to his left, z ahead, -1 to 1 each; pass null when it is let go. A small push walks nowhere. */
  setStick(x: number, z: number): void;
  setStick(off: null): void;
  setStick(x: number | null, z = 0) {
    this.stick = x === null || Math.hypot(x, z) < 0.25 ? null : { x, z };
  }
  /** A drag on the right of the screen, in CSS pixels: turns and tilts the view like the mouse (the turn speed setting applies). */
  touchLook(dx: number, dy: number, now: number) {
    if (!this.playing) return;
    if (this.orbiting) {
      this.orbitBy(dx, dy);
      if (!this.practice) this.faceView();
      return;
    }
    this.turnView(-dx * hud.get().mouse * TOUCH_STEP);
    this.tiltView(dx, dy * 1.4, now);
  }
  /** The attack button: held, it keeps the chain going, like holding the mouse button. */
  setAttack(on: boolean) {
    if (on && !this.playing) return;
    this.mouse = on;
    if (on) this.press();
  }
  touchDodge() {
    if (this.playing && this.may("Dodge")) this.dodge();
  }
  touchJump() {
    if (this.playing && this.may("Jump")) this.jump();
  }
  /** A skill button: pressing casts it; a held skill (a channel) lasts while the finger stays down, as with its key. */
  holdSkill(i: number, on: boolean) {
    const key = BAR_KEYS[i % BAR];
    if (!on) {
      this.keys.delete(key);
      return;
    }
    if (!this.playing || this.frozen) return;
    this.keys.add(key);
    this.cast(i);
  }
  /** Skill preview only: the V, T and F keys. */
  touchView() {
    if (this.practice) this.nextView();
  }
  touchPace() {
    if (this.practice) this.nextPace();
  }
  touchFreeze() {
    if (this.practice) this.toggleFreeze();
  }

  /** Show the next twelve skills on the bar, wrapping round. */
  flipPage() {
    const rows = barRows(this.def, BAR);
    if (rows.length < 2) return;
    hud.set({ page: (hud.get().page + 1) % rows.length });
    if (hud.get().phase !== "play") return;
    sfx.cast();
    this.fx.ring(this.heroPos, 1.6, this.def.tint, 0.3);
  }

  /** slot is an index into the class's skills, or 'ult' for the awakening. */
  cast(slot: number | "ult") {
    const s = slot === "ult" ? this.def.awakening : this.def.skills[slot];
    if (!s || !this.may(skillMove(s))) return;
    if (s.anim === RISING_SPIN.clip && !this.spinTarget()) return;
    if (this.sniper) {
      if (this.busy <= 0) this.endSniper(); // the key again: she stands up
    } else {
      const at = barRows(this.def, BAR)
        .map((row) => row.indexOf(slot as number))
        .find((k) => k >= 0);
      this.castNow(slot, at === undefined ? "" : BAR_KEYS[at]);
    }
  }
  /** holdKey: the key that keeps a channel going; "" holds it for CHANNEL_HOLD seconds. */
  private castNow(slot: number | "ult", holdKey: string) {
    if (
      hud.get().phase !== "play" ||
      hud.get().paused ||
      this.frozen ||
      !this.heroAlive ||
      this.ended ||
      (this.rooted && !this.snipeFalling && !this.soaring) ||
      this.cut > 0 ||
      this.guardT > 0
    )
      return;
    const ult = slot === "ult",
      skill: Skill | undefined = ult
        ? this.def.awakening
        : this.def.skills[slot];
    if (!skill || (ult ? this.gauge < 100 : this.cds[slot] > 0)) return;
    if (this.snipeFalling) {
      if (skill.anim !== AIR_RAIN.clip) return; // only an air skill follows
      this.interrupt();
    }
    if (this.soaring) {
      const air = [EAGLE_DIVE.clip, WHIRL_DASH.clip, AIR_RAIN.clip];
      if (!air.some((c) => c === skill.anim)) return; // only an air attack follows
      this.interrupt();
    }
    this.takeAim();
    // Air Rain called in a jump: she is off the floor already, so its crouch and spring-off are left out
    const skip =
      skill.anim === AIR_RAIN.clip && this.heroPos.y > 0.01
        ? AIR_RAIN.off / CLIP_FPS
        : 0;
    if (skip) {
      this.hero!.stop(); // the jump's clip gives way
      this.bow = null;
      this.queued = false;
    }
    const lead = ult ? CUT_IN : 0.05,
      lock =
        Math.max(...skill.steps.map((s) => (s.at ?? 0) + LOCK[s.kind](s))) -
        skip;
    this.busy = lead + lock;
    this.rooted = true;
    if (ult || !skillMove(skill))
      this.safe = Math.max(this.safe, lead + lock + 0.25); // no clip to set i-frames on
    this.swingId = 0;
    this.attackLock = this.busy;
    const channel = skill.steps.find((s) => s.kind === "channel");
    const key = skill.anim && !ult ? skillKey(skill.anim, skill.name) : "",
      // a channel paces its own clip, so its clock reads the clip's place
      clock = channel
        ? this.startClock(
            key,
            lead + (channel.at ?? 0) + CHANNEL_HOLD + CHANNEL_END,
            () => (this.hero!.moveKey === key ? this.hero!.currentAt : null),
          )
        : this.startClock(key, lead + lock + skip);
    const id = ++this.ids;
    this.castId = id;
    this.onInterrupt = [];
    this.as({ owner: id, clock }, () =>
      this.castSteps(slot, skill, {
        id,
        key,
        lead,
        lock,
        skip,
        holdKey,
        channel,
      }),
    );
  }
  private castSteps(
    slot: number | "ult",
    skill: Skill,
    {
      id,
      key,
      lead,
      lock,
      skip,
      holdKey,
      channel,
    }: {
      id: number;
      key: string;
      lead: number;
      lock: number;
      /** Seconds at the start of the clip that are left out. */
      skip: number;
      holdKey: string;
      channel?: Step;
    },
  ) {
    const ult = slot === "ult";
    if (channel)
      this.holdKey = holdKey; // the channel step itself lets him go
    else
      this.after(lead + lock, () => {
        if (this.castId === id) {
          this.rooted = false;
          this.castId = 0;
        }
      });
    if (!this.debugTools.looping)
      hud.set({
        banner: {
          id: ++this.ids,
          name: skill.name,
          ribbon: skill.ribbon,
          kind: skill.steps[0].kind,
          tint: skill.tint,
          awakening: ult,
        },
      });
    if (ult) {
      this.gauge = 0;
      this.cut = CUT_IN;
      this.shot = null;
      this.dimT = lead + lock;
      sfx.awaken();
      this.hero!.play("raise", CUT_IN + 0.1);
      this.post.kick(0.35, 0.7, skill.tint[1]);
      this.post.lines = 1.6;
      this.fx.light(
        forward(this.yaw + 0.5, 2).add(this.heroPos),
        0xffffff,
        26,
        CUT_IN * 1.8,
      );
      this.fx.decal(
        "rune",
        this.heroPos,
        3.4,
        skill.tint[1],
        CUT_IN + 0.8,
        1.6,
      );
      this.run(CUT_IN, () => {
        this.post.lines = 1;
        this.fx.gather(this.chest(), skill.tint, 4, 4.5);
        this.fx.motes(this.heroPos, skill.tint, 2, 1.8, 5);
      });
      this.after(CUT_IN * 0.92, () => {
        this.fx.boom(this.heroPos, 3, skill.tint);
        this.post.kick(0.3, 0.6, skill.tint[0]);
        this.shake(0.6);
        sfx.boom(1.4);
      });
    } else {
      this.cds[slot as number] = skill.cd;
      sfx.cast();
      if (!(skill.steps[0].kind === "charge" && skill.steps[0].dur)) {
        this.fx.flash(this.chest(), skill.tint, 2.2);
        this.fx.ring(this.heroPos, 1.9, skill.tint, 0.35);
      }
    } // a shield rush saves its light for the smash
    // A channel's clip is paced by its step: the raise (to frame 7 of 27) fills the lead-in, then the step scrubs it.
    if (skill.anim && !ult) {
      this.hero!.skill(
        skill.anim,
        channel ? (lead + (channel.at ?? 0)) / (7 / 27) : lead + lock + skip,
        key,
      );
      if (skip) this.hero!.scrub(skip / (lead + lock + skip));
    }
    for (const s of skill.steps)
      this.after(
        lead + (s.at ?? 0),
        () => this.heroAlive && this.step(s, s.tint ?? skill.tint),
      );
    this.landing = this.landingOf(skill.steps[0]);
    if (key) this.scheduleHits(key, channel ? null : lead + lock);
  }

  /** Where a step comes down on the ground: the cross on the aimed spot, the circle ahead with its near edge at his feet. */
  private landingOf({ kind, r = 2, len = 8 }: Step) {
    if (kind === "cross") return this.landingSpot([0, len]);
    if (kind !== "sanctum") return null;
    return this.inside(
      forward(this.yaw, r * 0.85)
        .add(this.heroPos)
        .setY(0),
    );
  }
  private step(s: Step, t: Tint) {
    const { fx, heroPos: H } = this,
      hero = this.hero!,
      n = s.n ?? 1,
      r = s.r ?? 2,
      dur = s.dur ?? 1,
      launch = s.launch ?? 0,
      yaw = this.yaw;
    switch (s.kind) {
      case "spin":
        hero.play("spin", n * 0.13 + 0.1);
        for (let i = 0; i < n; i++)
          this.after(i * 0.13, () => {
            fx.slash(H, this.yaw + i * 2.2, t, {
              r,
              whirl: true,
              tilt: rand(-0.25, 0.25),
              dur: 0.34,
              y: rand(0.6, 1.2),
            });
            if (i % 2 === 0) fx.ring(H, r * 1.1, t, 0.4);
            fx.puff(H, 3, 1.3, 0xc8b898, 5);
            sfx.swing(true);
            this.area(H, r, s.dmg, {
              launch,
              push: i === n - 1 ? 7 : 1,
              tint: t,
              heavy: i === n - 1,
            });
          });
        break;
      case "blow": {
        // Shield Blow: step through and drive the shield into whatever is in front; heavy knockback.
        hero.play("blow", 0.62);
        sfx.swing(true);
        this.after(0.1, () =>
          this.run(0.14, (_k, dt) => {
            H.add(forward(yaw, (1.3 / 0.14) * dt));
            this.inside(H);
          }),
        );
        this.after(0.25, () => {
          const ahead = forward(yaw, 1.1).add(H);
          fx.flash(ahead.clone().setY(1.1), t, 1.8);
          fx.ring(ahead, r * 0.8, t, 0.35);
          fx.slash(H, yaw, t, { r, tilt: 0.05, dur: 0.3 });
          fx.puff(ahead, 6, 1.4);
          this.focusOn(this.chest());
          this.shake(0.3);
          this.strike(front(H, yaw, 2 * r * Math.sin(0.9), r), s.dmg, {
            launch,
            push: 9,
            tint: t,
            heavy: true,
            from: H.clone(),
          });
        });
        break;
      }
      case "charge": {
        // dur, when given, is a run you can see (a shield rush) that ends in a spinning shield shove; otherwise a 0.26 s burst
        // A shield rush (dur given) runs plain, with no trail or sparks: every effect waits for the smash.
        const len = s.len ?? 10,
          from = H.clone(),
          seen = new Set<Foe>(),
          go = s.dur ?? 0.26,
          rush = !!s.dur;
        let g = 0,
          step = 1;
        hero.play("dash", 0.36);
        sfx.swing(true);
        if (!rush) {
          this.post.lines = 1;
          fx.trail(from, yaw, len, 2.4, t, 1);
          fx.ghost(hero.root, t);
        }
        if (s.dur)
          this.after(go + 0.2, () => {
            if (!this.heroAlive) return;
            const p = forward(this.yaw, 1.2).add(H); // the shield comes round to where the rush ended up facing
            fx.burst(p, 2.6, t);
            fx.ring(H, 3.4, t);
            fx.puff(H, 10, 1.8);
            sfx.hit();
            this.shake(0.35);
            this.post.kick(0.2);
          });
        this.run(
          go,
          (_k, dt) => {
            // a shield rush steers after the crosshair while it runs (the view turns freely, as in a channel); a burst goes straight
            if (rush) {
              const was = this.yaw;
              this.takeAim();
              this.yaw = dampAngle(was, this.yaw, RUSH_TURN, dt);
              this.anchor = this.yaw;
            }
            const by = forward(rush ? this.yaw : yaw, (len / go) * dt);
            H.add(by);
            this.inside(H);
            if (rush) {
              g += dt;
              if (g > 0.17) {
                g -= 0.17;
                step = -step; // a footfall: alternate feet, dust and rock kicked up
                const p = forward(this.yaw + Math.PI / 2, 0.18 * step).add(H);
                fx.puff(p, 5, 1, 0xc8b898, 2.4, 0.55);
                fx.spikes(p, 0.55, 4, t, true);
              }
              return;
            }
            fx.dashDust(H, yaw, t);
            g += dt;
            if (g > 0.05) {
              g = 0;
              fx.ghost(hero.root, t, 0.5);
            }
            const cut = this.shown(pillar(H, 2.3));
            for (const f of this.foes)
              if (f.alive && !seen.has(f) && this.reaches(cut, f)) {
                seen.add(f);
                this.strikeFoe(f, s.dmg, H, launch, 4, t);
                fx.slash(f.pos, yaw + rand(-1, 1), t, {
                  r: 2.2,
                  tilt: rand(-1.4, 1.4),
                  dur: 0.28,
                });
                sfx.hit();
                this.shake(0.12);
                this.hitstop(0.02);
              }
          },
          () => {
            this.focusOn(this.chest());
            if (rush) return;
            fx.slash(H, yaw, t, { r: 3.6, tilt: -0.3, dur: 0.4 });
            fx.ring(H, 3, t);
            fx.puff(H, 8, 1.6);
            this.post.kick(0.18);
          },
        );
        break;
      }
      case "leap": {
        const len = this.spot((s.len ?? 6) + 3).distanceTo(H);
        hero.play("leap", 0.8);
        sfx.swing(true);
        fx.puff(H, 8, 1.5);
        fx.ring(H, 2.4, t);
        this.airCast = true;
        this.run(
          0.6,
          (k, dt) => {
            H.add(forward(yaw, (len / 0.6) * dt));
            this.inside(H);
            H.y = Math.sin(Math.min(1, k * 1.0) * Math.PI) * 3.2;
            /* peak 2 body heights (1.6 each) */ if (k > 0.5) {
              fx.dashDust(this.chest().setY(H.y), yaw, t);
            }
            const tip = hero.weaponTip(this.tip);
            if (tip) {
              fx.torch(tip, EMBER);
              if (Math.floor(k * 60) % 6 === 0)
                fx.light(tip.clone().setY(tip.y - 1.4), EMBER[1], 30, 0.12);
            }
          },
          () => {
            H.y = 0;
            this.vy = 0;
            this.airCast = false;
            fx.boom(H, r * 0.62, t);
            fx.decal("crack", H, r, t[1], 3);
            fx.spikes(H, r, 14, t, true);
            fx.debris(H, 16, 11);
            fx.dome(H, r, t, 0.4);
            sfx.boom(1.3);
            this.focusOn(this.chest());
            this.post.kick(0.24, 0.12, t[1]);
            this.shake(0.7);
          },
        );
        break;
      }
      case "waves":
        for (let i = 0; i < n; i++)
          this.after(i * 0.17, () => {
            hero.play(i % 2 ? "swingB" : "swingA", 0.3);
            sfx.swing(true);
            const a = yaw + (n > 2 ? ((i % 3) - 1) * 0.2 : 0),
              f = forward(a),
              p = f.clone().multiplyScalar(1).add(H),
              hit = new Set<Foe>(),
              tilt = i % 2 ? 0.75 : -0.75;
            let g = 1;
            fx.slash(H, yaw, t, { r: 3, tilt, flip: i % 2 === 1 });
            this.run(0.55, (_k, dt) => {
              p.addScaledVector(f, ((s.len ?? 16) / 0.55) * dt);
              g += dt;
              if (g > 0.045) {
                g = 0;
                fx.slash(p, a, t, {
                  r: r * 1.25,
                  tilt,
                  dur: 0.3,
                  flip: i % 2 === 1,
                });
                fx.motes(p, t, 2, r * 0.7, 1.5);
                fx.puff(p, 1, 1.1);
              }
              const blow = this.shown(pillar(p, r), 0.3);
              for (const o of this.foes)
                if (o.alive && !hit.has(o) && this.reaches(blow, o)) {
                  hit.add(o);
                  this.strikeFoe(o, s.dmg, H, launch || 5, 4, t);
                  sfx.hit();
                  this.shake(0.08);
                }
            });
          });
        break;
      case "guard": {
        // Shield guard: the shield comes up before his face and he leans in behind it for dur seconds, walking with WASD;
        // every hit lands on the shield for no damage (hurtHero). Nothing else can be done until it drops.
        this.guardT = s.dur ?? 5;
        hero.guard = true;
        hero.stop();
        const face = hero.shieldFace(new THREE.Vector3()) ?? this.chest();
        fx.flash(face, t, 0.8);
        fx.ring(H, 1.6, t, 0.5);
        sfx.hit();
        this.shake(0.06);
        break;
      }
      case "sniper": {
        // Sniper Stand: planted in a diagonal lunge; the clicks shoot her n arrows, each through every foe in its way (stepBow, moveShots).
        this.sniper = { left: n, dmg: s.dmg };
        this.endured = 0;
        this.cds[this.def.skills.findIndex((k) => k.steps.includes(s))] = 0; // it starts when she stands up
        this.dodged = null;
        this.queued = false;
        hero.stance = SNIPER.clip;
        fx.puff(H, 3, 0.6);
        fx.ring(H, 2.6, SNIPER.tint as Tint, 0.7);
        fx.motes(H, SNIPER.tint as Tint, 30, 1, 3);
        break;
      }
      case "rain": {
        // Air Rain: up she goes, her body with her, an arrow every few frames of the clip at the ground ahead, and down again.
        const { frames, first, end, dur: whole } = AIR_RAIN,
          every = (end - first) / n;
        const from = H.y, // above the floor: called in a jump
          skip = from > 0.01 ? AIR_RAIN.off / CLIP_FPS : 0;
        let loosed = 0;
        this.airCast = true;
        this.vy = 0;
        sfx.swing(true);
        fx.puff(H, 8, 1.5);
        fx.ring(H, 2, t);
        this.run(
          whole - 0.05 - skip,
          () => {
            const f = hero.currentAt * frames; // the clip's own frame, so height and pose never part
            H.y = airRainHeight(f, from);
            while (loosed < n && f >= first + loosed * every)
              this.rainArrow(loosed++, s.dmg);
          },
          () => {
            H.y = 0;
            this.vy = 0;
            this.airCast = false;
            fx.puff(H, 6, 1.2);
          },
        );
        break;
      }
      case "shower": {
        // Arrow Shower: planted, bent back, an arrow to the sky every few frames of the clip; a ring marks where they fall.
        const {
            frames,
            first,
            every,
            range,
            spread,
            dur: whole,
          } = ARROW_SHOWER,
          at = forward(this.yaw, range).add(H);
        let loosed = 0;
        this.showerId = this.castId;
        this.endured = 0;
        fx.ring(at, spread, t, 1.2);
        this.run(whole - 0.05, () => {
          const f = hero.currentAt * frames;
          while (loosed < n && f >= first + loosed * every) {
            if (loosed % 20 === 0) fx.ring(at, spread, t, 1.2);
            this.showerArrow(loosed++, s.dmg);
          }
        });
        break;
      }
      case "drill": {
        this.whirlDash(s, t);
        break;
      }
      case "dive": {
        this.eagleDive(s, t);
        break;
      }
      case "soar": {
        this.risingSpin(s, t);
        break;
      }
      case "ward": {
        // Ward: the same torch raise as Beacon; a shield sign lights over his head and the next n hits that land on him
        // are parried for no damage, until they are used up or dur seconds pass.
        const tip = new THREE.Vector3(),
          top = (hero.weaponTip(tip) ?? this.chest().setY(H.y + 2.6)).clone();
        fx.flash(top, t, 0.7);
        fx.light(top, t[1], 10, 0.8);
        fx.ring(H, 2.2, t, 0.6);
        fx.motes(H, t, 14, 1.4, 2.5);
        sfx.boom(0.4);
        this.shake(0.08);
        this.run(0.65, () => fx.torch(hero.weaponTip(tip) ?? top, t, 0.22));
        this.raiseWard(n, s.dur ?? 30);
        break;
      }
      case "beacon": {
        // Beacon: the mace is raised overhead like a torch; it catches fire with holy light, heals him and bursts out,
        // burning every foe around him, while the flame burns on at the head until he lowers it.
        const tip = new THREE.Vector3(),
          at = () => hero.weaponTip(tip) ?? this.chest().setY(H.y + 2.6),
          top = at().clone();
        const heal = Math.min(this.maxHp - this.hp, s.heal ?? 0);
        if (heal > 0) {
          this.hp += heal;
          this.pops.push({
            p: this.chest().setY(H.y + 2.2),
            t: 0,
            text: `+${Math.round(heal)}`,
            crit: false,
            hostile: false,
            dx: 0,
          });
        }
        // soft light only: a small glow at the head, a faint ring, motes, and red crosses floating over his head
        fx.flash(top, t, 0.7);
        fx.light(top, t[1], 10, 0.8);
        fx.ring(H, r, t, 0.7);
        fx.motes(H, t, 18, r * 0.7, 2.5);
        fx.redCrosses(() => this.chest().setY(H.y + 2.05), 7, 1.2);
        sfx.boom(0.4);
        this.shake(0.08);
        this.run(0.65, () => fx.torch(at(), t, 0.26));
        break;
      }
      case "channel": {
        // Bolt Drive: he raised the mace out ahead during the lead-in (clip 0-7 of 27); now a great electric beam pours
        // from its head down the line for as long as the key is held (min to dur s), then he lowers it (clip 19-27).
        const clipA = 7 / 27,
          clipB = 19 / 27,
          key = this.holdKey,
          len = s.len ?? 20,
          tip = new THREE.Vector3();
        const at = () => {
          const p =
            hero.weaponTip(tip) ?? this.chest().add(forward(this.yaw, 0.9));
          return { p: p.clone(), yaw: this.yaw };
        };
        const end = fx.beam(at, r, len, t, dur + 0.2);
        this.onInterrupt.push(() => {
          over = true;
          end();
        });
        hero.scrub(clipA);
        sfx.beam(dur);
        fx.flash(at().p, t, 1);
        let lit = 0,
          held = 0,
          over = false;
        const go = this.go;
        if (go)
          go.each = (o) => {
            this.shake(0.05);
            if (Math.random() < 0.35) fx.bolt(o.pos.clone(), 4, t, 0.4);
          };
        const finish = () => {
          if (over) return;
          over = true;
          if (go) go.over = true;
          end();
          const from = clipB;
          let u = 0;
          this.run(
            CHANNEL_END,
            (_k, dt) => {
              u += dt / CHANNEL_END;
              hero.scrub(from + (1 - from) * Math.min(1, u));
            },
            () => {
              hero.scrub(1);
              this.castId = 0;
              this.rooted = false;
              this.busy = 0;
              this.attackLock = 0;
            },
          );
        };
        this.run(
          dur,
          (_k, dt) => {
            if (over) return;
            held += dt;
            if (
              !this.heroAlive ||
              (held > (key ? (s.min ?? 0.4) : CHANNEL_HOLD) &&
                !this.keys.has(key))
            ) {
              finish();
              return;
            }
            hero.scrub(
              clipA + (clipB - clipA) * (0.5 - 0.5 * Math.cos(held * 5)),
            ); // the mace thrusts in and out a little
            const was = this.yaw;
            this.takeAim();
            this.yaw = dampAngle(was, this.yaw, 6, dt);
            this.anchor = this.yaw;
            const a = at(),
              f = forward(this.yaw);
            this.shake(0.025);
            if ((lit -= dt) <= 0) {
              lit = 0.3;
              fx.light(a.p, t[1], 6, 0.45);
            } // the light lasts only while he holds fx.flash(a.p, t, 0.45 + Math.random() * 0.2);
            if (Math.random() < dt * 14) {
              const d = rand(1, len * 0.8);
              fx.sparks(
                a.p.clone().add(f.clone().multiplyScalar(d)),
                t,
                3,
                5,
                0.6,
              );
            }
          },
          finish,
        );
        break;
      }
      case "beam": {
        let g = 0;
        hero.play("channel", dur + 0.1, false);
        sfx.beam(dur);
        const at = () => ({
          p: this.chest().add(forward(this.yaw, 0.9)),
          yaw: this.yaw,
        });
        fx.beam(at, r, s.len ?? 24, t, dur);
        fx.light(H, t[1], 14, dur);
        this.run(dur, (k, dt) => {
          const was = this.yaw;
          this.takeAim();
          this.yaw = dampAngle(was, this.yaw, 8, dt);
          this.anchor = this.yaw;
          fx.flash(at().p, t, 1.5);
          g += dt;
          this.shake(0.02);
          if (g < 0.1) return;
          g = 0;
          const from = at().p,
            ray = this.shown(
              beam(
                from,
                from.clone().addScaledVector(forward(this.yaw), s.len ?? 24),
                r + 0.3,
              ),
              0.12,
            );
          let any = false;
          for (const o of this.foes) {
            if (o.alive && this.reaches(ray, o)) {
              this.strikeFoe(o, s.dmg, H, k > 0.85 ? 8 : 1.5, 2.5, t);
              any = true;
            }
          }
          if (any) {
            sfx.hit();
            this.shake(0.06);
          }
        });
        break;
      }
      case "meteor": {
        hero.play("raise", 0.75);
        const c = this.spot(16),
          kind = s.missile ?? "rock",
          spread = 2 + n * 0.32;
        fx.decal("rune", c, spread + 1.2, t[1], 1.6, 1.2);
        for (let i = 0; i < n; i++)
          this.after(0.18 + i * (0.9 / n), () => {
            const a = i * 2.4 + rand(0.5),
              d = i ? spread * Math.sqrt(i / n) : 0,
              p = new THREE.Vector3(
                c.x + Math.sin(a) * d,
                0,
                c.z + Math.cos(a) * d,
              ),
              slant = kind === "rock" ? 4 : 1.2,
              m = this.missile(
                kind,
                t,
                kind === "rock" ? r * 0.55 : kind === "arrow" ? 2.2 : 3,
              );
            const from = new THREE.Vector3(
              p.x - Math.sin(yaw) * slant,
              15,
              p.z - Math.cos(yaw) * slant,
            );
            this.shoot({
              mesh: m,
              pos: from,
              vel: p
                .clone()
                .sub(from)
                .multiplyScalar(1 / 0.36),
              dmg: s.dmg,
              tint: t,
              burst: r,
              launch,
              life: 2,
              spin: kind === "rock" ? 8 : 0,
              floor: true,
              trail: 2,
            });
          });
        break;
      }
      case "nova":
        hero.play("burst", 0.5);
        fx.gather(this.chest(), t, 26, 3);
        this.after(s.lag ?? 0.14, () => {
          fx.dome(this.chest(), r, t, 0.55);
          fx.boom(H, r * 0.45, t);
          fx.spikes(H, r, 18, t);
          fx.spikes(H, r * 0.6, 10, t);
          fx.decal("rune", H, r, t[1], 1.4, 0.9);
          sfx.boom(1);
          this.focusOn(this.chest());
          this.post.kick(0.2, 0.1, t[1]);
          this.area(H, r, s.dmg, { launch, push: 6, tint: t, heavy: true });
        });
        break;
      case "sanctum": {
        // Aegis Brace: the hand meets the ground. The holy circle that opens there is its hit's floor area (MADE_HITS).
        const p = this.landing!.clone();
        if (this.go)
          this.go.each = (o) => fx.rise(o.pos.clone().setY(0), t, 1.6, 0.05, 9);
        fx.puff(p, 10, 1.4);
        fx.motes(p, t, 30, r, 3);
        sfx.boom(0.8);
        this.shake(0.35);
        this.post.kick(0.15, 0.1, t[1]);
        this.focusOn(this.chest());
        break;
      }
      case "cross": {
        // Saint Cross: a great cross drops out of the sky onto the aimed spot all at once and the impact does the damage.
        const p = this.landing!.clone();
        fx.cross(p, yaw, t);
        this.after(0.08, () => {
          // the ground bursts: slabs of rock thrown up round the blade, a white flash, blue-violet sparks off the gems
          const arcane: Tint = [0xf6f0ff, 0x8f74ff, 0x3424a8],
            up = p.clone().setY(1.2);
          fx.boom(p, r * 0.55, t);
          fx.decal("crack", p, r, t[1], 2.4);
          fx.spikes(p, r * 0.8, 12, t, true);
          fx.debris(p, 22, 13);
          fx.debris(p, 8, 7);
          fx.puff(p, 16, 2.4);
          fx.flash(up, [0xffffff, 0xfff6e0, t[1]], r * 0.9);
          fx.burst(up, r * 0.7, arcane, 0.35);
          fx.sparks(up, arcane, 26, 11, 0.9);
          fx.sparks(up, t, 18, 8, 1.2);
          fx.light(p, t[1], 80, 0.5);
          sfx.boom(1.4);
          this.shake(0.6);
          this.post.kick(0.22, 0.12, t[1]);
          this.focusOn(p.clone().setY(1));
        });
        break;
      }
      case "vortex": {
        hero.play("raise", 0.7);
        const c = this.spot(15),
          up = new THREE.Vector3(c.x, 1.7, c.z);
        let g = 0;
        fx.vortex(c, r * 0.72, t, dur + 0.15);
        sfx.beam(dur);
        this.run(
          dur,
          (_k, dt) => {
            fx.gather(up, t, 3, r * 0.8);
            g += dt;
            for (const f of this.foes) {
              const d = Math.hypot(f.pos.x - c.x, f.pos.z - c.z);
              if (d < r) f.drag(c, 9, dt, d < 2.8 ? 1.5 : 0);
            }
            if (g > 0.16) {
              g = 0;
              this.area(c, r * 0.55, s.dmg, { tint: t, push: 0 });
            }
          },
          () => {
            fx.boom(up, r * 0.6, t);
            fx.bolt(c, 10, t, 1.5);
            fx.bolt(c, 10, t, 1.5, 0.3);
            fx.pillar(c, 1.6, 12, t, 0.6);
            fx.decal("crack", c, r * 0.6, t[1], 2.4);
            fx.debris(c, 12, 11);
            sfx.boom(1.5);
            this.focusOn(up);
            this.post.kick(0.36, 0.2, t[0]);
            this.shake(0.6);
            this.area(c, r * 0.8, s.dmg * 6, {
              launch,
              push: 6,
              tint: t,
              heavy: true,
            });
          },
        );
        break;
      }
      case "volley":
        hero.play("channel", 0.25 + n * 0.035);
        for (let i = 0; i < n; i++)
          this.after(i * 0.035, () => {
            // Lobbed so they rain down round the aimed spot.
            const p = this.chest().add(forward(yaw + rand(-1.1, 1.1), 0.5)),
              a = rand(TAU),
              d = 2.6 * Math.sqrt(Math.random()),
              q = this.spot(17).add(
                new THREE.Vector3(Math.sin(a) * d, 0.1, Math.cos(a) * d),
              ),
              T = 0.5 + p.distanceTo(q) / 30 + rand(0.15),
              vel = q.sub(p).multiplyScalar(1 / T);
            vel.y += 7 * T;
            sfx.shot();
            this.shoot({
              mesh: this.missile(
                s.missile ?? "orb",
                t,
                s.missile === "arrow" ? 1.2 : 0.85,
              ),
              pos: p,
              vel,
              dmg: s.dmg,
              tint: t,
              burst: s.missile === "rocket" ? 2 : 1.2,
              launch: 4,
              life: 2.2,
              trail: s.missile === "rocket" ? 2 : 1,
              gravity: 14,
              floor: true,
            });
          });
        break;
      case "roller": {
        hero.play("raise", 0.5);
        const len = s.len ?? 20,
          f = forward(yaw),
          p = f.clone().multiplyScalar(1.5).add(H),
          m = this.missile(s.missile ?? "gear", t, r),
          hit = new Map<Foe, number>(),
          T = 1.5;
        let age = 0;
        m.rotation.y = yaw;
        fx.boom(p, 1.8, t);
        this.run(
          T,
          (k, dt) => {
            age += dt;
            p.addScaledVector(f, (len / T) * dt);
            const lim = Math.hypot(p.x, p.z);
            if (lim > ARENA_RADIUS) {
              p.multiplyScalar(ARENA_RADIUS / lim);
            }
            m.position.set(
              p.x,
              r *
                (s.missile === "duck"
                  ? 0.52 + Math.abs(Math.sin(age * 12)) * 0.16
                  : 0.55),
              p.z,
            );
            if (s.missile === "gear") {
              m.rotation.set(age * 11, yaw, 0, "YXZ");
            } else
              m.rotation.set(
                Math.sin(age * 12) * 0.12,
                yaw,
                Math.sin(age * 9) * 0.1,
                "YXZ",
              );
            m.scale.setScalar(r * smooth(0, 0.08, k));
            fx.dashDust(p, yaw, t);
            if (Math.random() < 0.5) fx.puff(p, 2, 1.8);
            const roll = this.shown(pillar(p, r * 0.75));
            for (const o of this.foes)
              if (
                o.alive &&
                this.reaches(roll, o) &&
                age - (hit.get(o) ?? -1) > 0.3
              ) {
                hit.set(o, age);
                this.strikeFoe(o, s.dmg, p, launch, 8, t);
                sfx.hit(true);
                this.shake(0.15);
                this.hitstop(0.025);
              }
          },
          () => {
            m.removeFromParent();
            fx.boom(p, r, t);
            fx.debris(p, 10, 9, 0x8a7a60);
            sfx.boom(1);
            this.shake(0.4);
            this.area(p, r * 1.5, s.dmg, {
              launch: 9,
              push: 5,
              tint: t,
              heavy: true,
            });
          },
        );
        break;
      }
      case "flurry": {
        const seen = new Set<Foe>(),
          start = H.clone(); // only foes in the aimed direction
        for (let i = 0; i < n; i++)
          this.after(i * 0.115, () => {
            fx.ghost(hero.root, t, 0.6);
            const near = this.foes.filter(
              (f) =>
                f.alive &&
                Math.hypot(f.pos.x - start.x, f.pos.z - start.z) < 15 &&
                Math.abs(
                  wrapAngle(
                    Math.atan2(f.pos.x - start.x, f.pos.z - start.z) - yaw,
                  ),
                ) < 0.8,
            );
            let pool = near.filter((f) => !seen.has(f));
            if (!pool.length) {
              seen.clear();
              pool = near;
            }
            const foe = pool[(Math.random() * pool.length) | 0],
              old = H.clone(),
              a = rand(TAU);
            if (foe) {
              seen.add(foe);
              H.set(
                foe.pos.x + Math.sin(a) * (foe.radius + 1),
                Math.max(0, foe.pos.y * 0.8),
                foe.pos.z + Math.cos(a) * (foe.radius + 1),
              );
              this.yaw = a + Math.PI;
            } else {
              H.add(forward(yaw + rand(-1.4, 1.4), 2.6));
              this.yaw = a;
            }
            this.inside(H);
            this.airCast = true;
            hero.play(i % 2 ? "swingB" : "swingA", 0.2);
            hero.root.rotation.y = this.yaw;
            const way = H.clone().sub(old);
            fx.trail(
              old.setY(0),
              Math.atan2(way.x, way.z),
              way.length(),
              1.1,
              t,
              0.45,
            );
            const c = foe ? foe.pos : H;
            for (let j = 0; j < 2; j++)
              fx.slash(c, rand(TAU), t, {
                r: rand(2.4, 3.6),
                tilt: rand(-1.5, 1.5),
                dur: 0.3,
                flip: j > 0,
              });
            sfx.swing();
            this.area(c.clone(), 2.2, s.dmg, { launch: 3.5, push: 1, tint: t });
            this.focusOn(this.chest());
            this.post.kick(0.09);
          });
        this.after(n * 0.115 + 0.05, () => {
          this.airCast = false;
          fx.ring(H, 3.4, t);
        });
        break;
      }
      case "pillars": {
        hero.play("over", 0.5);
        sfx.swing(true);
        const len = s.len ?? 14,
          from = H.clone();
        for (let i = 0; i < n; i++)
          this.after(0.2 + i * 0.07, () => {
            const p = this.inside(
              forward(yaw, 2 + (len * i) / n)
                .add(from)
                .setY(0),
            );
            fx.pillar(p, r * 0.5, 7 + i * 0.5, t, 0.6);
            fx.ring(p, r * 1.3, t, 0.4);
            fx.sparks(p.clone().setY(0.4), t, 12, 9, 1.4);
            fx.decal("crack", p, r * 0.8, t[1], 1.6);
            fx.puff(p, 4, 1.4);
            if (i % 3 === 0) fx.light(p, t[1], 22, 0.4);
            sfx.boom(0.4);
            this.area(p, r, s.dmg, { launch, push: 2, tint: t });
          });
        break;
      }
      case "tornado": {
        hero.play("spin", 0.45);
        sfx.swing(true);
        const f = forward(yaw),
          p = f.clone().multiplyScalar(2).add(H).setY(0),
          len = s.len ?? 12;
        let g = 0;
        fx.tornado(() => p, r, 7.5, t, dur + 0.3);
        sfx.beam(dur);
        this.run(
          dur,
          (_k, dt) => {
            p.addScaledVector(f, (len / dur) * dt);
            this.inside(p);
            g += dt;
            fx.puff(p, 1, 1.8, 0xc8b898, 5);
            fx.motes(p, t, 1, r, 6);
            for (const o of this.foes) {
              const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
              if (d < r * 2) o.drag(p, 8, dt, d < r * 1.1 ? 2.6 : 0);
            }
            if (g > 0.17) {
              g = 0;
              fx.slash(p, rand(TAU), t, {
                r: r * 1.2,
                whirl: true,
                tilt: rand(-0.3, 0.3),
                y: rand(0.4, 3),
                dur: 0.3,
              });
              this.area(p, r * 1.1, s.dmg, { tint: t, push: 0 });
            }
          },
          () => {
            fx.boom(p, r * 0.8, t);
            sfx.boom(0.8);
            this.area(p, r * 1.4, s.dmg * 2.5, {
              launch,
              push: 6,
              tint: t,
              heavy: true,
            });
          },
        );
        break;
      }
      case "finisher": {
        hero.play("raise", 1.1);
        const c = this.spot(16),
          kind = s.missile ?? "sword",
          big = kind === "rock" ? 7 : kind === "gear" ? 9 : 13,
          m = this.missile(kind, t, big),
          tip =
            kind === "rock"
              ? big * 0.3
              : kind === "gear"
                ? big * 0.5
                : big * 0.6;
        m.visible = false;
        let struck = false;
        fx.decal("rune", c, r, t[1], 2.2, 0.7);
        fx.decal("rune", c, r * 0.55, t[0], 2.2, -1.4);
        sfx.awaken();
        this.focusOn(c);
        this.shot = c;
        this.after(2.2, () => {
          this.shot = null;
        });
        this.run(
          2.1,
          (k, dt) => {
            const at = k * 2.1;
            if (at < 0.6) {
              fx.gather(new THREE.Vector3(c.x, 3, c.z), t, 4, 9);
              this.post.lines = 0.9;
              return;
            }
            m.visible = true;
            const q = Math.min(1, (at - 0.6) / 0.3);
            m.position.set(c.x, tip + (1 - q * q) * 42, c.z);
            if (kind === "rock" || kind === "gear") {
              if (!struck) m.rotation.x += dt * 6;
            } else m.rotation.x = Math.PI / 2;
            if (!struck)
              for (let i = 0; i < 4; i++)
                fx.glow.emit({
                  x: c.x + rand(-1, 1),
                  y: m.position.y + rand(5),
                  z: c.z + rand(-1, 1),
                  vy: 12,
                  life: 0.4,
                  size: 3,
                  sizeEnd: 0.5,
                  color: new THREE.Color(t[1]),
                  gain: 1.4,
                  alpha: 0.6,
                });
            if (q >= 1 && !struck) {
              struck = true;
              for (let i = 0; i < 4; i++)
                fx.bolt(c, 14, t, r * 0.5, rand(0.2, 0.4));
              fx.boom(c, r * 0.6, t);
              fx.boom(c, r * 0.3, t);
              fx.dome(c, r, t, 0.8);
              fx.pillar(c, 3.6, 26, t, 1.2);
              fx.decal("crack", c, r * 1.05, t[1], 4);
              fx.spikes(c, r * 0.85, 26, t, true);
              fx.debris(c, 30, 16);
              fx.ring(c, r * 1.9, t, 1);
              sfx.boom(2.4);
              this.focusOn(new THREE.Vector3(c.x, 1.5, c.z));
              this.post.kick(0.6, 0.85, t[0]);
              this.trauma = 1;
              this.area(c, r, s.dmg, {
                launch: 14,
                push: 8,
                tint: t,
                heavy: true,
              });
              if (!this.ended) this.slowmo(0.55, 0.22);
              this.hitstop(0.12);
            }
            if (at > 1.7)
              m.scale.setScalar(big * (1 - smooth(1.7, 2.08, at)) + 0.001);
          },
          () => m.removeFromParent(),
        );
        break;
      }
    }
  }

  // ---- frame ---------------------------------------------------------------

  private readonly frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000;
    this.last = now;
    this.tune(raw);
    this.tick(Math.min(0.05, raw));
  };

  /** Drops or raises resolution to hold a steady frame rate. */
  private tune(raw: number) {
    if (document.hidden || raw > 0.5) return;
    if (raw > 1 / 42) {
      this.slowFrames++;
      this.fastFrames = 0;
    } else {
      this.fastFrames++;
      this.slowFrames = Math.max(0, this.slowFrames - 1);
    }
    const top = Math.min(window.devicePixelRatio, 1.75);
    if (this.slowFrames > 50 && this.dpr > 0.65) {
      this.dpr = Math.max(0.65, this.dpr - 0.2);
      this.slowFrames = 0;
      this.resize();
    } else if (this.fastFrames > 900 && this.dpr < top) {
      this.dpr = Math.min(top, this.dpr + 0.15);
      this.fastFrames = 0;
      this.resize();
    }
  }

  /** Advances and draws one frame. Public so tests can drive it directly. */
  tick(real: number) {
    const s = hud.get();
    this.debugTools.frame();
    this.renderer.toneMappingExposure = EXPOSURE * this.debugTools.brightness;
    if (
      s.phase === "select" ||
      s.phase === "splash" ||
      !this.world ||
      !this.hero
    ) {
      this.stage.update(real, this.w / this.h);
      this.post.setScene(this.stage.scene, this.stage.camera);
      this.overlay.clearRect(0, 0, this.w, this.h);
      this.center.set(0.5, 0.45);
      this.post.render(real, this.center);
      return;
    }
    if (!s.paused) {
      let k = 1;
      if (this.stop > 0) {
        this.stop -= real;
        k = 0.06;
      } else if (this.slowT > 0) {
        this.slowT -= real;
        k = this.slow;
      }
      if (this.practice) k *= this.pace;
      if (s.phase === "play") {
        if (!this.frozen && !this.debugTools.waiting()) this.simulate(real * k);
      } else {
        this.fx.update(real * 0.6);
        this.hero.update(real, 0, 0);
        for (const f of this.foes) f.rig.update(real, 0, f.pos.y);
        this.camYaw += real * 0.12;
      }
      this.dim = damp(this.dim, this.dimT > 0 ? 1 : 0, 6, real);
      this.world.setDim(this.dim);
      this.world.update(
        this.frozen ? 0 : real * Math.max(k, 0.2),
        this.heroPos,
        this.camera.position,
      );
      this.moveCamera(real);
      if (this.orbiting) this.orbitCamera(real);
    }
    this.post.setScene(this.world.scene, this.camera);
    this.post.render(s.paused || this.frozen ? 0 : real, this.center);
    this.drawOverlay(s.paused || this.frozen ? 0 : real);
    this.hudT -= real;
    if (this.hudT <= 0) {
      this.hudT = 0.08;
      this.pushHud();
    }
  }

  private simulate(dt: number) {
    const H = this.heroPos,
      hero = this.hero!;
    this.time += this.ended ? 0 : dt;
    this.clocks = this.clocks.filter((c) => c.advance(dt));
    const move = this.move?.passed(dt) ?? dt, // the time of the move under way
      began = this.move;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      t.t -= t.clock?.passed(dt) ?? dt;
      if (t.t <= 1e-6) {
        this.timers.splice(i, 1);
        this.as(t, t.fn);
      }
    }
    for (const t of [...this.tasks]) {
      if (!this.tasks.includes(t)) continue;
      const left = t.dur - t.t,
        step = t.clock?.passed(dt) ?? dt,
        d = Math.min(step, left);
      t.t += step;
      this.as(t, () => t.fn(Math.min(1, t.t / t.dur), d));
      if (t.t >= t.dur) {
        const i = this.tasks.indexOf(t);
        if (i >= 0) this.tasks.splice(i, 1);
        if (t.end) this.as(t, t.end);
      }
    }
    this.busy -= move;
    if (this.busy <= 0) this.swingId = 0;
    this.safe -= move;
    this.parryCd -= dt;
    if (this.parries && !this.debugTools.lab && (this.wardT -= dt) <= 0)
      this.endWard();
    if (this.guardT > 0) {
      this.guardT -= dt;
      if (this.guardT <= 0) this.endGuard();
    }
    this.chainT -= move;
    this.dodgeCd -= dt;
    this.attackLock -= move;
    this.cut -= dt;
    this.dimT = Math.max(0, this.dimT - dt);
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    for (let i = 0; i < this.cds.length; i++)
      this.cds[i] = Math.max(0, this.cds[i] - dt);
    if (this.heroAlive)
      this.hp = Math.min(this.maxHp, this.hp + dt * HP_REGEN * this.hpMul);
    if (this.practice || this.debugMode) {
      this.cds.fill(0);
      this.hp = this.maxHp;
      if (this.cut <= 0 && !this.rooted) this.gauge = 100;
    } // try anything, again and again
    if (!this.quiet) this.debugTools.step(dt);

    if (this.ended) this.endSniper();
    this.stepBow(dt);
    this.stepDodged(dt);
    this.stepSnipe(dt);
    this.stepLeap(dt);
    if (
      (this.mouse || this.keys.has("KeyJ") || this.queued) &&
      !this.sniper && // her Sniper Stand draws and looses by itself (stepSniperShot)
      this.busy <= 0 && // as attackNow asks, or the click would be spent on nothing
      !this.shooting
    ) {
      this.queued = false;
      this.attack();
    }
    // Walking, the hero faces the view and steps from there. Standing, the view may swing to the limit before the hero turns with it.
    const held =
      this.busy <= 0 &&
      this.heroAlive &&
      !this.rooted &&
      !this.sniper &&
      !this.ended
        ? this.held()
        : null;
    // Weapon away: the first move of the fight (a swing, a shot, a skill, a dodge, a jump, the guard, a hit) has it back in hand.
    if (
      this.sheathed &&
      (this.guardT > 0 ||
        !!this.bow ||
        (hero.playing &&
          !(hero.playing === "skill" && hero.clipName === "IdleSheathe")))
    )
      this.sheathed = hero.sheathed = false;
    let speed = 0;
    if (held !== null) {
      this.followView();
      this.strayed = true;
      const z = Math.cos(held);
      speed =
        this.guardT > 0
          ? GUARD_PACE
          : this.bow
            ? BOW.walk
            : this.sheathed
              ? PACE.ahead // he turns and runs the way he goes
              : lerp(PACE.side, z > 0 ? PACE.ahead : PACE.back, Math.abs(z));
      this.yaw = dampAngle(this.yaw, this.camYaw, 16, dt);
      H.add(forward(this.yaw + held, speed * dt));
    } else if (this.sniper)
      this.yaw = dampAngle(this.yaw, this.camYaw, 16, dt); // she turns on the spot with the view
    else if (!this.rooted) {
      const d = wrapAngle(this.camYaw - this.yaw);
      if (Math.abs(d) > LOOK.side)
        this.yaw = this.camYaw - Math.sign(d) * LOOK.side;
    }
    if (!this.rooted) this.anchor = this.yaw;
    H.addScaledVector(this.knock, dt);
    this.knock.multiplyScalar(Math.exp(-7 * dt));
    if (!this.airCast) {
      const air = this.rise?.passed(dt) ?? dt;
      this.vy -= 24 * air;
      H.y += this.vy * air;
      if (H.y <= 0) {
        if (this.vy < -7) this.fx.puff(H, 3, 0.8);
        H.y = 0;
        this.vy = 0;
      }
    }
    this.inside(H);
    if (this.heroAlive) this.carried.move(dt, H, this.yaw);
    else this.carried.release();

    // Keep the close-up clear: shove the crowd back and hide whoever is still in the lens.
    for (const f of this.foes) {
      const dx = f.pos.x - H.x,
        dz = f.pos.z - H.z,
        d = Math.hypot(dx, dz) || 1,
        near = this.cut > 0 && d < 5.5 + f.radius;
      if (near) {
        f.pos.x += (dx / d) * 9 * dt;
        f.pos.z += (dz / d) * 9 * dt;
      }
      f.rig.root.visible = !near;
    }
    const foeDt = this.cut > 0 ? dt * 0.06 : dt;
    if (!this.quiet) for (const f of this.foes) f.update(foeDt, this);
    this.collide();
    this.foes = this.foes.filter((f) => {
      if (f.gone) {
        f.rig.root.removeFromParent();
        f.rig.dispose();
      }
      return !f.gone;
    });
    this.moveShots(dt, move);
    this.fx.update(move);
    this.debugTools.xray.age(move);

    const was = hero.root.rotation.y,
      now = dampAngle(was, this.yaw, 24, dt);
    hero.root.position.copy(H);
    hero.root.rotation.y = now;
    const casting = this.rooted ? 1 : 0;
    hero.glow.uRim.value
      .set(this.def.tint[1])
      .multiplyScalar(0.28 + casting * 1.5);
    const steps = {
      x: Math.sin(held ?? 0),
      z: Math.cos(held ?? 0),
      turn: wrapAngle(now - was) / Math.max(dt, 1e-4),
      look: clamp(wrapAngle(this.camYaw - now), -LOOK.side, LOOK.side),
    };
    hero.arms = this.armsAt();
    this.stepSniperLook(dt);
    // a move begun in this step starts with its clock, on the next
    hero.update(dt, speed, H.y, steps, this.move === began ? dt : 0);
    this.followHits();
    this.landHits();
    if (speed && Math.random() < dt * 7)
      this.fx.puff(H, 1, 0.5, 0xc8b898, 0.8, 0.3);

    if (
      !this.practice &&
      !this.debugMode && // debug mode: monsters only when dropped from the panel
      !this.ended &&
      this.wave < WAVES.length - 1 &&
      !this.timers.length &&
      !this.waiting &&
      !this.foes.some((f) => f.alive)
    ) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.nextWave();
    }
  }

  /** move: the time of the hero's move under way, which his own shots keep to. */
  private moveShots(real: number, move: number) {
    const aim = new THREE.Vector3();
    this.shots = this.shots.filter((s) => {
      const dt = s.hostile ? real : move;
      s.life -= dt;
      if (s.gravity) s.vel.y -= s.gravity * dt;
      s.pos.addScaledVector(s.vel, dt);
      if (s.level !== undefined && s.vel.y < 0 && s.pos.y <= s.level) {
        s.pos.y = s.level;
        s.vel.y = 0;
      }
      s.mesh.position.copy(s.pos);
      if (s.spin) {
        s.mesh.rotation.x += s.spin * dt;
        s.mesh.rotation.z += s.spin * 0.6 * dt;
      } else s.mesh.lookAt(aim.copy(s.pos).add(s.vel));
      for (let i = 0; i < (s.trail ?? 0); i++) {
        const back = (dt * i) / s.trail!; // spread over the stretch just flown, so a fast one leaves no gaps
        this.fx.glow.emit({
          x: s.pos.x - s.vel.x * back + rand(-0.1, 0.1),
          y: s.pos.y - s.vel.y * back + rand(-0.1, 0.1),
          z: s.pos.z - s.vel.z * back + rand(-0.1, 0.1),
          life: 0.3,
          size: s.trail! > 1 ? 0.8 : 0.4,
          sizeEnd: 0.05,
          color: new THREE.Color(s.tint[1]),
          gain: 1.3,
          alpha: 0.7,
        });
      }
      let end = s.life <= 0 || (s.pos.y < 0.1 && (s.floor || s.vel.y < 0));
      if (!end && s.hostile)
        end = this.reachesHero(ball(s.pos, SHOT_RADIUS.foe));
      else if (s.pierce) this.pierceFoes(s, s.pierce, dt);
      else if (!end && !s.lob && s.vel.y > -20) {
        const shot = ball(s.pos, SHOT_RADIUS.hero);
        end = this.foes.some((f) => f.alive && this.reaches(shot, f));
      }
      if (!end) return true;
      s.mesh.removeFromParent();
      const p = s.pos.clone().setY(Math.max(0, s.pos.y)),
        r = s.burst ?? 1;
      if (r > 1.6) {
        this.fx.boom(p, r * 0.6, s.tint);
        if (p.y < 0.5) this.fx.decal("crack", p, r * 0.9, s.tint[1], 1.6);
        sfx.boom(r * 0.25);
        this.shake(0.12);
      } else this.fx.flash(p, s.tint, 1.2);
      if (s.hostile) {
        if (this.foeBlow(ball(p, r))) this.hurtHero(s.dmg, p, 7, !!s.stops);
      } else if (!s.pierce)
        this.area(p, r, s.dmg, {
          launch: s.launch,
          push: 3,
          tint: s.tint,
          throw: s.throw,
          power: s.power,
        });
      return false;
    });
  }

  /** Strikes every foe on the stretch the arrow flew in this step, each once, and leaves the arrow flying. */
  private pierceFoes(s: Shot, struck: Set<Foe>, dt: number) {
    const back = s.vel.clone().multiplyScalar(-dt),
      n = Math.max(1, Math.ceil(back.length() / SHOT_RADIUS.hero)),
      from = s.pos.clone().add(back);
    for (let i = 0; i < n; i++) {
      const at = ball(
        s.pos.clone().addScaledVector(back, i / n),
        SHOT_RADIUS.hero,
      );
      for (const f of this.foes)
        if (f.alive && !struck.has(f) && this.reaches(at, f)) {
          struck.add(f);
          this.strikeFoe(f, s.dmg, from, s.launch, 3, s.tint, s.power, s.throw);
          sfx.hit();
        }
    }
  }

  private moveCamera(dt: number) {
    if (this.keys.has("KeyQ")) this.turnView(dt * 2.2);
    if (this.keys.has("KeyE")) this.turnView(-dt * 2.2);
    this.camPitch += clamp(
      this.tilt - this.camPitch,
      -TILT.max * dt,
      TILT.max * dt,
    );
    const H = this.heroPos,
      big = this.dimT > 0 && this.cut <= 0;
    this.camDist = damp(
      this.camDist,
      (big ? 7.5 : this.foes.some((f) => f.kind === "boss") ? 6.2 : 4.8) *
        this.zoom,
      3,
      dt,
    );
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    if (this.cut > 0) {
      // close-up that swings round the caster
      const k = 1 - this.cut / CUT_IN,
        a = this.yaw + 0.75 - k * 0.6,
        d = 2.5 + k * 0.8;
      this.camPos.set(
        H.x + Math.sin(a) * d,
        H.y + 0.5 + k * 0.25,
        H.z + Math.cos(a) * d,
      );
      this.look.copy(this.camAt.set(H.x, H.y + 1.05, H.z));
    } else {
      const c0 = this.shot,
        gap = c0 ? Math.hypot(c0.x - H.x, c0.z - H.z) : 0,
        m = c0 ? 0.55 : 0;
      if (c0) this.camDist = damp(this.camDist, 11 + gap * 0.3, 5, dt);
      this.camAt.x = damp(
        this.camAt.x,
        c0 ? H.x + (c0.x - H.x) * m : H.x,
        10,
        dt,
      );
      this.camAt.z = damp(
        this.camAt.z,
        c0 ? H.z + (c0.z - H.z) * m : H.z,
        10,
        dt,
      );
      this.camAt.y = damp(
        this.camAt.y,
        H.y * 0.6 + (c0 ? 3.2 : big ? 1.75 : 1.45),
        8,
        dt,
      );
      this.wide = damp(this.wide, c0 ? 1 : 0, 6, dt);
      const { eye, dir } = this.view();
      this.camPos.lerp(eye, 1 - Math.exp(-(this.time < 1.2 ? 4 : 22) * dt));
      this.look.copy(this.camPos).addScaledVector(dir, 10); // look along the aim, so the crosshair never lies
    }
    const s = this.trauma * this.trauma * 0.42;
    this.camera.position
      .copy(this.camPos)
      .add(new THREE.Vector3(rand(-s, s), rand(-s, s), rand(-s, s)));
    this.camera.lookAt(this.look);
    this.camera.rotateZ(rand(-s, s) * 0.08);
    const fov = 58 + this.post.blur * 22;
    if (Math.abs(fov - this.camera.fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    if (this.post.blur < 0.03) this.center.set(0.5, 0.5);
  }

  private drawOverlay(dt: number) {
    const g = this.overlay,
      v = new THREE.Vector3();
    g.clearRect(0, 0, this.w, this.h);
    if (this.cut > 0 || hud.get().phase !== "play") return;
    const at = (p: THREE.Vector3) => {
      v.copy(p).project(this.camera);
      return v.z > 1
        ? null
        : ([(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h] as const);
    };
    for (const f of this.foes) {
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
    const head =
      this.sniper && at(this.heroPos.clone().setY(this.heroPos.y + 2));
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
    if (!this.shot && !this.ended && !this.orbiting) {
      // crosshair, red while it is on a foe
      const x = this.w / 2,
        y = this.h / 2,
        hot = !!this.aim().foe,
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
    this.pops = this.pops.filter((p) => {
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

  private pushHud() {
    const bosses = this.foes.filter((f) => f.kind === "boss" && f.alive);
    hud.set({
      ward: this.parries,
      arrows: this.sniper?.left ?? 0,
      hp: this.hp,
      maxHp: this.maxHp,
      gauge: this.gauge,
      cds: [...this.cds],
      combo: this.combo,
      bestCombo: this.best,
      kills: this.kills,
      damage: this.damage,
      time: this.time,
      foes: this.foes.filter((f) => f.alive).length,
      boss: bosses.length
        ? {
            name: ARENAS[hud.get().arena].boss,
            hp: bosses.reduce((n, f) => n + Math.max(0, f.hp), 0),
            max: bosses.reduce((n, f) => n + f.maxHp, 0),
          }
        : null,
    });
  }

  /** Skill preview camera: orbits the hero wherever the mouse drags it, and follows him (up into a leap, too). */
  private orbitCamera(dt: number) {
    const o = this.orb,
      H = this.heroPos;
    o.at.x = damp(o.at.x, H.x + o.pan.x, 8, dt);
    o.at.z = damp(o.at.z, H.z + o.pan.z, 8, dt);
    o.at.y = damp(o.at.y, H.y + 1 + o.pan.y, 6, dt);
    const c = Math.cos(o.pitch),
      d = o.dist * (this.dimT > 0 ? 1.35 : 1);
    this.camera.position.set(
      o.at.x + Math.sin(o.yaw) * c * d,
      o.at.y + Math.sin(o.pitch) * d,
      o.at.z + Math.cos(o.yaw) * c * d,
    );
    this.camera.position.y = Math.max(
      this.camera.position.y,
      this.world!.height(this.camera.position.x, this.camera.position.z) + 0.15,
    );
    const s = this.trauma * this.trauma * 0.15;
    this.camera.position.add(
      new THREE.Vector3(rand(-s, s), rand(-s, s), rand(-s, s)),
    );
    this.camera.lookAt(o.at);
    this.center.set(0.5, 0.5);
  }
  /** Debug mode's windows open: the mouse is theirs, and the view starts from behind him. */
  private enterLab() {
    const o = this.orb;
    document.exitPointerLock?.();
    this.mouse = this.drag = false;
    o.at.copy(this.heroPos).setY(this.heroPos.y + 1);
    o.pan.set(0, 0, 0);
    o.yaw = this.camYaw + Math.PI;
    o.pitch = 0.22;
    o.dist = this.camDist;
    o.view = 2;
  }
  /** Debug mode's windows open: ahead is into the picture, however the view was turned. */
  private followView() {
    if (this.debugTools.lab) this.camYaw = wrapAngle(this.orb.yaw + Math.PI);
  }
  /** And he turns to it at once, even in a move. */
  private faceView() {
    this.followView();
    this.yaw = this.anchor = this.camYaw;
    this.debugTools.turned();
  }
  private orbitBy(dx: number, dy: number) {
    const o = this.orb;
    o.moved += Math.abs(dx) + Math.abs(dy);
    o.yaw -= dx * 0.008;
    o.pitch = clamp(o.pitch + dy * 0.006, -0.25, 1.45);
  }
  private panBy(dx: number, dy: number) {
    const o = this.orb,
      k = 0.0022 * o.dist;
    o.pan.x -= Math.cos(o.yaw) * dx * k;
    o.pan.z += Math.sin(o.yaw) * dx * k;
    o.pan.y = clamp(o.pan.y + dy * k, -2, 6);
  }
  /** V: front, his right, back, his left, measured from the way he faces. */
  private nextView() {
    const o = this.orb;
    o.view = (o.view + 1) % 4;
    o.yaw = this.yaw + [0.35, -Math.PI / 2, Math.PI, Math.PI / 2][o.view];
    o.pitch = 0.18;
    o.pan.set(0, 0, 0);
  }
  /** T: full speed, half, a quarter, stop. */
  private nextPace() {
    this.pace =
      this.pace === 1
        ? 0.5
        : this.pace === 0.5
          ? 0.25
          : this.pace === 0.25
            ? 0
            : 1;
    if (this.pace > 0) this.paceWas = this.pace;
    hud.set({ pace: this.pace });
  }
  /** F: hold the current pose, or resume the last speed. */
  private toggleFreeze() {
    if (this.pace === 0) this.pace = this.paceWas || 1;
    else {
      this.paceWas = this.pace;
      this.pace = 0;
    }
    hud.set({ pace: this.pace });
  }

  // ---- input ---------------------------------------------------------------

  /** Asks for raw mouse movement, so the system's pointer acceleration can't speed the view up. Not every browser has it. */
  private lockPointer() {
    const ask = (o?: object) => {
      try {
        return Promise.resolve(
          (this.canvas.requestPointerLock as (o?: object) => unknown).call(
            this.canvas,
            o,
          ),
        );
      } catch (e) {
        return Promise.reject(e);
      }
    };
    ask({ unadjustedMovement: true })
      .catch((e) => (e?.name === "NotSupportedError" ? ask() : undefined))
      .catch(() => {
        /* refused: right-drag and Q/E still turn the view */
      });
  }

  private resize = () => {
    this.w = this.canvas.clientWidth || window.innerWidth;
    this.h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.post.setSize(this.w, this.h, this.dpr);
    const o = this.overlay.canvas,
      k = Math.min(2, window.devicePixelRatio);
    o.width = this.w * k;
    o.height = this.h * k;
    this.overlay.setTransform(k, 0, 0, k, 0, 0);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  };

  private listen() {
    const on = <K extends keyof WindowEventMap>(
      t: EventTarget,
      e: K,
      f: (ev: WindowEventMap[K]) => void,
    ) => {
      t.addEventListener(e, f as EventListener);
      this.off.push(() => t.removeEventListener(e, f as EventListener));
    };
    const playing = () => hud.get().phase === "play" && !hud.get().paused;
    on(window, "resize", this.resize);
    on(window, "keydown", (e) => {
      if (hud.get().phase !== "play") return;
      if (e.code === "Escape" || e.code === "KeyP") {
        if (!e.repeat) this.setPaused(!hud.get().paused);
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
      if (e.ctrlKey || e.metaKey || e.altKey || !playing()) return;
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
      this.keys.add(e.code);
      if (e.repeat) return;
      if (this.held() !== null) this.debugTools.resume();
      if (WALK_KEYS.includes(e.code)) this.tapWalk(e.code, e.timeStamp);
      if (e.code === "KeyJ") this.debugTools.stop();
      const slot = BAR_KEYS.indexOf(e.code);
      const skill = barRows(this.def, BAR)[hud.get().page]?.[slot];
      if (skill !== undefined) this.cast(skill);
      if (e.code === "KeyR") this.cast("ult");
      if (e.code === "KeyZ" && !e.repeat) this.flipPage();
      if (
        (e.code === "ShiftLeft" || e.code === "ShiftRight") &&
        this.may("Dodge")
      )
        this.dodge();
      if (this.orbiting && e.code === "KeyV") this.nextView();
      if (this.practice && e.code === "KeyT") this.nextPace();
      if (this.practice && e.code === "KeyF") this.toggleFreeze();
      if (e.code === "Space" && this.may("Jump")) this.jump();
      if (
        e.code === "Tab" &&
        this.may(this.sheathed ? "IdleDraw" : "IdleSheathe")
      )
        this.toggleSheathe();
      if (e.code === "Backquote") this.debugTools.togglePanel();
    });
    on(window, "keyup", (e) => {
      this.keys.delete(e.code);
    });
    on(window, "blur", () => {
      this.keys.clear();
      this.mouse = this.drag = false;
      this.stick = null;
    });
    on(this.canvas, "mousedown", (e) => {
      if (!playing()) return;
      if (e.button === 2 && (this.askSpin() || this.askSnipe())) return;
      if (this.orbiting) {
        this.drag = true;
        const right = e.button === 2;
        this.orb.drag =
          e.shiftKey || (right && this.practice)
            ? "pan"
            : right || this.practice
              ? "look"
              : "turn";
        this.orb.moved = 0;
        return;
      } // attacks on release, if it wasn't a drag
      const locked = document.pointerLockElement === this.canvas;
      if (!locked) this.lockPointer();
      if (e.button === 0) {
        this.debugTools.stop();
        this.mouse = true;
        this.press();
      }
      if (e.button === 2) this.drag = true;
    });
    on(window, "mouseup", (e) => {
      if (this.orbiting) {
        if (
          this.drag &&
          e.button === 0 &&
          this.orb.drag !== "pan" &&
          this.orb.moved < 5 &&
          playing() &&
          !this.frozen
        ) {
          this.debugTools.stop();
          this.press();
        }
        this.drag = false;
        return;
      }
      if (e.button === 0) this.mouse = false;
      if (e.button === 2) this.drag = false;
    });
    on(this.canvas, "contextmenu", (e) => e.preventDefault());
    on(window, "mousemove", (e) => {
      if (
        !playing() ||
        (document.pointerLockElement !== this.canvas && !this.drag)
      )
        return;
      const dx = clamp(e.movementX, -160, 160),
        dy = clamp(e.movementY, -160, 160);
      if (this.orbiting) {
        if (this.orb.drag === "pan") this.panBy(dx, dy);
        else this.orbitBy(dx, dy);
        if (this.orb.drag === "turn" && dx) this.faceView();
        return;
      }
      this.turnView(-dx * hud.get().mouse * MOUSE_STEP);
      this.tiltView(dx, dy, e.timeStamp);
    });
    on(this.canvas, "wheel", (e) => {
      if (playing() && this.orbiting) {
        this.orb.dist = clamp(
          this.orb.dist * Math.exp(e.deltaY * 0.0012),
          1.6,
          18,
        );
        return;
      }
      if (playing())
        this.zoom = clamp(this.zoom + e.deltaY * 0.0006, 0.65, 1.6);
    });
    const lock = () => {
      const locked = document.pointerLockElement === this.canvas,
        was = hud.get().locked;
      hud.set({ locked });
      if (locked && this.debugTools.lab) document.exitPointerLock?.();
      if (!was || locked || !playing() || this.ended) return;
      if (this.debugMode) this.debugTools.showPanel();
      else this.setPaused(true);
    };
    document.addEventListener("pointerlockchange", lock);
    this.off.push(() =>
      document.removeEventListener("pointerlockchange", lock),
    );
  }
}
