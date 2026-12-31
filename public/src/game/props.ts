import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  ABYSS_PROPS,
  MIST_PROPS,
  OUTSIDE_PROPS,
  fullUrl,
  modelUrl,
  propFile,
  type PropId,
} from "@/constants";

const cache = new Map<PropId, THREE.Object3D>();
const pending = new Map<PropId, Promise<void>>();

function markShared(root: THREE.Object3D) {
  root.traverse((o) => {
    o.userData.shared = true;
    if (o instanceof THREE.Mesh) {
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = true;
    }
  });
}

/** Sit the mesh on y=0, centred on xz, scaled to `height` metres. */
function fit(root: THREE.Object3D, height: number) {
  const box = new THREE.Box3().setFromObject(root),
    size = box.getSize(new THREE.Vector3());
  const s = height / Math.max(size.y, 1e-4);
  root.scale.multiplyScalar(s);
  box.setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= box.min.y;
}

function parseGlb(data: ArrayBuffer) {
  return new Promise<Awaited<ReturnType<GLTFLoader["loadAsync"]>>>(
    (resolve, reject) => {
      new GLTFLoader().parse(data, "", resolve, reject);
    },
  );
}

function fetchGlb(url: string) {
  const loader = new GLTFLoader();
  return loader.loadAsync(url).catch((e) => {
    if (fullUrl(url) === url) throw e;
    return loader.loadAsync(fullUrl(url));
  });
}

async function loadOne(id: PropId, data?: ArrayBuffer) {
  const gltf = data
    ? await parseGlb(data)
    : await fetchGlb(modelUrl(propFile(id)));
  const root = gltf.scene;
  markShared(root);
  cache.set(id, root);
}

/** The props a fight needs on top of the village ones, which load with the game. */
export function arenaProps(
  { village, mist }: { village?: boolean; mist?: boolean },
  abyss: boolean,
): PropId[] {
  if (!village && !mist) return OUTSIDE_PROPS;
  return [...(mist ? MIST_PROPS : []), ...(abyss ? ABYSS_PROPS : [])];
}

/** Loads each prop once. One that fails is left out, and tried again next time. */
export async function loadProps(
  ids: readonly PropId[],
  files?: Map<string, ArrayBuffer>,
) {
  await Promise.all(
    ids.map((id) => {
      let load = pending.get(id);
      if (!load) {
        load = loadOne(id, files?.get(modelUrl(propFile(id)))).catch((e) => {
          pending.delete(id);
          console.warn(propFile(id), "failed", e);
        });
        pending.set(id, load);
      }
      return load;
    }),
  );
}

export function hasProp(id: PropId) {
  return cache.has(id);
}

/** Clone a loaded prop, scaled to `height` metres. */
export function cloneProp(id: PropId, height: number): THREE.Group | null {
  const src = cache.get(id);
  if (!src) return null;
  const wrap = new THREE.Group();
  const copy = src.clone(true);
  wrap.add(copy);
  fit(copy, height);
  markShared(wrap);
  return wrap;
}

export function placeProp(
  scene: THREE.Scene,
  id: PropId,
  height: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale = 1,
) {
  const o = cloneProp(id, height * scale);
  if (!o) return null;
  o.position.set(x, y, z);
  o.rotation.y = yaw;
  scene.add(o);
  return o;
}
