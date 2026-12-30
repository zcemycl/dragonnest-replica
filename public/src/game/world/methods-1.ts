import * as THREE from "three";
import type { ArenaDef } from "../types";
import { TAU, clamp, fbm2, noise2, smooth } from "../util";
import { World } from "./World";
import { grassGeometry } from "./helpers-2";
import { outOfTrail } from "./level";

export function height(_self: World, x: number, z: number) {
  // the trail is level; the land rises in the woods well off it
  if (_self.def.mist)
    return (
      smooth(9, 30, outOfTrail(x, z)) *
      (1.5 + fbm2(x * 0.07 + 9, z * 0.07 + 9) * 6)
    );
  const r = Math.hypot(x, z);
  // a village needs level ground; its hills start well beyond the houses
  const [from, to] = _self.def.village ? [48, 80] : [27, 52];
  // and gentle there, so it does not sit in a bowl
  const steep = _self.def.village ? 0.25 : 1;
  return (
    smooth(from, to, r) * steep * (5 + fbm2(x * 0.07 + 9, z * 0.07 + 9) * 12)
  );
}

export function addGrass(
  self: World,
  def: ArenaDef,
  R: (a: number, b: number) => number,
) {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, self.wind, {
      uLow: { value: new THREE.Color(def.grass![0]) },
      uHigh: { value: new THREE.Color(def.grass![1]) },
    });
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime; uniform vec3 uHero; varying float vH; varying float vTone;",
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
          vH=uv.y; vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.); vTone=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5);
          float bend=sin(uTime*1.9+wp.x*.35+wp.z*.28)*.13+sin(uTime*4.1+wp.x*1.3)*.04; wp.x+=bend*vH; wp.z+=bend*.6*vH;
          vec2 away=wp.xz-uHero.xz; float near=max(0.,1.-length(away)/1.2); wp.xz+=normalize(away+1e-4)*near*.45*vH; wp.y-=near*.25*vH;
          vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uLow,uHigh; varying float vH; varying float vTone;",
      )
      .replace(
        "#include <color_fragment>",
        "diffuseColor.rgb=mix(uLow,uHigh,vH*(.65+vTone*.5));",
      )
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal=normalize(vNormal);",
      );
  };
  const im = new THREE.InstancedMesh(grassGeometry(), mat, def.grassCount),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    s = new THREE.Vector3();
  let k = 0;
  for (let i = 0; i < def.grassCount; i++) {
    const an = R(0, TAU),
      d = Math.sqrt(R(0, 1)) * 41;
    let x = Math.sin(an) * d,
      z = Math.cos(an) * d;
    if (def.mist) {
      // the whole length of the trail, and a little way into the trees
      x = R(-36, 38);
      z = R(-14, 262);
      const out = outOfTrail(x, z);
      // the trodden middle keeps only a few weeds
      if (out > 9 || (out < -5 && R(0, 1) < 0.75)) continue;
    }
    if (def.floor === "tiles" && d < 22.6) continue;
    // the paved square and its lanes keep only a few weeds
    if (def.village && (d < 21 || Math.min(Math.abs(x), Math.abs(z)) < 1.8))
      if (R(0, 1) < 0.94) continue;
    if (
      def.floor === "path" &&
      Math.abs(x + Math.sin(z * 0.17) * 3.4) + noise2(x, z) * 1.6 < 2.5 &&
      d < 30
    )
      continue;
    if (fbm2(x * 0.2 + 5, z * 0.2) < 0.36) continue;
    const h = def.grassHeight * R(0.6, 1.5);
    im.setMatrixAt(
      k++,
      m.compose(
        v.set(x, self.height(x, z), z),
        q.setFromAxisAngle(up, R(0, TAU)),
        s.set(R(0.9, 1.5), h, R(0.9, 1.5)),
      ),
    );
  }
  im.count = k;
  im.receiveShadow = true;
  im.frustumCulled = false;
  self.scene.add(im);
}

/** A camera closer to a background building than this sees little else. */
const NEAR = 3;

const eye = new THREE.Vector3(),
  to = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0),
  ray = new THREE.Ray(),
  wide = new THREE.Box3();

/** Whether a building is against the camera, or between it and the hero. */
function inTheWay(
  o: THREE.Object3D,
  box: THREE.Box3,
  focus: THREE.Vector3,
  camera: THREE.Vector3,
) {
  // in the building's own frame, where its box is square to the axes
  eye.copy(camera).sub(o.position).applyAxisAngle(up, -o.rotation.y);
  if (box.distanceToPoint(eye) < NEAR) return true;
  to.copy(focus).sub(o.position).applyAxisAngle(up, -o.rotation.y);
  to.y += 1; // the hero's chest, not the feet
  const far = eye.distanceTo(to);
  ray.set(eye, to.sub(eye).normalize());
  const hit = ray.intersectBox(wide.copy(box).expandByScalar(1), to);
  return !!hit && eye.distanceTo(hit) < far;
}

/** Hides what gets between the camera and the hero. */
function clearView(self: World, focus: THREE.Vector3, camera: THREE.Vector3) {
  const dx = focus.x - camera.x,
    dz = focus.z - camera.z,
    len = dx * dx + dz * dz || 1;
  for (const c of self.occluders) {
    if (c.box) {
      c.o.visible = self.openView || !inTheWay(c.o, c.box, focus, camera);
      continue;
    }
    const k = clamp(((c.x - camera.x) * dx + (c.z - camera.z) * dz) / len);
    const clear =
      self.openView ||
      Math.hypot(camera.x + dx * k - c.x, camera.z + dz * k - c.z) > c.r;
    if (!c.fade) {
      c.o.visible = clear;
      continue;
    }
    for (const m of c.fade) {
      if (m.transparent !== !clear) m.needsUpdate = true;
      m.transparent = !clear;
      m.opacity = clear ? 1 : 0.3;
    }
  }
}

export function update(
  self: World,
  dt: number,
  focus: THREE.Vector3,
  camera: THREE.Vector3,
) {
  self.wind.uTime.value += dt;
  self.wind.uHero.value.copy(focus);
  const d = self.def;
  self.sun.intensity = d.sunPower;
  self.hemi.intensity = d.hemi[2];
  (self.scene.fog as THREE.Fog).color.copy(self.fogBase);
  const u = self.sky.material.uniforms;
  u.uTime.value += dt;
  self.sky.position.copy(camera);
  self.sun.target.position.copy(focus);
  self.sun.position
    .set(...d.sunDir)
    .normalize()
    .multiplyScalar(42)
    .add(focus);
  if (self.lava)
    self.lava.emissiveIntensity =
      1.5 + Math.sin(self.wind.uTime.value * 1.4) * 0.4;
  self.ambient(dt, focus);
  for (const f of self.follow) f(focus);
  clearView(self, focus, camera);
  self.motes.update(dt);
  self.leaves.update(dt);
}
