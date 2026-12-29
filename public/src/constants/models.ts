import { DEVICE } from "../utils/device"; // relative: vite.config reads this file

/** Public HTTPS origin for the Christmas vibe-test bucket. GLBs, WebPs, and audio stay there, not in git. */
export const CHRISTMAS_S3_ORIGIN =
  "https://leo-leung-dn-vibe-test-christmas.s3.eu-west-2.amazonaws.com";

export const CHRISTMAS_MODELS_PREFIX = "models/";

/** Hashed keys under the bucket `assets/` prefix (Vite build output). */
export const CHRISTMAS_VFX_FILES = {
  kit: "kit-CeSNRK_e.glb",
  blade: "blade-CT8LazBg.webp",
  crack: "crack-BOF7yqVv.webp",
  dust: "dust-Dvee1cnk.webp",
  energy: "energy-vINRpZTw.webp",
  explosion: "explosion-Jqi36XdZ.webp",
  rune: "rune-Tj_aVWlU.webp",
  sprites: "sprites-CVd627io.webp",
  warn: "warn-dZFM9l_X.webp",
} as const;

/** Raise it when a model changes, so browsers drop their old copy. */
const MODELS_VERSION = 44;

const LOCAL_MODELS_BASE = "/models/";
const LOCAL_ASSETS_BASE = "/s3-assets/";
const LOCAL_AUDIO_BASE = "/s3-audio/";

function isLocalHost() {
  return (
    typeof location !== "undefined" &&
    (location.hostname === "localhost" || location.hostname === "127.0.0.1")
  );
}

/** A phone gets the `-low` copy of a GLB (scripts/low_poly.py). */
function forDevice(file: string) {
  return DEVICE === "phone" ? file.replace(/\.glb$/, "-low.glb") : file;
}

/** The full model behind a phone's URL, to fall back on where no low copy is. */
export function fullUrl(url: string) {
  return url.replace(/-low\.glb(?=\?|$)/, ".glb");
}

/** Resolve a `models/*.glb` path to the Christmas bucket, or the local Vite proxy. */
export function modelUrl(path: string): string {
  const file = `${forDevice(path.replace(/^models\//, ""))}?v=${MODELS_VERSION}`;
  if (isLocalHost()) return `${LOCAL_MODELS_BASE}${file}`;
  return `${CHRISTMAS_S3_ORIGIN}/${CHRISTMAS_MODELS_PREFIX}${file}`;
}

/** Resolve a hashed `assets/` object to the Christmas bucket, or the local Vite proxy. */
export function christmasAssetUrl(name: string): string {
  const file = forDevice(name);
  if (isLocalHost()) return `${LOCAL_ASSETS_BASE}${file}`;
  return `${CHRISTMAS_S3_ORIGIN}/assets/${file}`;
}

/** Resolve an `audio/` object to the Christmas bucket, or the local Vite proxy. */
export function christmasAudioUrl(file: string): string {
  if (isLocalHost()) return `${LOCAL_AUDIO_BASE}${file}`;
  return `${CHRISTMAS_S3_ORIGIN}/audio/${file}`;
}
