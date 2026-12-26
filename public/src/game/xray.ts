import * as THREE from "three";

/**
 * Debug mode's X-ray: every damage area flashes on the ground as it lands (the game's own amber, the panel's hits
 * cyan, a game hit the panel's hits replaced grey), struck foes blink red, and bodies show as rings: the hero green,
 * foes orange, missiles yellow. Drawn over everything.
 */
export const XRAY = {
  game: 0xffb040,
  mine: 0x40e0ff,
  muted: 0x8a8a8a,
  struck: 0xff3b3b,
  hero: 0x5cff7a,
  foe: 0xff8a30,
  shot: 0xfff060,
} as const;

interface Flash {
  mesh: THREE.Object3D;
  mats: THREE.MeshBasicMaterial[];
  t: number;
  life: number;
}

const mat = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

/** Ground-flat geometry: XY rotated onto XZ. */
const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);

/** theta for a world yaw (atan2(dx, dz), 0 = +Z) once the XY plane is laid flat (θ = 0 is +X, going to -Z). */
const theta = (yaw: number) => yaw - Math.PI / 2;

export class Xray {
  readonly root = new THREE.Group();
  on = false;
  private flashes: Flash[] = [];
  private rings: THREE.Mesh[] = [];
  private ringGeo = flat(new THREE.RingGeometry(0.93, 1, 40));

  constructor() {
    this.root.renderOrder = 999;
  }

  /** A damage area: a disc of radius r round p, or the slice of it within half an angle either side of yaw. */
  area(
    p: THREE.Vector3,
    r: number,
    color: number,
    cone?: [yaw: number, half: number],
    life = 0.45,
  ) {
    if (!this.on) return;
    const full = !cone || cone[1] >= Math.PI,
      start = full ? 0 : theta(cone[0]) - cone[1],
      len = full ? Math.PI * 2 : cone[1] * 2;
    const fill = mat(color, 0.28),
      edge = mat(color, 0.9);
    const g = new THREE.Group();
    g.add(
      new THREE.Mesh(flat(new THREE.CircleGeometry(r, 48, start, len)), fill),
      new THREE.Mesh(
        flat(new THREE.RingGeometry(r * 0.95, r, 48, 1, start, len)),
        edge,
      ),
    );
    if (!full) {
      // the slice's two sides, so its reach reads
      for (const a of [start, start + len]) {
        const side = new THREE.Mesh(
          flat(new THREE.PlaneGeometry(r, 0.05).translate(r / 2, 0, 0)),
          edge,
        );
        side.rotation.y = a;
        g.add(side);
      }
    }
    g.position.set(p.x, p.y + 0.06, p.z);
    g.traverse((o) => (o.renderOrder = 999));
    this.root.add(g);
    this.flashes.push({ mesh: g, mats: [fill, edge], t: 0, life });
  }

  /** Bodies this frame: rings at their feet. */
  bodies(list: { pos: THREE.Vector3; r: number; color: number }[]) {
    while (this.rings.length < list.length) {
      const m = new THREE.Mesh(this.ringGeo, mat(0xffffff, 0.85));
      m.renderOrder = 999;
      this.root.add(m);
      this.rings.push(m);
    }
    this.rings.forEach((m, i) => {
      const b = this.on ? list[i] : undefined;
      m.visible = !!b;
      if (!b) return;
      m.position.set(b.pos.x, b.pos.y + 0.05, b.pos.z);
      m.scale.setScalar(Math.max(0.05, b.r));
      (m.material as THREE.MeshBasicMaterial).color.setHex(b.color);
    });
  }

  update(dt: number) {
    this.flashes = this.flashes.filter((f) => {
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1 || !this.on) {
        this.root.remove(f.mesh);
        f.mesh.traverse((o) => {
          if (o instanceof THREE.Mesh) o.geometry.dispose();
        });
        f.mats.forEach((m) => m.dispose());
        return false;
      }
      const fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      f.mats[0].opacity = 0.28 * fade;
      f.mats[1].opacity = 0.9 * fade;
      return true;
    });
  }
}
