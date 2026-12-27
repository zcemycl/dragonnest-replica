import * as THREE from "three";
import { SkinDriver } from "./SkinDriver";
import { LOOPS, SkinState } from "./helpers";

export function measureSoles(self: SkinDriver, floor: number) {
  const o = self.object,
    v = new THREE.Vector3(),
    feet: [THREE.SkinnedMesh, number[]][] = [];
  o.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(),
    m = new THREE.Matrix4();
  o.traverse((n) => {
    if (!(n instanceof THREE.SkinnedMesh) || !/^(Body|Boot_)/.test(n.name))
      return;
    const pos = n.geometry.attributes.position,
      idx: number[] = [];
    for (let i = 0; i < pos.count; i++)
      if (
        v
          .fromBufferAttribute(pos, i)
          .applyMatrix4(m.multiplyMatrices(inv, n.matrixWorld)).y <
        floor + 0.25 / o.scale.y
      )
        idx.push(i);
    if (idx.length) feet.push([n, idx]);
  });
  const low = () => {
    o.updateMatrixWorld(true);
    let mn = Infinity;
    for (const [n, idx] of feet) {
      m.multiplyMatrices(inv, n.matrixWorld);
      for (const i of idx)
        mn = Math.min(mn, n.getVertexPosition(i, v).applyMatrix4(m).y);
    }
    return mn;
  };
  for (const [name, a] of self.clips) {
    const T = a.getClip().duration,
      steps = LOOPS.has(name) ? 12 : 1;
    let mn = Infinity;
    a.reset().setEffectiveWeight(1).play();
    for (let k = 0; k < steps; k++) {
      a.time = (k / steps) * T;
      self.mixer.update(0);
      mn = Math.min(mn, low());
    }
    a.stop();
    self.lift.set(a, Number.isFinite(mn) ? mn - floor : 0);
  }
}

export function measureMount(self: SkinDriver) {
  const a = self.clips.get("IdleSheathe"),
    { weapon: w, hips: h } = self;
  if (!a || !w || !h) return;
  a.reset().setEffectiveWeight(1).play();
  a.time = SkinDriver.HOLSTER.IdleSheathe[0] * a.getClip().duration;
  self.mixer.update(0);
  self.object.updateMatrixWorld(true);
  self.mount = h.matrixWorld.clone().invert().multiply(w.matrixWorld);
  a.stop();
}

export function has(self: SkinDriver, name: string) {
  return self.clips.has(name);
}

export function clipNames(self: SkinDriver) {
  return [...self.clips.keys()];
}

export function current(self: SkinDriver) {
  return self.playing?.getClip().name ?? "";
}

export function at(self: SkinDriver) {
  const a = self.playing;
  return a ? (a.time / a.getClip().duration) % 1 : 0;
}

export function clipLengths(self: SkinDriver) {
  return Object.fromEntries(
    [...self.clips].map(([n, a]) => [n, a.getClip().duration]),
  );
}

export function tintBow(self: SkinDriver, color: number, k: number) {
  for (const [m, made] of self.bowParts) {
    m.color.set(color).lerp(made, 1 - k);
    m.emissive.set(color).multiplyScalar(0.8 * k);
  }
}

export function clipOf(self: SkinDriver, action: string) {
  const ref = self.clipFor(action) ?? "Cast";
  return typeof ref === "string" ? ref : ref[0];
}

export function nodeWorld(self: SkinDriver, name: string, out: THREE.Vector3) {
  const n = self.object.getObjectByName(name);
  if (!n) return null;
  self.object.updateMatrixWorld(true);
  return n.getWorldPosition(out);
}

export function hang(self: SkinDriver, s: SkinState) {
  const w = self.weapon,
    h = self.hips,
    win =
      s.action === "skill" && s.clip ? SkinDriver.HOLSTER[s.clip] : undefined,
    on = win
      ? self.frac >= win[0] && self.frac < win[1]
      : !s.action && !!s.sheathed;
  if (!w || !h || !w.parent) return;
  if (on) {
    self.object.updateMatrixWorld(true);
    if (!self.holster)
      self.holster =
        !win && self.mount
          ? self.mount
          : h.matrixWorld.clone().invert().multiply(w.matrixWorld); // the weapon, as seen from the hips
    self.m4
      .multiplyMatrices(h.matrixWorld, self.holster)
      .premultiply(self.m4.clone().copy(w.parent.matrixWorld).invert());
    self.m4.decompose(w.position, w.quaternion, w.scale);
  } else if (self.holster) {
    self.holster = null;
    w.position.copy(self.grip.p);
    w.quaternion.copy(self.grip.q);
    w.scale.copy(self.grip.s);
  }
  const rg =
    s.action === "skill" && s.clip ? SkinDriver.REGRIP[s.clip] : undefined;
  if (rg) {
    const ks = rg.keys;
    let e = 0;
    for (let i = 0; i < ks.length - 1; i++)
      if (self.frac >= ks[i][0] && self.frac <= ks[i + 1][0])
        e =
          ks[i][1] +
          (ks[i + 1][1] - ks[i][1]) *
            ((self.frac - ks[i][0]) / (ks[i + 1][0] - ks[i][0]));
    self.qa.identity().slerp(rg.q, e);
    w.quaternion.copy(self.grip.q).multiply(self.qa);
    self.va
      .copy(rg.t)
      .multiplyScalar(e)
      .multiply(self.grip.s)
      .applyQuaternion(self.grip.q);
    w.position.copy(self.grip.p).add(self.va);
    self.regripped = true;
  } else if (self.regripped) {
    self.regripped = false;
    w.position.copy(self.grip.p);
    w.quaternion.copy(self.grip.q);
  }
}

export function shieldFace(
  self: SkinDriver,
  out: THREE.Vector3,
  n?: THREE.Vector3,
) {
  const s = self.object.getObjectByName("Shield");
  if (!s) return null;
  s.localToWorld(out.set(0, 0.1, 0.02));
  if (n) {
    s.updateWorldMatrix(true, false);
    n.setFromMatrixColumn(s.matrixWorld, 1).normalize();
  }
  return out;
}

export function weaponTip(self: SkinDriver, out: THREE.Vector3) {
  const m = self.object.getObjectByName("Mace");
  return m ? m.localToWorld(out.set(0, 0.67, 0)) : null;
}
