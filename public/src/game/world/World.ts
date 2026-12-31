import * as THREE from "three";
import type { ArenaDef } from "../types";
import { Particles } from "../particles";
import { height, addGrass, update } from "./methods-1";
import { ambient, dispose } from "./methods-2";
import { buildWorld } from "./build";

export class World {
  scene = new THREE.Scene();
  sun!: THREE.DirectionalLight;
  hemi!: THREE.HemisphereLight;
  sky!: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  motes!: Particles;
  leaves!: Particles;
  wind = {
    uTime: { value: 0 },
    uHero: { value: new THREE.Vector3() },
  };
  fogBase!: THREE.Color;
  fires: THREE.Vector3[] = [];
  /** Run each frame with where the view is centred: scenery that keeps up with it. */
  follow: ((focus: THREE.Vector3) => void)[] = [];
  lava?: THREE.MeshStandardMaterial;
  tmp = new THREE.Color();
  abyss = false;
  /** Nothing is hidden or faded to keep the hero in sight (the scene preview, seen through his eyes). */
  openView = false;
  /** Seen whole from above: nothing far off is left out. */
  mapView = false;
  /** Tall scenery: hidden while it stands between the camera and the hero. */
  occluders: {
    o: THREE.Object3D;
    x: number;
    z: number;
    r: number;
    /** a background building's own extent, before it is turned and placed */
    box?: THREE.Box3;
    /** cover is only faded, so you can still see what you hide behind */
    fade?: THREE.Material[];
  }[] = [];

  constructor(
    readonly def: ArenaDef,
    abyss = false,
  ) {
    this.abyss = abyss;
    buildWorld(this, def);
  }

  height(x: number, z: number) {
    return height(this, x, z);
  }
  addGrass(def: ArenaDef, R: (a: number, b: number) => number) {
    return addGrass(this, def, R);
  }
  update(dt: number, focus: THREE.Vector3, camera: THREE.Vector3) {
    return update(this, dt, focus, camera);
  }
  ambient(dt: number, f: THREE.Vector3) {
    return ambient(this, dt, f);
  }
  dispose() {
    return dispose(this);
  }
}
