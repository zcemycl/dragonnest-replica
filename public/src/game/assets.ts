import {
  CHRISTMAS_VFX_FILES,
  LOAD_FONTS,
  LOBBY_AUDIO_FILES,
  VILLAGE_PROPS,
  christmasAssetUrl,
  christmasAudioUrl,
  fullUrl,
  modelUrl,
  propFile,
} from "@/constants";
import { loadProps } from "./props";
import { CLASSES } from "./classes";
import { ARENAS } from "./arenas";
import { foeModels } from "./models";
import { loadSkin } from "./skin";
import type { ArenaDef } from "./types";
import { loadVfx } from "./vfx";

type Progress = (value: number) => void;

const listeners = new Set<Progress>();
let last = 0;
let pending: Promise<void> | undefined;

function emit(value: number) {
  last = Math.max(last, Math.min(1, value));
  listeners.forEach((fn) => fn(last));
}

function heroModels() {
  return [
    ...new Set(
      CLASSES.flatMap((c) => [
        c.model,
        ...(c.costumes?.map((x) => x.model) ?? []),
      ]).filter((m): m is string => !!m),
    ),
  ];
}

function vfxUrls() {
  return Object.values(CHRISTMAS_VFX_FILES).map(christmasAssetUrl);
}

// the first arena's monsters come with the game; the others' when a fight needs them
const FOE_MODELS = foeModels(ARENAS[0]);

function extraUrls() {
  return [
    ...heroModels().map(modelUrl),
    ...FOE_MODELS.map(modelUrl),
    ...VILLAGE_PROPS.map((id) => modelUrl(propFile(id))),
    ...LOBBY_AUDIO_FILES.map(christmasAudioUrl),
  ];
}

function concat(chunks: Uint8Array[], size: number) {
  const out = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  return out.buffer;
}

async function fetchBytes(
  url: string,
  onChunk: (loaded: number, total: number) => void,
) {
  const full = fullUrl(url);
  // a low copy that is not there throws on S3 (its 403 has no CORS header)
  let res =
    full === url ? await fetch(url) : await fetch(url).catch(() => undefined);
  if (!res?.ok && full !== url) res = await fetch(full);
  if (!res) throw new Error(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const total = Number(res.headers.get("content-length")) || 0;
  if (!res.body) {
    const buf = await res.arrayBuffer();
    onChunk(buf.byteLength, buf.byteLength);
    return buf;
  }
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onChunk(loaded, total || loaded);
  }
  onChunk(loaded, loaded);
  return concat(chunks, loaded);
}

async function download(urls: string[], required: Set<string>) {
  const files = new Map<string, ArrayBuffer>(),
    got = urls.map(() => 0),
    size = urls.map(() => 0);
  const report = () => {
    let loaded = 0,
      total = 0,
      unknown = 0;
    for (let i = 0; i < urls.length; i++) {
      loaded += got[i];
      if (size[i] > 0) total += size[i];
      else unknown++;
    }
    if (unknown) {
      const known = urls.length - unknown;
      total += unknown * Math.max(1, loaded / Math.max(1, known));
    }
    emit(total ? (loaded / total) * 0.86 : 0);
  };
  await Promise.all(
    urls.map(async (url, i) => {
      try {
        files.set(
          url,
          await fetchBytes(url, (n, t) => {
            got[i] = n;
            size[i] = t;
            report();
          }),
        );
      } catch (e) {
        if (required.has(url)) throw e;
        got[i] = size[i] || 1;
        size[i] = size[i] || 1;
        report();
      }
    }),
  );
  return files;
}

async function loadFonts() {
  await Promise.all(LOAD_FONTS.map((font) => document.fonts.load(font)));
  await document.fonts.ready;
}

async function run() {
  const required = new Set(vfxUrls());
  const files = await download([...required, ...extraUrls()], required);
  emit(0.86);
  await loadVfx(files);
  emit(0.92);
  await Promise.all(
    [...heroModels(), ...FOE_MODELS].map((path) =>
      loadSkin(path, files.get(modelUrl(path))).catch(() => undefined),
    ),
  );
  await loadProps(VILLAGE_PROPS, files).catch(() => undefined);
  await loadFonts().catch(() => undefined);
  emit(0.96);
}

/** The arena's monsters, for fight, debug and the waves that use them. */
export async function loadFoeSkins(arena: ArenaDef, onProgress?: Progress) {
  const models = foeModels(arena);
  let done = 0;
  await Promise.all(
    models.map(async (path) => {
      await loadSkin(path).catch(() => undefined);
      done++;
      onProgress?.(done / models.length);
    }),
  );
}

/** Fetch and parse every lobby asset. Resolves when the scene can be shown. */
export function loadRequired(onProgress?: Progress): Promise<void> {
  if (onProgress) {
    listeners.add(onProgress);
    onProgress(last);
  }
  pending ??= run().catch((e) => {
    pending = undefined;
    last = 0;
    throw e;
  });
  return pending.finally(() => {
    if (onProgress) listeners.delete(onProgress);
  });
}
