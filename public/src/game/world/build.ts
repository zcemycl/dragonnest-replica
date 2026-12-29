import * as THREE from "three";
import type { ArenaDef } from "../types";
import { Particles } from "../particles";
import { clamp, fbm2, noise2, seeded, smooth } from "../util";
import { World } from "./World";
import {
  skyMaterial,
  groundDetail,
  tileTexture,
  veinTexture,
} from "./helpers-1";
import { buildScenery } from "./build-scenery";
import { dressAbyss, dressArena } from "./dress";
import { dressVillage } from "./village";
import { dressMist } from "./mistwood";
import { cover } from "./cover";
import { SOLIDS } from "./solids";
import { offTrail, setBounds } from "./level";

export function buildWorld(self: World, def: ArenaDef) {
  const rng = seeded([...def.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)),
    R = (a: number, b: number) => a + (b - a) * rng();
  self.fogBase = new THREE.Color(def.fog[0]);
  self.scene.fog = new THREE.Fog(def.fog[0], def.fog[1], def.fog[2]);
  self.sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 20),
    skyMaterial(def),
  );
  self.sky.renderOrder = -10;
  self.scene.add(self.sky);
  self.hemi = new THREE.HemisphereLight(...def.hemi);
  self.scene.add(self.hemi);
  self.sun = new THREE.DirectionalLight(def.sun, def.sunPower);
  self.sun.castShadow = true;
  self.sun.shadow.mapSize.set(2048, 2048);
  self.sun.shadow.bias = -0.0005;
  self.sun.shadow.normalBias = 0.035;
  Object.assign(self.sun.shadow.camera, {
    left: -20,
    right: 20,
    top: 20,
    bottom: -20,
    near: 1,
    far: 90,
  });
  self.scene.add(self.sun, self.sun.target);

  // Ground: flat where you fight, rising into banks behind.
  setBounds(!!def.mist);
  // the Mistwood's ground runs the length of its trail
  const [wide, deep, middle] = def.mist ? [150, 360, 116] : [190, 190, 0];
  const g = new THREE.PlaneGeometry(wide, deep, 130, def.mist ? 260 : 130)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, middle),
    p = g.attributes.position,
    col = new Float32Array(p.count * 3);
  const [a, b, c] = def.ground.map((h) => new THREE.Color(h)),
    t = self.tmp;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      r = Math.hypot(x, z);
    p.setY(i, self.height(x, z));
    t.copy(a).lerp(b, clamp((fbm2(x * 0.13 + 40, z * 0.13 + 40) - 0.28) * 2));
    const worn = def.mist
      ? smooth(3, 0.8, offTrail(x, z) + noise2(x, z) * 1.6)
      : def.floor === "path"
        ? smooth(
            3.4,
            1.2,
            Math.abs(x + Math.sin(z * 0.17) * 3.4) + noise2(x, z) * 1.6,
          ) +
          smooth(0.6, 0.75, fbm2(x * 0.2, z * 0.2 + 9)) * 0.7
        : smooth(0.55, 0.72, fbm2(x * 0.18 + 3, z * 0.18));
    t.lerp(c, clamp(worn) * 0.75 * (def.mist ? 1 : smooth(40, 24, r)));
    t.toArray(col, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const gm = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: groundDetail(),
    roughness: def.floor === "ice" ? 0.6 : 0.95,
  });
  if (def.floor === "lava") {
    gm.emissive.set(0xffffff);
    gm.emissiveMap = veinTexture();
    gm.emissiveMap.wrapS = gm.emissiveMap.wrapT = THREE.RepeatWrapping;
    gm.emissiveMap.repeat.set(8, 8);
    gm.emissiveIntensity = 1.6;
    self.lava = gm;
  }
  if (def.mist) gm.map!.repeat.set(wide / 8.6, deep / 8.6);
  const ground = new THREE.Mesh(g, gm);
  ground.receiveShadow = true;
  self.scene.add(ground);
  if (def.floor === "tiles") {
    const tm = new THREE.MeshStandardMaterial({
      map: tileTexture(),
      roughness: 0.55,
    });
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(22, 22.4, 0.1, 64),
      [gm, tm, gm],
    );
    floor.position.y = -0.03;
    floor.receiveShadow = true;
    self.scene.add(floor);
  }

  SOLIDS.length = 0;
  if (def.village) {
    if (def.grass) self.addGrass(def, R);
    dressVillage(self, R);
    cover(self);
    if (self.abyss) dressAbyss(self, R);
  } else if (def.mist) {
    if (def.grass) self.addGrass(def, R);
    dressMist(self, R);
  } else {
    buildScenery(self, def, R);
    dressArena(self, R, self.abyss);
  }

  self.motes = new Particles(260, true);
  self.leaves = new Particles(260, false);
  self.scene.add(self.motes.mesh, self.leaves.mesh);
}
