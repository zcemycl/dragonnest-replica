import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CHRISTMAS_VFX_FILES, christmasAssetUrl, fullUrl } from "@/constants";
import type { Missile } from "./types";

const kitUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.kit);
const bladeUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.blade);
const crackUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.crack);
const dustUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.dust);
const energyUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.energy);
const explosionUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.explosion);
const runeUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.rune);
const spritesUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.sprites);
const warnUrl = christmasAssetUrl(CHRISTMAS_VFX_FILES.warn);

/**
 * The effects kit made in Blender (see art/vfx). Meshes carry two UV sets: `uv` follows the
 * motion, `uv1` holds a random/delay value and a layer number. Textures are masks, not colours,
 * so every class can tint the same file.
 */
const TEXTURES = {
  blade: bladeUrl,
  crack: crackUrl,
  dust: dustUrl,
  energy: energyUrl,
  explosion: explosionUrl,
  rune: runeUrl,
  sprites: spritesUrl,
  warn: warnUrl,
};
/** Every projectile mesh in the kit, of which the game throws the ones of type Missile. */
const MISSILES: readonly string[] = [
  "rock",
  "ice",
  "arrow",
  "sword",
  "orb",
  "rocket",
  "duck",
  "gear",
  "lance",
];
const TILING = new Set(["energy", "warn"]);

export type TexName = keyof typeof TEXTURES;
export type GeoName =
  | "slash"
  | "slash_heavy"
  | "whirl"
  | "shock"
  | "burst"
  | "muzzle"
  | "column"
  | "ribbons"
  | "dome"
  | "crater"
  | `bolt_${0 | 1 | 2}`
  | `crystal_${0 | 1 | 2}`
  | `rock_${0 | 1 | 2}`
  | `chunk_${0 | 1 | 2 | 3}`
  | Missile;

const tex = new Map<string, THREE.Texture>(),
  geo = new Map<string, THREE.BufferGeometry>();
const need = <T>(m: Map<string, T>, name: string): T => {
  const v = m.get(name);
  if (!v)
    throw new Error(`Effects kit has no "${name}". Re-run art/vfx/build.py.`);
  return v;
};
export const vfxTexture = (n: TexName) => need(tex, n);
export const vfxGeometry = (n: GeoName) => need(geo, n);

/** Projectiles and rocks use vertex colours; glowing parts go above 1 so the bloom picks them up. */
function paint(
  g: THREE.BufferGeometry,
  at: (i: number) => [number, number, number],
) {
  const n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(at(i), i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

/** These are drawn unlit in the skill's colour, so their glowing parts need far less of a push. */
const UNLIT = /^(arrow|orb)$/;
function projectile(root: THREE.Object3D) {
  const parts: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial,
      k = m.name.startsWith("g_") ? (UNLIT.test(root.name) ? 1.15 : 2.6) : 1,
      { r, g, b } = m.color,
      p = (o.geometry as THREE.BufferGeometry).clone();
    for (const n of Object.keys(p.attributes))
      if (n !== "position" && n !== "normal") p.deleteAttribute(n);
    parts.push(paint(p, () => [r * k, g * k, b * k]));
  });
  return mergeGeometries(parts)!;
}

let loading: Promise<void> | undefined;
export function loadVfx(files?: Map<string, ArrayBuffer>): Promise<void> {
  return (loading ??= load(files).catch((e) => {
    loading = undefined;
    throw e;
  }));
}

function parseGltf(data: ArrayBuffer) {
  return new Promise<Awaited<ReturnType<GLTFLoader["loadAsync"]>>>(
    (resolve, reject) => {
      new GLTFLoader().parse(data, "", resolve, reject);
    },
  );
}

async function textureFrom(data: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([data]));
  try {
    return await new THREE.TextureLoader().loadAsync(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function load(files?: Map<string, ArrayBuffer>) {
  const loader = new THREE.TextureLoader();
  const kitBuf = files?.get(kitUrl);
  const [kit] = await Promise.all([
    kitBuf
      ? parseGltf(kitBuf)
      : new GLTFLoader()
          .loadAsync(kitUrl)
          .catch(() => new GLTFLoader().loadAsync(fullUrl(kitUrl))),
    ...Object.entries(TEXTURES).map(async ([name, url]) => {
      const buf = files?.get(url);
      const t = buf ? await textureFrom(buf) : await loader.loadAsync(url);
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = 8;
      if (TILING.has(name)) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      tex.set(name, t);
    }),
  ]);
  for (const o of kit.scene.children) {
    if (MISSILES.includes(o.name)) {
      geo.set(o.name, projectile(o));
      continue;
    }
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry;
    // glTF counts V downwards. Layer numbers live there too, so put both sets back the way they were authored.
    for (const n of ["uv", "uv1"]) {
      const a = g.attributes[n];
      for (let i = 0; i < a.count; i++) a.setY(i, 1 - a.getY(i));
    }
    if (/^(rock|chunk)_/.test(o.name)) {
      const u = g.attributes.uv1;
      paint(g, (i) => {
        const s = u.getX(i);
        return [s, s, s];
      });
    } else if (o.name === "crater") {
      const u = g.attributes.uv1;
      paint(g, (i) => (u.getY(i) > 0.5 ? [1, 1, 1] : [0.42, 0.36, 0.33]));
    }
    geo.set(o.name, g);
  }
}
