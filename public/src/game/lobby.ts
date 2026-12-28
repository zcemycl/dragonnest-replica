import * as THREE from "three";
import { LOBBY, WIND } from "@/constants";
import { Campfire } from "./campfire";
import { dressLobby } from "./lobby-dress";
import { meadow } from "./meadow";
import { Particles, Shape } from "./particles";
import { damp, rand } from "./util";
import { wind } from "./wind";
import { skyMaterial } from "./world";
import { tree } from "./tree";

/** The lobby's scenery: a campfire in the abandoned village at dusk, wind, leaves and fireflies. */
export class Lobby {
  private readonly sky = new THREE.Mesh(
    new THREE.SphereGeometry(200, 32, 20),
    skyMaterial(LOBBY.sky),
  );
  private readonly leaves = new Particles(120, false);
  private readonly pollen = new Particles(140, true);
  private readonly tmp = new THREE.Color();
  private readonly fire: Campfire;

  constructor(scene: THREE.Scene) {
    scene.fog = new THREE.Fog(...LOBBY.fog);
    this.sky.renderOrder = -10;
    const sun = new THREE.DirectionalLight(LOBBY.sun.color, LOBBY.sun.power),
      fill = new THREE.DirectionalLight(LOBBY.fill.color, LOBBY.fill.power),
      oak = tree();
    sun.position.set(...LOBBY.sun.at);
    fill.position.set(...LOBBY.fill.at);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, {
      left: -8,
      right: 8,
      top: 8,
      bottom: -8,
      near: 1,
      far: 30,
    });
    oak.position.set(...LOBBY.tree);
    scene.add(
      this.sky,
      new THREE.HemisphereLight(...LOBBY.hemi),
      sun,
      fill,
      meadow(),
      oak,
      this.leaves.mesh,
      this.pollen.mesh,
    );
    dressLobby(scene);
    this.fire = new Campfire(scene);
  }

  /** A gust that bends the grass flat and tears leaves off the tree. */
  blow() {
    wind.uBlow.value = 1;
    for (let i = 0; i < 26; i++)
      this.leaf(rand(2.5, 5), rand(0.3, 2.6), rand(-2.5, 1.5));
  }

  private leaf(
    speed: number,
    y = rand(2.4, 4),
    z = LOBBY.tree[2] + rand(-0.5, 2.4),
  ) {
    this.leaves.emit({
      x: rand(-3.6, 2),
      y,
      z,
      vx: WIND.dir[0] * speed,
      vy: rand(-0.55, -0.2),
      vz: WIND.dir[1] * speed * 0.5,
      life: 5,
      size: rand(0.07, 0.12),
      sizeEnd: 0.06,
      color: this.tmp.set(LOBBY.leaves[Math.random() < 0.6 ? 2 : 1]),
      spin: rand(-4, 4),
      shape: Shape.Leaf,
    });
  }

  update(dt: number, camera: THREE.Vector3) {
    wind.uTime.value += dt;
    wind.uBlow.value = damp(wind.uBlow.value, 0, 1.6, dt);
    this.sky.material.uniforms.uTime.value += dt;
    this.sky.position.copy(camera);
    if (Math.random() < dt * 2.2) this.leaf(rand(0.5, 1.1));
    this.fire.update(dt);
    if (Math.random() < dt * 12)
      this.pollen.emit({
        x: rand(-4, 4),
        y: rand(0.2, 3),
        z: rand(-4, 2),
        vx: rand(0.2, 0.6),
        vy: rand(-0.05, 0.15),
        vz: rand(0, 0.3),
        life: 5,
        size: 0.035,
        sizeEnd: 0.02,
        color: this.tmp.set(LOBBY.rim),
        gain: 1.6,
      });
    this.leaves.update(dt);
    this.pollen.update(dt);
  }
}
