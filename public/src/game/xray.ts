import * as THREE from "three";
import type { Drawn, Shape } from "@/types";
import { FloorWire, Wire } from "./xray-wires";

interface Flash extends Drawn {
  t: number;
  life: number;
}

/** Debug mode: bodies as wire shapes, and blows flashing filled as they land. Drawn over everything. */
export class Xray {
  readonly root = new THREE.Group();
  on = false;
  private readonly solids: Wire[] = [];
  private readonly floors: FloorWire[] = [];
  private flashes: Flash[] = [];

  /** A blow's shape, shown for life seconds. */
  flash(shape: Shape, color: number, life = 0.45) {
    if (this.on) this.flashes.push({ shape, color, fill: true, t: 0, life });
  }

  /** Flashes age with the scene, so a move held at a frame keeps the blow landing there in view. */
  age(dt: number) {
    this.flashes = this.flashes.filter((f) => (f.t += dt) < f.life);
  }
  clear() {
    this.flashes = [];
  }

  /** Each frame: the shapes to show steadily, then the flashes still alive. */
  draw(steady: readonly Drawn[]) {
    const used = { solids: 0, floors: 0 },
      show = (d: Drawn, opacity: number) => {
        if (d.shape.kind === "floor")
          this.take(this.floors, used.floors++, FloorWire).show(d, opacity);
        else
          this.take(this.solids, used.solids++, Wire).show(
            d.shape,
            d.color,
            !!d.fill,
            opacity,
          );
      };
    for (const d of steady) show(d, 0.9);
    for (const f of this.on ? this.flashes : []) {
      const k = f.t / f.life;
      show(f, k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
    }
    for (const w of this.solids.slice(used.solids)) w.hide();
    for (const w of this.floors.slice(used.floors)) w.hide();
  }

  private take<T extends Wire | FloorWire>(
    pool: T[],
    i: number,
    make: new () => T,
  ) {
    if (i === pool.length) {
      pool.push(new make());
      this.root.add(pool[i].root);
    }
    return pool[i];
  }
}
