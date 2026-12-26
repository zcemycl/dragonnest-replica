import * as THREE from "three";
import { LOBBY } from "@/constants";
import { GLSL_NOISE } from "./util";
import { wind } from "./wind";

const glow = (vertexShader: string, fragmentShader: string) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: wind.uTime,
      uSun: { value: new THREE.Color(LOBBY.sky.sun) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader,
    fragmentShader: `uniform float uTime; uniform vec3 uSun; varying vec2 vUv; varying float vK; ${GLSL_NOISE}\nvoid main(){ ${fragmentShader}
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });

const SPRITE =
  "varying vec2 vUv; varying float vK; void main(){ vUv=uv-.5; vK=0.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy; gl_Position=projectionMatrix*c; }";
/** The sun itself, behind the leaves, and its glare, which spills over them. */
function sun(size: number, over: boolean, light: string) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    glow(SPRITE, light),
  );
  m.material.depthTest = !over;
  if (!over) m.material.blending = THREE.NormalBlending;
  m.position
    .set(...LOBBY.sky.sunDir)
    .normalize()
    .multiplyScalar(60);
  m.renderOrder = over ? 5 : 3;
  m.frustumCulled = false;
  return m;
}
/** Laid over the sky, not added: blue and gold add up to grey. */
const DISC = /* glsl */ `float r=length(vUv)*2., disc=1.-smoothstep(.1,.125,r);
gl_FragColor=vec4(mix(vec3(.95,.56,.16),vec3(1.,.82,.42),exp(-r*4.))*(.85+disc*3.),min(1.,disc+exp(-r*3.2)*1.15)*(1.-smoothstep(.55,1.,r)));`;
const GLARE = /* glsl */ `float r=length(vUv)*2., a=atan(vUv.y,vUv.x);
float star=pow(noise(vec2(a*6.+3.,uTime*.1)),3.)*exp(-r*4.5);
float v=exp(-r*9.)*.17+exp(-r*3.5)*.03+star*.14; v*=1.-smoothstep(.6,1.,r);
gl_FragColor=vec4(uSun*v,1.);`;

/** Shafts of light falling through the crown: [x at the top, x on the ground, width, z, strength]. */
const SHAFTS = [
  [0.7, -2.6, 0.22, -2.2, 0.7],
  [1.05, -1.5, 0.34, -1.6, 1],
  [1.4, -0.55, 0.16, -1.1, 0.9],
  [1.7, 0.7, 0.4, -1.9, 1],
  [2, 1.6, 0.2, -1.3, 0.9],
  [2.3, 2.7, 0.36, -1.7, 0.8],
] as const;
function shafts() {
  const pos: number[] = [],
    uv: number[] = [],
    k: number[] = [],
    idx: number[] = [];
  SHAFTS.forEach(([top, foot, w, z, s], i) => {
    pos.push(
      top - w * 0.3,
      4.6,
      z - 0.6,
      top + w * 0.3,
      4.6,
      z - 0.6,
      foot - w,
      0,
      z,
      foot + w,
      0,
      z,
    );
    uv.push(0, 1, 1, 1, 0, 0, 1, 0);
    for (let j = 0; j < 4; j++) k.push(s + i * 10);
    idx.push(...[0, 2, 1, 1, 2, 3].map((v) => v + i * 4));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aK", new THREE.Float32BufferAttribute(k, 1));
  g.setIndex(idx);
  const m = new THREE.Mesh(
    g,
    glow(
      "attribute float aK; varying vec2 vUv; varying float vK; void main(){ vUv=uv; vK=aK; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      /* glsl */ `float id=floor(vK/10.), s=vK-id*10.;
      float side=smoothstep(0.,.45,vUv.x)*(1.-smoothstep(.55,1.,vUv.x));
      float along=smoothstep(0.,.35,vUv.y)*(1.-smoothstep(.7,1.,vUv.y));
      float shimmer=.25+.95*noise(vec2(vUv.x*3.+id*7.,uTime*.25+id));
      gl_FragColor=vec4(uSun*side*along*shimmer*s*.13,1.);`,
    ),
  );
  m.renderOrder = 4;
  m.frustumCulled = false;
  return m;
}

export const sunshine = () =>
  new THREE.Group().add(sun(34, false, DISC), sun(60, true, GLARE), shafts());
