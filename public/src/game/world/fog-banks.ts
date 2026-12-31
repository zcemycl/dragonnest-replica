import * as THREE from "three";
import { BOUNDS, ZONES } from "./level";
import { World } from "./World";

const VERT = `varying vec3 vW; varying vec2 vUv;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

/**
 * Value noise whose lattice repeats every 64, so its hash is only ever given small numbers: the
 * shared one breaks into blocks this far up the trail.
 */
const NOISE = /* glsl */ `
float hash(vec2 p){ p=mod(p,64.); return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return noise(p)*.5+noise(p*2.1)*.3+noise(p*4.3)*.2; }
`;

/** One drifting sheet of fog: `shape` is how thick it is at a point, 0 to 1. */
function sheet(self: World, shape: string, opacity: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTime: self.wind.uTime,
      uColor: { value: new THREE.Color(self.def.fog[0]) },
      uOpacity: { value: opacity },
    },
    vertexShader: VERT,
    fragmentShader: `varying vec3 vW; varying vec2 vUv; uniform float uTime,uOpacity; uniform vec3 uColor; ${NOISE}
    void main(){
      float a=${shape};
      // none right against the lens
      a*=smoothstep(1.5,7.,distance(vW,cameraPosition));
      gl_FragColor=vec4(uColor*1.12,a*uOpacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}

/** Mist creeping over the ground, and the bank of it that bars the way. */
export function fogBanks(self: World) {
  const creeping = `smoothstep(.42,.85,fbm(vW.xz*.11+vec2(uTime*.05,uTime*.02))+.3*fbm(vW.xz*.37-uTime*.07))
    *smoothstep(70.,40.,distance(vW.xz,cameraPosition.xz))`;
  const moving: THREE.Object3D[] = [];
  const add = (
    geometry: THREE.BufferGeometry,
    shape: string,
    opacity: number,
    y: number,
  ) => {
    const m = new THREE.Mesh(geometry, sheet(self, shape, opacity));
    m.position.y = y;
    self.scene.add(m);
    return m;
  };
  for (const [y, opacity] of [
    [0.18, 0.5],
    [0.55, 0.3],
    [1, 0.15],
  ])
    moving.push(
      add(
        new THREE.PlaneGeometry(150, 150, 48, 48).rotateX(-Math.PI / 2),
        creeping,
        opacity,
        y,
      ),
    );
  // feathered on every side, the ground's too, so it has no edge to be seen
  const gate = add(
    new THREE.PlaneGeometry(26, 10),
    `smoothstep(1.,.3,vUv.y)*smoothstep(0.,.22,vUv.y)*smoothstep(0.,.25,vUv.x)*smoothstep(1.,.75,vUv.x)
      *(.55+.45*fbm(vec2(vW.x*.4+uTime*.25,vW.y*.5-uTime*.2)))`,
    0.95,
    3.6,
  );
  self.follow.push((focus) => {
    for (const m of moving) m.position.set(focus.x, m.position.y, focus.z);
    gate.visible = Number.isFinite(BOUNDS.gate);
    if (!gate.visible) return;
    // across the trail where it leaves the clearing
    const i = ZONES.findIndex((c) => c.z + c.r - 1 >= BOUNDS.gate - 0.01),
      c = ZONES[i];
    gate.position.set(c.x, 3.6, BOUNDS.gate + 0.6);
  });
}
