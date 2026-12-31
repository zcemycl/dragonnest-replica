import * as THREE from "three";
import type { ClassDef } from "../types";
import type { Game } from "../game";
import { CLASSES } from "../classes";
import { type FoeKind, type RigSpec } from "../models";
import { Rig } from "../rig";
import { Foe } from "../foe";
import { Fx } from "../fx";
import { Post } from "../post";
import { Stage } from "../stage";
import { World } from "../world";
import { BOW } from "@/constants";
import type { Hit, Shape } from "@/types";
import { Carried } from "../carried";
import { GhostTrails } from "./core/ghosts";
import { DebugTools } from "../debug-tools";
import { MoveClock } from "../move-clock";
import { HERO_HP } from "./constants";
import type { Go, Origin, Pop, Shot, Task } from "./types";

export class GameHost {
  game!: Game;
  canvas!: HTMLCanvasElement;
  fx = new Fx();
  heroPos = new THREE.Vector3();
  renderer!: THREE.WebGLRenderer;
  post!: Post;
  stage = new Stage();
  camera = new THREE.PerspectiveCamera(58, 1.6, 0.1, 420);
  overlay!: CanvasRenderingContext2D;
  world?: World;
  hero?: Rig;
  def: ClassDef = CLASSES[0];
  foes: Foe[] = [];
  shots: Shot[] = [];
  tasks: Task[] = [];
  timers: ({ t: number; fn: () => void } & Origin)[] = [];
  pops: Pop[] = [];
  specs = new Map<FoeKind, RigSpec>();
  mats = new Map<string, THREE.Material>();
  w = 1;
  h = 1;
  dpr = 1;
  raf = 0;
  last = 0;
  slowFrames = 0;
  fastFrames = 0;
  hp = HERO_HP;
  vy = 0;
  yaw = 0;
  busy = 0;
  safe = 0;
  combo = 0;
  comboT = 0;
  chain = 0;
  chainT = 0;
  /** The right click's kicks: which is next, how long that holds, and a click waiting. */
  kickNext = 0;
  kickT = 0;
  kickAsk = 0;
  queued = false;
  cds: number[] = [];
  dodgeCd = 0;
  knock = new THREE.Vector3();
  attackLock = 0;
  rooted = false;
  airCast = false;
  soarId = 0;
  /** The handspring's own, a soaring that the right click can cut too. */
  springId = 0;
  holdKey = "";
  parries = 0;
  wardT = 0;
  parryCd = 0;
  guardT = 0;
  sheathed = false;
  hitsTaken: number[] = [];
  castId = 0;
  /** The Aerial Step's latest tread. */
  stepId = 0;
  /** How high its last tread was; while she is up from it she does not move along the ground. */
  stepTop = 0;
  swingId = 0;
  bow: {
    t: number;
    loosed: boolean;
    hold: number;
    since: number;
  } | null = null;
  click = { at: 0, pace: BOW.pace as number };
  leap: {
    way: number;
    run: Task;
    left: number;
    next: number | null;
  } | null = null;
  snipe: {
    left: number;
    asked: boolean;
    way: number;
    spring?: boolean; // Space: a handspring when she is down
  } | null = null;
  /** The latest air move (Air Rain, Air Snipe, Whirl Dash, Eagle Dive, Flip Kick): others can cut it while she is up. */
  airId = 0;
  /** The latest Air Snipe: it does not follow itself. */
  snipeId = 0;
  snipeAim: { foe: Foe | null; fire: boolean } | null = null;
  dodged: {
    to: THREE.Vector3;
    run?: Task;
    left: number;
    shot: boolean;
  } | null = null;
  sniper: { left: number } | null = null;
  showerId = 0;
  endured = 0;
  airClick = 0;
  onInterrupt: (() => void)[] = [];
  carried = new Carried();
  ghosts = new GhostTrails();
  wardSign: ReturnType<Fx["shieldSign"]> | null = null;
  wave = -1;
  waveDelay = 0;
  power = 1;
  time = 0;
  kills = 0;
  damage = 0;
  best = 0;
  ended = false;
  stop = 0;
  slow = 1;
  slowT = 0;
  trauma = 0;
  ids = 0;
  clocks: MoveClock[] = [];
  move: MoveClock | null = null;
  rise: MoveClock | null = null;
  due: { hit: Hit; go: Go; seen: Set<Foe>; at?: Shape }[] = [];
  go: Go | null = null;
  landing: THREE.Vector3 | null = null;
  falls = new Map<Hit, THREE.Vector3>();
  home = new THREE.Vector3();
  strayed = true;
  quiet = false;
  runId = 0;
  waiting = 0;
  spawnRun = 0;
  hudT = 0;
  tilt = 0.1;
  swipe = { x: 0, y: 0, at: 0 };
  aimed = new THREE.Vector3();
  camYaw = Math.PI;
  camPitch = 0.1;
  anchor = 0;
  camDist = 6.4;
  zoom = 1;
  camAt = new THREE.Vector3();
  look = new THREE.Vector3();
  camPos = new THREE.Vector3();
  center = new THREE.Vector2(0.5, 0.5);
  keys = new Set<string>();
  mouse = false;
  drag = false;
  tap: { code: string; at: number } | null = null;
  stick: { x: number; z: number } | null = null;
  practice = false;
  /** Scene preview: walking the arena in first person. */
  scene = false;
  /** The X-ray view's eye: what it looks at, how that is panned off your character, and from where. */
  map = { x: 0, z: 0, panX: 0, panZ: 0, yaw: 0, pitch: 0.85, distance: 48 };
  /** Trees and large props as [x, z, radius], for the side map. */
  landmarks: [number, number, number][] = [];
  /** Puts back what the X-ray view changed. */
  unfade: (() => void)[] = [];
  /** X-ray view: removes what your character cannot see, and counts what is left. */
  cull: (() => void) | null = null;
  shown = { monsters: 0, scenery: 0, total: 0 };
  /** Scene preview: the frame rate over time, and what the last frame drew. */
  perf = {
    at: 0,
    frames: 0,
    time: 0,
    mode: "walk" as "on" | "off" | "walk",
    points: [] as { fps: number; mode: "on" | "off" | "walk" }[],
    calls: 0,
    triangles: 0,
  };
  orb = {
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
  pace = 1;
  paceWas = 1;
  off: (() => void)[] = [];
  owner = 0;
  clock: MoveClock | null = null;
  tip = new THREE.Vector3();
  popped = new WeakMap<Foe, { at: number; row: number }>();
  tagT = new WeakMap<Foe, number>();
  debugTools!: DebugTools;
  frame!: (now: number) => void;
  resize!: () => void;
}
