import * as THREE from "three";
import { LOBBY } from "@/constants";
import { Particles, Shape } from "./particles";
import { rand } from "./util";

/** The camp's fire: flames, sparks and the flickering light they throw on the two of them. */
export class Campfire {
  private readonly flames = new Particles(90, true);
  private readonly light = new THREE.PointLight(
    LOBBY.fire.color,
    LOBBY.fire.power,
    14,
    1.6,
  );
  private readonly tmp = new THREE.Color();
  private time = 0;

  constructor(scene: THREE.Scene) {
    const [x, y, z] = LOBBY.fire.at;
    this.light.position.set(x, y + 0.7, z);
    scene.add(this.light, this.flames.mesh);
  }

  update(dt: number) {
    const [x, y, z] = LOBBY.fire.at;
    this.time += dt;
    this.light.intensity =
      LOBBY.fire.power *
      (1 +
        Math.sin(this.time * 11) * 0.08 +
        Math.sin(this.time * 27 + 1) * 0.06);
    if (Math.random() < dt * 34)
      this.flames.emit({
        x: x + rand(-0.14, 0.14),
        y: y + rand(0.12, 0.24),
        z: z + rand(-0.14, 0.14),
        vy: rand(0.45, 0.95),
        life: rand(0.35, 0.7),
        size: rand(0.22, 0.4),
        sizeEnd: 0.04,
        color: this.tmp.set(Math.random() < 0.35 ? 0xffc040 : 0xff5a14),
        gain: 1.5,
        shape: Shape.Glow,
        alpha: 0.85,
      });
    if (Math.random() < dt * 7)
      this.flames.emit({
        x: x + rand(-0.2, 0.2),
        y: y + 0.35,
        z: z + rand(-0.2, 0.2),
        vx: rand(-0.1, 0.35),
        vy: rand(0.6, 1.5),
        vz: rand(-0.15, 0.15),
        life: rand(1.2, 2.6),
        size: 0.03,
        sizeEnd: 0.01,
        color: this.tmp.set(0xffa040),
        gain: 3,
      });
    this.flames.update(dt);
  }
}
