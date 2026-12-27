import * as THREE from "three";
import { BOW } from "@/constants";
import { damp } from "./util";

interface Track {
  node: THREE.Object3D;
  prop: "quaternion" | "position" | "scale";
  at: THREE.Interpolant;
  /** What the legs' clip had here, put back before the mixer runs again. */
  was: number[];
}
const HIPS = "J_Bip_C_Hips",
  SPINE = "J_Bip_C_Spine";

/**
 * The bow shot, from the waist up, over whatever clip the legs play. The clip was made on hips at rest, so the spine is
 * turned to where it points in the clip however the hips sway or face: the aim holds still over any step.
 */
export class ArmsLayer {
  static readonly CLIP = "ArmsShot";
  private readonly tracks: Track[] = [];
  private readonly arrows: THREE.Object3D[] = [];
  private readonly hips: THREE.Object3D;
  private readonly rest = new THREE.Quaternion();
  private readonly length: number;
  private weight = 0;
  private k = 0;
  private laid = false;
  private readonly q = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();

  constructor(model: THREE.Object3D, clip: THREE.AnimationClip) {
    this.hips = model.getObjectByName(HIPS)!;
    this.rest.copy(this.hips.quaternion);
    this.length = clip.duration;
    const upper = new Set<THREE.Object3D>();
    model.getObjectByName(SPINE)!.traverse((n) => upper.add(n));
    for (const t of clip.tracks) {
      const dot = t.name.lastIndexOf("."),
        node = model.getObjectByName(t.name.slice(0, dot)),
        prop = t.name.slice(dot + 1) as Track["prop"];
      if (!node || !upper.has(node)) continue;
      const make = (
        t as unknown as { createInterpolant(): THREE.Interpolant }
      ).createInterpolant.bind(t);
      this.tracks.push({ node, prop, at: make(), was: [] });
    }
    model.traverse((n) => {
      if (n instanceof THREE.SkinnedMesh && /^Arrow/.test(n.name))
        this.arrows.push(n);
    });
  }

  /** Takes the arms off again: every bone back to what the mixer last gave it. */
  lift() {
    if (!this.laid) return;
    this.laid = false;
    for (const t of this.tracks) t.node[t.prop].fromArray(t.was as never);
  }

  /** k: how far through the shot (0-1), or null to let the arms sink back. yaw: how far the model is turned off its aim. sink: how fast they do. */
  lay(dt: number, k: number | null, yaw: number, sink = 12) {
    this.weight = damp(
      this.weight,
      k === null ? 0 : 1,
      k === null ? sink : 30,
      dt,
    );
    if (k !== null) this.k = k % 1;
    else if (this.weight < 0.01) this.weight = 0;
    // between the release and the next arrow the string is empty: the one that left is the game's
    const empty = this.weight > 0 && this.k >= BOW.loose && this.k < BOW.next;
    for (const a of this.arrows)
      a.visible = !empty && (this.weight === 0 || k !== null);
    if (!this.weight) return;
    this.laid = true;
    this.turn
      .setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw)
      .multiply(this.rest)
      .premultiply(this.q.copy(this.hips.quaternion).invert());
    for (const t of this.tracks) {
      const to = t.at.evaluate(this.k * this.length) as ArrayLike<number>,
        now = t.node[t.prop];
      now.toArray(t.was);
      if (now instanceof THREE.Quaternion) {
        this.q.fromArray(to as never);
        if (t.node.name === SPINE) this.q.premultiply(this.turn);
        now.slerp(this.q, this.weight);
      } else
        (now as THREE.Vector3).lerp(this.v.fromArray(to as never), this.weight);
    }
  }
}
