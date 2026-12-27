import * as THREE from "three";
import type { Tint } from "./types";
import { Particles, Shape } from "./particles";
import { vfxGeometry, vfxTexture, type GeoName } from "./vfx";
import { TAU, clamp, forward, rand, smooth } from "./util";

/*
 * Every shape and texture here comes from the Blender kit in art/vfx. This file only animates
 * them: shaders sweep, scroll, tint and dissolve the kit's masks, so one mesh serves ten classes.
 *
 * Effects are drawn premultiplied. `uCover` says how much of the background they hide: at 0 they
 * are pure light (and bleach out over daylight grass), at 1 they are paint.
 */
type U = Record<string, THREE.IUniform>;

const VERTEX = /* glsl */ `
  attribute vec2 uv1; varying vec2 vUv,vW; varying vec3 vN,vV,vP; varying vec3 vW3; varying float vNear; uniform float uT;
  void main(){
    vUv=uv; vW=uv1; vec3 p=position; vec3 n=normal;
    MOVE
    vP=p; vec4 q=vec4(p,1.);
    #ifdef USE_INSTANCING
      q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
    #endif
    vec4 mv=modelViewMatrix*q; vN=normalize(normalMatrix*n); vV=normalize(-mv.xyz); vNear=-mv.z; vW3=(modelMatrix*q).xyz; gl_Position=projectionMatrix*mv;
  }`;
const HEAD = /* glsl */ `
  varying vec2 vUv,vW; varying vec3 vN,vV,vP; varying vec3 vW3; varying float vNear; uniform vec3 uCore,uMain,uDeep; uniform float uT,uA,uTime,uCover;
  uniform sampler2D tMap;
  float facing(){ return abs(dot(normalize(vN),normalize(vV))); }
  /** Heat to colour: deep at the cool edge, the class hue through the body, white only at the very top. */
  vec3 ramp(float h){ return mix(mix(uDeep,uMain,smoothstep(0.,.50,h)),uCore,smoothstep(.80,1.30,h)); }
  /** Anything between the camera and the hero fades, so big effects never wall off the view. */
  float clear(){ return smoothstep(1.6,5.2,vNear); }
  void paint(float heat,float a){ a=clamp(a*uA,0.,1.)*clear(); if(a<.003) discard; gl_FragColor=vec4(ramp(heat)*a,a*uCover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Pushes a colour away from grey, because the film curve pulls bright colours towards it. */
const vivid = (hex: number, k = 1.18) => {
  const c = new THREE.Color(hex),
    l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  return c.setRGB(
    Math.max(0, l + (c.r - l) * k),
    Math.max(0, l + (c.g - l) * k),
    Math.max(0, l + (c.b - l) * k),
  );
};

const glow = (
  t: Tint,
  map: THREE.Texture | null,
  body: string,
  o: { gain?: number; cover?: number; move?: string; more?: U } = {},
) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uCore: {
        value: new THREE.Color(t[0])
          .lerp(new THREE.Color(t[1]), 0.22)
          .multiplyScalar(1.35 * (o.gain ?? 1)),
      },
      uMain: { value: vivid(t[1]).multiplyScalar(0.95 * (o.gain ?? 1)) },
      uDeep: { value: vivid(t[2]).multiplyScalar(0.9) },
      uT: { value: 0 },
      uA: { value: 1 },
      uTime: { value: rand(50) },
      uCover: { value: o.cover ?? 0.85 },
      tMap: { value: map },
      ...o.more,
    },
    vertexShader: VERTEX.replace("MOVE", o.move ?? ""),
    fragmentShader: HEAD + body,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });

/** Sword arcs. Layers: 0 blade, 1 hot rim, 2 wisps, 3 flecks. The head races ahead, then the blade tears apart. */
const slashMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("blade"),
    /* glsl */ `
  void main(){
    float k=clamp(uT*2.1-vW.x,0.,1.), head=1.25*(1.-pow(1.-k,2.6)), d=head-vUv.x;
    float swept=smoothstep(0.,.05,d), lead=smoothstep(.34,0.,d), gone=smoothstep(.40,1.,uT);
    if(vW.y<.5){
      vec3 b=texture2D(tMap,vUv).rgb; float v=vUv.y;
      float keep=smoothstep(gone*1.25-.22,gone*1.25,b.b*.5+v*.35+vUv.x*.3);
      float heat=b.g*1.05+b.r*(.22+v*.36)+lead*.36-gone*.40;
      paint(heat,swept*keep*(b.g+mix(.30,1.,v)*(.42+.75*b.r)+lead*.35));
    } else if(vW.y<1.5) paint(1.30-gone*.5,swept*(1.-gone*gone)*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.5,vUv.y)*1.2);
    else if(vW.y<2.5) paint(.75+lead*.5,swept*sin(3.1416*vUv.y)*smoothstep(1.,.35,gone+vW.x)*.95);
    else paint(1.05,swept*smoothstep(1.,.55,uT+vW.x)*.95);
  }`,
    {
      cover: 0.8,
      gain: 1.1,
      move: "if(vW.y>2.5) p*=1.+uT*(.18+vW.x); else if(vW.y>1.5) p.xz*=1.+uT*.06;",
    },
  );

/** The floor part of a shockwave: streaks dragged outwards behind a bright front. */
const ringMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("energy"),
    /* glsl */ `
  void main(){
    vec2 p=vUv*2.-1.; float r=length(p), an=atan(p.y,p.x)/6.28318;
    float R=.10+.88*uT, w=mix(.34,.10,uT), n=texture2D(tMap,vec2(an*5.,r*.55-uT*.7)).r, g=texture2D(tMap,vec2(an*2.,r*.4)).g;
    float front=smoothstep(.035+.02*n,0.,abs(r-R)), tail=smoothstep(R-w,R,r)*step(r,R);
    paint(front*1.1+tail*n*.8,(front*(.5+n*.6)+tail*tail*n*(.35+g*.6))*(1.-uT*uT)*smoothstep(1.,.96,r));
  }`,
    { cover: 0.75 },
  );

/** The standing crown of a shockwave; dissolves from the lip down. */
const shockMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("energy"),
    /* glsl */ `
  void main(){
    vec3 e=texture2D(tMap,vec2(vUv.x*.5,vUv.y*.45-uT*.9+vW.y*.37)).rgb; float v=vUv.y;
    float keep=smoothstep(uT*1.2-.2,uT*1.2+.05,e.g*.55+(1.-v)*.55);
    paint((1.-v)*.65+e.r*.5-uT*.25,keep*smoothstep(0.,.12,v)*(.22+e.r*.95)*smoothstep(1.,.55,v+e.g*.2)*(1.-uT*uT));
  }`,
    { cover: 0.85 },
  );

/** Anime impact star. Spikes shoot out, then empty from the middle. */
const burstMaterial = (t: Tint) =>
  glow(
    t,
    null,
    /* glsl */ `
  void main(){ float y=vUv.y, gone=smoothstep(.25,1.,uT+vW.x*.2); paint(1.22-y*1.0-gone*.3,smoothstep(gone*1.15-.25,gone*1.15,y)*smoothstep(1.,.75,y)*(1.-gone*.5)); }`,
    {
      cover: 0.6,
      gain: 1.15,
      move: "float s=1.-pow(1.-min(1.,uT*2.6+.12),3.); p*=s*(1.+uT*.18);",
    },
  );

interface EnergyOpts {
  tile?: [number, number];
  scroll?: number;
  top?: number;
  loop?: number;
  cover?: number;
  gain?: number;
  soft?: number;
}
/**
 * Flowing energy for columns, beams, tornadoes and whirlpools. Layers 0 and 1 are sheets with fire
 * running along them; layer 2 is ribbons, lit by pulses (uLoop) or a single upward sweep.
 */
const energyMaterial = (t: Tint, o: EnergyOpts = {}) =>
  glow(
    t,
    vfxTexture("energy"),
    /* glsl */ `
  uniform vec2 uTile; uniform float uScroll,uTop,uLoop,uSoft;
  void main(){
    float v=vUv.y;
    if(vW.y>1.5){
      float w=uLoop>0.?fract(v*1.2-uTime*uLoop+vW.x):1.5*uT*1.4-v;
      float on=uLoop>0.?smoothstep(0.,.25,w)*smoothstep(1.,.55,w):smoothstep(0.,.12,w)*smoothstep(1.05,.35,w);
      paint(.34+on*.52,pow(sin(3.1416*clamp(vUv.x,0.,1.)),.8)*on*smoothstep(0.,.08,v)*smoothstep(1.,.85,v)); return;
    }
    float g=texture2D(tMap,vec2(vUv.x*uTile.x*.5+vW.x,v*uTile.y*.5-uTime*uScroll*.35)).g;
    vec2 q=vec2(vUv.x*uTile.x+vW.x*3.+(g-.5)*.16,v*uTile.y-uTime*uScroll);
    vec3 e=texture2D(tMap,q).rgb; float fi=texture2D(tMap,q*vec2(2.,1.4)+.37).r;
    float rag=(g-.5)*.22, body=uSoft<0.?smoothstep(0.,.30,vUv.x+rag)*smoothstep(1.,.70,vUv.x+rag):mix(1.,smoothstep(.02,.75,facing()),uSoft);
    float top=1.-smoothstep(1.-uTop,1.,v+(g-.5)*uTop*1.1);
    float heat=-.04+e.r*.74+fi*.22+vW.y*.26*body+(g-.45)*.60;
    paint(heat,body*top*smoothstep(0.,.03,v)*(.20+e.r*.74+fi*e.g*.5));
  }`,
    {
      cover: o.cover ?? 0.85,
      gain: o.gain,
      more: {
        uTile: { value: new THREE.Vector2(...(o.tile ?? [3, 1])) },
        uScroll: { value: o.scroll ?? 1.2 },
        uTop: { value: o.top ?? 0.5 },
        uLoop: { value: o.loop ?? 0 },
        uSoft: { value: o.soft ?? 0.85 },
      },
    },
  );

/** Petals at the mouth of a beam. */
const petalMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("energy"),
    /* glsl */ `
  void main(){ float r=vUv.y, n=texture2D(tMap,vec2(vUv.x*.7+vW.x,r*.6-uTime*1.8)).r, f=.5+.5*sin(uTime*34.+vW.x*40.);
    paint(1.2-r*1.1+n*.25,sin(3.1416*vUv.x)*smoothstep(1.,.2,r+f*.22)*(.35+n*.8)); }`,
    { cover: 0.75 },
  );

/** Hexagonal shield plates: bright seams, see-through middles, falling away at random. */
const domeMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("energy"),
    /* glsl */ `
  void main(){
    float f=pow(1.-facing(),1.8), seam=smoothstep(.16,.02,vUv.y), gone=smoothstep(.25,1.,uT), on=smoothstep(gone*1.2-.12,gone*1.2,vW.x*.75+.25*(1.-vW.y));
    float wave=smoothstep(.16,0.,abs(vW.y-uT*1.5)), lit=step(.82,fract(vW.x*7.13));
    paint(seam*.55+f*.55+wave*.6,on*(seam*(.35+f*.6)+f*.42+wave*.38+lit*.14+.03));
  }`,
    { cover: 0.45, move: "p*=1.+smoothstep(.3,1.,uT)*vW.x*.22;" },
  );

const discMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("energy"),
    /* glsl */ `
  void main(){
    if(vW.y>.5){ paint(1.4,1.); return; }
    float v=vUv.y, a=vUv.x*.5+v*.35; float n=texture2D(tMap,vec2(v*1.1,a-uTime*.75)).r, g=texture2D(tMap,vec2(v*.6+.3,a*.5-uTime*.4)).g;
    paint((1.-v)*.72+n*.35,pow(1.-v,1.1)*(.12+n*.95+g*.2)*smoothstep(0.,.06,v));
  }`,
    { cover: 0.9 },
  );

/** Lightning: redrawn at random, so it flickers instead of fading. */
const boltMaterial = (t: Tint) =>
  glow(
    t,
    null,
    /* glsl */ `
  void main(){ paint(vW.y>1.?.8:1.4,step(vUv.y,uT*9.)*(1.-smoothstep(.45,1.,uT))*(.6+.4*step(.4,fract(uTime*23.)))); }`,
    { cover: 0.2, gain: 1.6 },
  );

/** Ice and crystal: flat facets, dark roots, tips that catch the light. */
const crystalMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("energy"),
    /* glsl */ `
  void main(){
    vec3 n=normalize(cross(dFdx(vW3),dFdy(vW3))); float f=pow(1.-abs(dot(n,normalize(vV))),2.), l=clamp(dot(n,normalize(vec3(.45,.75,.5))),0.,1.), side=clamp(dot(n,normalize(vec3(-.8,.1,.4))),0.,1.);
    float vein=texture2D(tMap,vP.xy*.5+vW.x).b, cloud=texture2D(tMap,vP.xz*.4+vP.y*.3+vW.x).g, y=clamp(vP.y,0.,1.);
    paint(.04+y*y*.40+l*.42+side*.14+f*.28+vein*.16*(1.-y)+(cloud-.5)*.2+smoothstep(.93,1.,y)*.35,.60+y*.2+f*.3+l*.1);
  }`,
    { cover: 1 },
  );

/** Magic circle. Outer letters and inner star turn separately; uT draws the ring like a pen. */
const runeMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("rune"),
    /* glsl */ `
  uniform float uSpin; vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
  void main(){
    vec2 p=vUv-.5; float r=length(p)*2., an=fract(atan(p.y,p.x)/6.28318+.25), pen=smoothstep(an-.02,an,uT*8.);
    float o=texture2D(tMap,rot(p,uTime*uSpin)+.5).r, grow=.35+.65*smoothstep(0.,.12,uT); vec2 q=rot(p/grow,-uTime*uSpin*1.7);
    float i=max(abs(q.x),abs(q.y))<.5?texture2D(tMap,q+.5).g:0.; float b=texture2D(tMap,rot(p,uTime*uSpin)+.5).b*step(.34,r*.5)+texture2D(tMap,q+.5).b*step(r*.5,.34);
    float line=max(o*pen,i*smoothstep(.02,.10,uT)), beat=.8+.2*sin(uTime*7.);
    paint(line*1.0+b*.28,(line*.95+b*.42*beat*pen)*step(r,1.));
  }`,
    { cover: 0.35, more: { uSpin: { value: 0 } } },
  );

/** Broken ground: glowing gaps over real shadow, so it still reads once the glow is gone. */
const crackMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("crack"),
    /* glsl */ `
  void main(){
    vec3 m=texture2D(tMap,vUv).rgb; float r=length(vUv*2.-1.), open=smoothstep(r-.12,r+.04,uT*14.), cool=1.-smoothstep(.08,.75,uT), last=1.-smoothstep(.7,1.,uT);
    float g=m.r*cool, a=clamp(g+m.b*cool*.55,0.,1.)*open, dark=clamp(m.g*.75+m.r*.8,0.,1.)*open*last*(1.-a*.6);
    gl_FragColor=vec4(ramp(m.r*1.0*cool+m.b*.25)*a*uA,clamp(dark*.85+a*.4,0.,1.)*uA);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
  );

/** Danger marks. uT fills the circle from the middle, or runs down the lane. */
const DANGER: Tint = [0xffe0b0, 0xff3420, 0x8a0c08];
const warnMaterial = (lane: boolean) =>
  glow(
    DANGER,
    vfxTexture("warn"),
    /* glsl */ `
  uniform float uLane;
  void main(){
    float r, art, inside;
    if(uLane>.5){ r=vUv.y; art=texture2D(tMap,vec2(vUv.x,vUv.y*5.-uTime*1.6)).g; inside=1.; }
    else { vec2 p=vUv*2.-1.; r=length(p); inside=step(r,.97); art=texture2D(tMap,vUv).r; }
    float hatch=texture2D(tMap,vUv*vec2(1.,mix(1.,4.,uLane))+uTime*.12).b, full=step(r,uT), edge=smoothstep(.07,0.,abs(r-uT))*inside;
    paint(art*.62+edge*.8+full*.1+.22,art*.95+inside*(.12+full*(.16+hatch*.22))+edge*.8);
  }`,
    { cover: 0.8, gain: 1.2, more: { uLane: { value: lane ? 1 : 0 } } },
  );

/** A skinned mesh frozen in its current pose, so a ghost keeps the pose rather than the T-pose. */
function posed(o: THREE.SkinnedMesh, keep: THREE.BufferGeometry[]) {
  const src = o.geometry.attributes.position,
    n = src.count,
    a = new Float32Array(n * 3),
    v = new THREE.Vector3();
  for (let i = 0; i < n; i++)
    o.applyBoneTransform(i, v.fromBufferAttribute(src, i)).toArray(a, i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(a, 3));
  if (o.geometry.index) g.setIndex(o.geometry.index);
  g.computeVertexNormals();
  keep.push(g);
  return g;
}
const ghostMaterial = (t: Tint) =>
  glow(
    t,
    null,
    /* glsl */ `
  void main(){ float f=pow(1.-facing(),1.5); paint(.3+f*.8,.2+f*.8); }`,
    { cover: 0.35 },
  );

/** Simple ground quads; the art on them is all in the Blender textures. */
const withLayer = (g: THREE.BufferGeometry) =>
  g.setAttribute(
    "uv1",
    new THREE.BufferAttribute(
      new Float32Array(g.attributes.position.count * 2),
      2,
    ),
  );
const PLANE = withLayer(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
const LANE = withLayer(
  new THREE.PlaneGeometry(1, 1, 1, 8)
    .rotateX(-Math.PI / 2)
    .translate(0, 0, -0.5)
    .rotateY(Math.PI),
);

export interface Live {
  obj: THREE.Object3D;
  t: number;
  life: number;
  tick: (k: number, dt: number) => void;
  mats: { dispose(): void }[];
}
export interface SlashOpts {
  r?: number;
  tilt?: number;
  pitch?: number;
  dur?: number;
  flip?: boolean;
  whirl?: boolean;
  y?: number;
}

/** Shared shapes of the Saint Cross: the upright and the crossbar (metres). */
/**
 * The Saint Cross: an ornate holy cross, a white blade-shaped upright in a gold rim, pointed at both ends so its top
 * mirrors its bottom, with a flared gold crossbar at the middle, gold bands, a gold medallion with a blue gem at the
 * crossing and red gems at the bar ends. Built once; centred on its crossing, 8 m tip to tip.
 */
type CrossPart = {
  g: THREE.BufferGeometry;
  mat: "white" | "gold" | "blue" | "red";
  at: [number, number, number];
};
let crossParts: CrossPart[] | null = null;
function crossGeometry() {
  if (crossParts) return crossParts;
  const extrude = (pts: [number, number][], depth: number, bevel: number) => {
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    }).translate(0, 0, -depth / 2);
  };
  const blade = (w: number, tip: number, shoulder: number) =>
    [
      [0, -tip],
      [w, -shoulder],
      [w, shoulder],
      [0, tip],
      [-w, shoulder],
      [-w, -shoulder],
    ] as [number, number][];
  const flare = (k: number) => {
    const h: [number, number][] = [
      [0, 0.3],
      [1.35, 0.2],
      [1.95, 0.56],
      [1.95, -0.56],
      [1.35, -0.2],
      [0, -0.3],
    ];
    const r = h.map(([x, y]) => [x * k, y * k] as [number, number]);
    return [
      ...r,
      ...r
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y] as [number, number]),
    ].reverse();
  };
  const gem = (r: number) =>
    new THREE.OctahedronGeometry(r, 0).scale(1, 1.3, 0.55);
  const parts: CrossPart[] = [
    {
      g: extrude(blade(0.46, 4.15, 2.55), 0.2, 0.05),
      mat: "gold",
      at: [0, 0, 0],
    }, // the gold rim
    {
      g: extrude(blade(0.34, 3.85, 2.45), 0.32, 0.05),
      mat: "white",
      at: [0, 0, 0],
    }, // the white blade
    { g: new THREE.BoxGeometry(0.05, 6.6, 0.44), mat: "gold", at: [0, 0, 0] }, // the ridge down its middle
    { g: extrude(flare(1), 0.4, 0.05), mat: "gold", at: [0, 0, 0] }, // the crossbar
    {
      g: extrude(
        flare(0.78).map(([x, y]) => [x, y * 0.7]),
        0.5,
        0.03,
      ),
      mat: "white",
      at: [0, 0, 0],
    },
    {
      g: new THREE.CylinderGeometry(0.52, 0.52, 0.56, 24).rotateX(Math.PI / 2),
      mat: "gold",
      at: [0, 0, 0],
    }, // the medallion
    {
      g: new THREE.TorusGeometry(0.5, 0.07, 8, 28),
      mat: "gold",
      at: [0, 0, 0.3],
    },
    {
      g: new THREE.TorusGeometry(0.5, 0.07, 8, 28),
      mat: "gold",
      at: [0, 0, -0.3],
    },
    { g: gem(0.3), mat: "blue", at: [0, 0, 0.3] },
    { g: gem(0.3), mat: "blue", at: [0, 0, -0.3] },
  ];
  for (const x of [-1.72, 1.72])
    for (const z of [0.24, -0.24])
      parts.push({ g: gem(0.14), mat: "red", at: [x, 0, z] });
  for (const y of [-1.05, -1.3, 1.05, 1.3])
    parts.push({
      g: new THREE.BoxGeometry(0.98, 0.12, 0.46),
      mat: "gold",
      at: [0, y, 0],
    }); // bands, mirrored
  for (const y of [-2.2, 2.2])
    parts.push(
      { g: gem(0.12), mat: "blue", at: [0, y, 0.2] },
      { g: gem(0.12), mat: "blue", at: [0, y, -0.2] },
    );
  return (crossParts = parts);
}

export class Fx {
  readonly root = new THREE.Group();
  readonly dust = new Particles(1400, false);
  readonly fire = new Particles(160, false, 6);
  readonly glow = new Particles(5200, true);
  /** The view, so flat signs can face it (set by the game). */
  camera?: THREE.Camera;
  /** Colour of broken ground, set per arena. */
  readonly earth = new THREE.Color(0x6a5a48);
  private readonly live: Live[] = [];
  private readonly lights: {
    l: THREE.PointLight;
    t: number;
    life: number;
    power: number;
  }[] = [];
  private readonly beamGeo = vfxGeometry("column")
    .clone()
    .rotateX(Math.PI / 2);
  private readonly beamRibbons = vfxGeometry("ribbons")
    .clone()
    .rotateX(Math.PI / 2);
  private readonly c = new THREE.Color();
  private readonly v = new THREE.Vector3();
  private readonly d = new THREE.Object3D();

  constructor() {
    this.root.add(this.dust.mesh, this.fire.mesh, this.glow.mesh);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 24, 1.4);
      this.root.add(l);
      this.lights.push({ l, t: 1, life: 1, power: 0 });
    }
    // Tiny permanent copies keep every shader compiled, so the first cast doesn't hitch.
    const t: Tint = [0xffffff, 0xffffff, 0xffffff],
      keep = new THREE.Group();
    keep.position.y = -20;
    keep.scale.setScalar(0.001);
    for (const make of [
      slashMaterial,
      ringMaterial,
      shockMaterial,
      burstMaterial,
      energyMaterial,
      petalMaterial,
      domeMaterial,
      discMaterial,
      boltMaterial,
      crystalMaterial,
      runeMaterial,
      crackMaterial,
      ghostMaterial,
      () => warnMaterial(true),
    ]) {
      const q = new THREE.Mesh(PLANE, make(t));
      q.frustumCulled = false;
      keep.add(q);
    }
    const stone = new THREE.InstancedMesh(
      vfxGeometry("chunk_0"),
      this.solid(0xffffff),
      1,
    );
    stone.setMatrixAt(0, new THREE.Matrix4());
    stone.frustumCulled = false;
    stone.castShadow = true;
    keep.add(stone);
    this.root.add(keep);
  }

  private solid(color: THREE.ColorRepresentation) {
    const m = new THREE.MeshStandardMaterial({
      color,
      vertexColors: true,
      roughness: 0.95,
      flatShading: true,
    });
    // Stone between the camera and the hero thins out to a screen-door pattern.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
      { float near=smoothstep(1.4,4.6,vViewPosition.z), d=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(near<d) discard; }`,
      );
    };
    m.customProgramCacheKey = () => "fx-stone";
    return m;
  }

  /** Registers an object that animates over `life` seconds and then disposes of itself. */
  add(
    obj: THREE.Object3D,
    life: number,
    tick: Live["tick"],
    mats: Live["mats"] = [],
  ) {
    this.root.add(obj);
    const l: Live = { obj, t: 0, life, tick, mats };
    this.live.push(l);
    tick(0, 0);
    return l;
  }
  private meshFx(
    geo: THREE.BufferGeometry,
    mat: THREE.ShaderMaterial,
    life: number,
    tick: (k: number, m: THREE.Mesh, u: U, dt: number) => void,
    order = 4,
  ) {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = order;
    this.add(
      m,
      life,
      (k, dt) => {
        mat.uniforms.uT.value = k;
        mat.uniforms.uTime.value += dt;
        tick(k, m, mat.uniforms, dt);
      },
      [mat],
    );
    return m;
  }
  /** Draws `n` copies spread over several kit variants, with one draw call each. */
  private scatter(
    names: GeoName[],
    n: number,
    mat: THREE.Material,
    shadow = true,
  ) {
    const g = new THREE.Group(),
      per = Math.ceil(n / names.length);
    const sets = names.map((name) => {
      const m = new THREE.InstancedMesh(vfxGeometry(name), mat, per);
      m.frustumCulled = false;
      m.castShadow = shadow;
      m.count = 0;
      g.add(m);
      return m;
    });
    const set = (i: number, place: (o: THREE.Object3D) => void) => {
      const m = sets[i % sets.length],
        j = Math.floor(i / sets.length);
      this.d.rotation.set(0, 0, 0);
      place(this.d);
      this.d.updateMatrix();
      m.setMatrixAt(j, this.d.matrix);
      m.count = Math.max(m.count, j + 1);
      m.instanceMatrix.needsUpdate = true;
    };
    return { g, set };
  }

  update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i];
      l.t += dt;
      l.tick(Math.min(1, l.t / l.life), dt);
      if (l.t >= l.life) {
        this.drop(l);
        this.live.splice(i, 1);
      }
    }
    for (const s of this.lights) {
      s.t += dt;
      s.l.intensity = s.power * Math.max(0, 1 - s.t / s.life) ** 2;
    }
    this.dust.update(dt);
    this.fire.update(dt);
    this.glow.update(dt);
  }
  private drop(l: Live) {
    this.root.remove(l.obj);
    l.mats.forEach((m) => m.dispose());
    l.obj.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
  }

  /** keep: one effect to leave as it is. */
  clear(keep?: Live) {
    const kept = this.live.filter((l) => l === keep);
    for (const l of this.live) if (l !== keep) this.drop(l);
    this.live.length = 0;
    this.live.push(...kept);
    this.dust.clear();
    this.fire.clear();
    this.glow.clear();
    for (const s of this.lights) s.power = 0;
  }

  light(p: THREE.Vector3, color: number, power = 60, life = 0.35) {
    const s = this.lights.reduce((a, b) =>
      a.l.intensity <= b.l.intensity ? a : b,
    );
    s.l.position.copy(p).y += 1.4;
    s.l.color.set(color);
    s.t = 0;
    s.life = life;
    s.power = power;
  }

  // ---- meshes --------------------------------------------------------------

  slash(p: THREE.Vector3, yaw: number, t: Tint, o: SlashOpts = {}) {
    const r = o.r ?? 3,
      pos = p.clone();
    pos.y += o.y ?? 0.95;
    const turn = rand(TAU);
    this.meshFx(
      vfxGeometry(o.whirl ? "whirl" : r > 3.3 ? "slash_heavy" : "slash"),
      slashMaterial(t),
      (o.dur ?? 0.3) * 1.35,
      (k, m) => {
        m.position.copy(pos);
        m.rotation.set(o.pitch ?? 0, yaw, o.tilt ?? 0, "YXZ");
        if (o.whirl) m.rotateY(turn + k * 2.4);
        const s = r * (0.84 + 0.2 * (1 - (1 - k) ** 2));
        m.scale.set(o.flip ? -s : s, s, s);
      },
      5,
    );
  }

  ring(p: THREE.Vector3, r: number, t: Tint, life = 0.5, y = 0.07) {
    const out = (k: number) => 1 - (1 - k) ** 2.6,
      spin = rand(TAU);
    this.meshFx(PLANE, ringMaterial(t), life, (k, m, u) => {
      m.position.set(p.x, p.y + y, p.z);
      m.scale.setScalar(r * 2);
      u.uT.value = out(k);
    });
    this.meshFx(vfxGeometry("shock"), shockMaterial(t), life, (k, m) => {
      const s = r * (0.14 + 0.86 * out(k));
      m.position.set(p.x, p.y + y - 0.04, p.z);
      m.rotation.y = spin + k * 0.5;
      m.scale.set(
        s,
        Math.min(1.9, r * 0.62) * smooth(-0.1, 0.2, k) * (1 - k * 0.45),
        s,
      );
    });
  }

  /** The star of spikes behind every heavy hit. */
  burst(p: THREE.Vector3, r: number, t: Tint, life = 0.28) {
    const a = rand(TAU),
      b = rand(TAU);
    this.meshFx(
      vfxGeometry("burst"),
      burstMaterial(t),
      life,
      (_k, m) => {
        m.position.copy(p);
        m.rotation.set(a, b, 0);
        m.scale.setScalar(r);
      },
      5,
    );
  }

  dome(p: THREE.Vector3, r: number, t: Tint, life = 0.5) {
    const a = rand(TAU);
    this.meshFx(vfxGeometry("dome"), domeMaterial(t), life * 1.25, (k, m) => {
      m.position.copy(p);
      m.rotation.y = a + k * 0.4;
      m.scale.setScalar(
        r * (0.2 + 0.8 * (1 - (1 - Math.min(1, k * 1.5)) ** 3)),
      );
    });
  }

  pillar(p: THREE.Vector3, r: number, h: number, t: Tint, life = 0.6) {
    const a = rand(TAU),
      wide = (k: number) =>
        k < 0.12 ? k / 0.12 : 1 - smooth(0.45, 1, k) * 0.8;
    this.meshFx(
      vfxGeometry("column"),
      energyMaterial(t, {
        tile: [3, Math.max(1, h / 7)],
        scroll: 2.6,
        top: 0.65,
        gain: 1.05,
      }),
      life,
      (k, m, u) => {
        const w = r * 0.8 * wide(k) + 0.001;
        m.position.set(p.x, 0, p.z);
        m.rotation.y = a + k * 1.6;
        m.scale.set(w, h * smooth(-0.05, 0.16, k), w);
        u.uA.value = 1 - smooth(0.55, 1, k);
      },
    );
    this.meshFx(
      vfxGeometry("ribbons"),
      energyMaterial(t, { cover: 0.7 }),
      life,
      (k, m) => {
        const w = r * (0.85 + k * 0.5);
        m.position.set(p.x, 0, p.z);
        m.rotation.y = -a + k * 2.6;
        m.scale.set(w, h * 0.82, w);
      },
      5,
    );
  }

  /** Forked lightning down to `p`. */
  bolt(p: THREE.Vector3, h: number, t: Tint, spread = 0.6, life = 0.22) {
    const name = (["bolt_0", "bolt_1", "bolt_2"] as const)[
        (Math.random() * 3) | 0
      ],
      x = rand(-spread, spread),
      z = rand(-spread, spread),
      a = rand(TAU),
      w = h * rand(0.75, 1.1);
    this.meshFx(
      vfxGeometry(name),
      boltMaterial(t),
      life,
      (_k, m) => {
        m.position.set(p.x + x, p.y, p.z + z);
        m.rotation.y = a;
        m.scale.set(w, h, w);
      },
      5,
    );
  }

  /** Glowing streak left on the floor by a dash. */
  trail(
    a: THREE.Vector3,
    yaw: number,
    len: number,
    w: number,
    t: Tint,
    life = 0.9,
  ) {
    this.meshFx(
      LANE,
      energyMaterial(t, {
        tile: [0.8, Math.max(0.6, len / 7)],
        scroll: -0.5,
        top: 0.35,
        soft: -1,
      }),
      life,
      (k, m, u) => {
        m.position.set(a.x, 0.08, a.z);
        m.rotation.y = yaw;
        m.scale.set(
          w * (1 - k * 0.7),
          1,
          Math.max(0.01, len * smooth(0, 0.22, k)),
        );
        u.uA.value = 1.25 * (1 - k) ** 1.2;
      },
    );
  }

  /** Beam that follows `aim` each frame; aim returns origin and yaw. */
  /** Returns a function that fades the beam out at once (for a channel let go early). */
  beam(
    aim: () => { p: THREE.Vector3; yaw: number },
    r: number,
    len: number,
    t: Tint,
    dur: number,
  ) {
    const from = this.live.length;
    const on = (k: number) =>
      smooth(0, 0.06, k) * (1 - smooth(0.88, 1, k)) + 0.001;
    let spin = 0;
    const follow = (m: THREE.Mesh, dt: number, rate: number) => {
      const a = aim();
      m.position.copy(a.p);
      m.rotation.set(0, a.yaw, 0, "YXZ");
      spin += dt * rate;
      m.rotateZ(spin);
    };
    this.meshFx(
      this.beamGeo,
      energyMaterial(t, {
        tile: [3, len / 8],
        scroll: 3.4,
        top: 0.1,
        gain: 1.05,
        cover: 0.9,
      }),
      dur,
      (k, m, _u, dt) => {
        follow(m, dt, 3);
        const w = r * 0.78 * on(k) * (1 + Math.sin(k * 130) * 0.07);
        m.scale.set(w, w, len * smooth(0, 0.08, k) + 0.01);
      },
    );
    this.meshFx(
      this.beamRibbons,
      energyMaterial(t, { loop: 2.2, cover: 0.7 }),
      dur,
      (k, m, _u, dt) => {
        follow(m, dt, -2);
        const w = r * 1.05 * on(k);
        m.scale.set(w, w, len * 0.5 * smooth(0, 0.1, k) + 0.01);
      },
      5,
    );
    this.meshFx(
      vfxGeometry("muzzle"),
      petalMaterial(t),
      dur,
      (k, m, _u, dt) => {
        follow(m, dt, 1.5);
        m.scale.setScalar(r * 1.35 * on(k) * (1 + Math.sin(k * 90) * 0.08));
      },
      5,
    );
    const mine = this.live.slice(from);
    return () => {
      for (const l of mine) if (l.life - l.t > 0.15) l.life = (l.t + 0.15) / 1;
    };
  }

  vortex(p: THREE.Vector3, r: number, t: Tint, dur: number) {
    const size = (k: number) =>
        smooth(0, 0.18, k) * (1 - smooth(0.9, 1, k)) + 0.001,
      up = 1.7;
    this.meshFx(
      vfxGeometry("vortex"),
      energyMaterial(t, {
        tile: [1, 1.2],
        scroll: 1.5,
        top: 0.06,
        loop: 1.6,
        soft: 0.25,
        cover: 0.9,
      }),
      dur,
      (k, m) => {
        const s = size(k);
        m.position.set(p.x, 0.06, p.z);
        m.rotation.y = -k * dur * 4.6;
        m.scale.set(r * s, (up / 0.323) * s, r * s);
      },
    );
    this.meshFx(
      vfxGeometry("disc"),
      discMaterial(t),
      dur,
      (k, m) => {
        m.position.set(p.x, up, p.z);
        m.rotation.set(0.42, 0, 0.22);
        m.scale.setScalar(2.5 * size(k) * (1 + Math.sin(k * 50) * 0.03));
      },
      5,
    );
    const core = new THREE.MeshBasicMaterial({
        color: new THREE.Color(t[2]).multiplyScalar(0.05),
        fog: false,
      }),
      ball = new THREE.Mesh(vfxGeometry("core"), core);
    this.add(
      ball,
      dur,
      (k) => {
        ball.position.set(p.x, up, p.z);
        ball.scale.setScalar(1.55 * size(k));
      },
      [core],
    );
    const rocks = this.orbit(16);
    let age = 0;
    this.add(
      rocks.g,
      dur,
      (k, dt) => {
        // loose stones spiral in and are swallowed
        age += dt;
        const s = size(k);
        for (let i = 0; i < 16; i++) {
          const q = (age * 0.75 + i * 0.213) % 1,
            d = r * 0.95 * (1 - q) ** 0.8,
            a = i * 2.4 - age * (3 + q * 9);
          rocks.set(i, (o) => {
            o.position.set(
              p.x + Math.cos(a) * d,
              up * q ** 2.2 + 0.1,
              p.z + Math.sin(a) * d,
            );
            o.rotation.set(a * 2, a, q * 9);
            o.scale.setScalar(
              (0.16 + 0.2 * ((i * 0.37) % 1)) * s * (1 - q * 0.8),
            );
          });
        }
      },
      [rocks.mat],
    );
  }

  private orbit(n: number) {
    const mat = this.solid(this.earth);
    return {
      mat,
      ...this.scatter(
        ["chunk_0", "chunk_1", "chunk_2", "chunk_3"],
        n,
        mat,
        false,
      ),
    };
  }

  tornado(at: () => THREE.Vector3, r: number, h: number, t: Tint, dur: number) {
    const size = (k: number) =>
      smooth(0, 0.14, k) * (1 - smooth(0.82, 1, k)) + 0.001;
    let a = 0;
    this.meshFx(
      vfxGeometry("tornado"),
      energyMaterial(t, {
        tile: [1.2, 1.1],
        scroll: 0.9,
        top: 0.22,
        loop: 1.1,
        soft: 0.45,
        cover: 0.85,
      }),
      dur,
      (k, m, _u, dt) => {
        a -= dt * 9;
        const e = size(k);
        m.position.copy(at());
        m.rotation.y = a;
        m.scale.set(r * 1.15 * e, h * e, r * 1.15 * e);
      },
    );
    const rocks = this.orbit(18);
    let age = 0;
    this.add(
      rocks.g,
      dur,
      (k, dt) => {
        age += dt;
        const p = at(),
          e = size(k);
        for (let i = 0; i < 18; i++) {
          const q = (age * 0.45 + i * 0.137) % 1,
            b = i * 2.1 - age * (9 - q * 3),
            d = r * (0.45 + 0.95 * q ** 1.3) * e;
          rocks.set(i, (o) => {
            o.position.set(
              p.x + Math.cos(b) * d,
              0.2 + q * h * 0.95,
              p.z + Math.sin(b) * d,
            );
            o.rotation.set(b, b * 1.7, i);
            o.scale.setScalar(
              (0.16 + 0.26 * ((i * 0.37) % 1)) * e * (1 - smooth(0.8, 1, q)),
            );
          });
        }
      },
      [rocks.mat],
    );
  }

  /**
   * A gymnast's ribbon drawn by a moving point: at() is read every frame for dur seconds (null: nothing to add), and what
   * it traced hangs in the air for a moment, fluttering and thinning toward its tail. phase sets two ribbons apart.
   */
  ribbon(
    at: () => THREE.Vector3 | null,
    t: Tint,
    dur: number,
    phase = 0,
    keep = 0.4,
  ) {
    const MAX = 64,
      SUB = 4,
      n = (MAX - 1) * SUB + 1,
      geo = new THREE.BufferGeometry(),
      pos = new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3),
      index: number[] = [];
    // two strips crossed, so that it shows from any side
    for (let i = 0; i < n - 1; i++)
      for (const o of [0, 2]) {
        const a = i * 4 + o;
        index.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
      }
    geo.setAttribute("position", pos);
    geo.setIndex(index);
    geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({
        color: t[1],
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
      m = new THREE.Mesh(geo, mat),
      seen: { p: THREE.Vector3; t: number }[] = [],
      curve = new THREE.CatmullRomCurve3([], false, "centripetal"),
      p = new THREE.Vector3(),
      way = new THREE.Vector3(),
      a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      v = new THREE.Vector3();
    let age = 0;
    m.userData.noGhost = true;
    m.frustumCulled = false;
    this.add(
      m,
      dur + keep,
      (_k, dt) => {
        age += dt;
        const now = age < dur ? at() : null;
        if (now) seen.push({ p: now.clone(), t: age });
        while (seen.length > MAX || (seen.length && age - seen[0].t > keep))
          seen.shift();
        if (seen.length < 2) {
          geo.setDrawRange(0, 0);
          return;
        }
        curve.points = seen.map((q) => q.p);
        const count = (seen.length - 1) * SUB + 1;
        for (let i = 0; i < count; i++) {
          const k = i / (count - 1); // 0 the tail, 1 the foot
          curve.getPoint(k, p);
          curve.getTangent(k, way);
          a.set(way.z, 0, -way.x);
          if (a.lengthSq() < 1e-4) a.set(1, 0, 0);
          a.normalize();
          b.crossVectors(way, a).normalize();
          const wave = Math.sin(age * 18 - k * 22 + phase) * 0.12 * (1 - k),
            w = 0.05 * Math.min(1, k * 2.5);
          p.addScaledVector(a, wave);
          [a, b].forEach((side, s) => {
            v.copy(p).addScaledVector(side, w);
            pos.setXYZ(i * 4 + s * 2, v.x, v.y, v.z);
            v.copy(p).addScaledVector(side, -w);
            pos.setXYZ(i * 4 + s * 2 + 1, v.x, v.y, v.z);
          });
        }
        pos.needsUpdate = true;
        geo.setDrawRange(0, (count - 1) * 12);
      },
      [mat, geo],
    );
  }

  decal(
    kind: "crack" | "rune",
    p: THREE.Vector3,
    r: number,
    color: number,
    life: number,
    spin = 0,
  ) {
    const c = new THREE.Color(color),
      t: Tint = [
        c.clone().lerp(new THREE.Color(0xffffff), 0.45).getHex(),
        color,
        c.clone().multiplyScalar(0.35).getHex(),
      ],
      a = rand(TAU);
    this.meshFx(
      PLANE,
      kind === "crack" ? crackMaterial(t) : runeMaterial(t),
      life,
      (k, m, u) => {
        m.position.set(p.x, kind === "crack" ? 0.05 : 0.06, p.z);
        m.rotation.y = a;
        m.scale.setScalar(r * 2.15);
        if (kind === "rune") {
          u.uSpin.value = spin;
          u.uA.value = 1 - smooth(0.72, 1, k);
        }
      },
      3,
    );
  }

  warn(p: THREE.Vector3, r: number, dur: number) {
    this.meshFx(
      PLANE,
      warnMaterial(false),
      dur,
      (_k, m) => {
        m.position.set(p.x, 0.09, p.z);
        m.scale.setScalar(r * 2);
      },
      3,
    );
  }
  warnLane(p: THREE.Vector3, yaw: number, w: number, len: number, dur: number) {
    this.meshFx(
      LANE,
      warnMaterial(true),
      dur,
      (_k, m) => {
        m.position.set(p.x, 0.09, p.z);
        m.rotation.y = yaw;
        m.scale.set(w, 1, len);
      },
      3,
    );
  }

  /** Crystals or boulders punching up out of the ground. Rock also heaves up a ring of broken slabs. */
  /** size scales each spike (1: full size). */
  spikes(
    p: THREE.Vector3,
    r: number,
    n: number,
    t: Tint,
    rocky = false,
    size = 1,
  ) {
    const mat: THREE.Material = rocky
      ? this.solid(this.earth)
      : crystalMaterial(t);
    if (!rocky) mat.depthWrite = true;
    const set = this.scatter(
      rocky
        ? ["rock_0", "rock_1", "rock_2"]
        : ["crystal_0", "crystal_1", "crystal_2"],
      n,
      mat,
    );
    set.g.position.set(p.x, 0, p.z);
    const items = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU + rand(0.4),
        d = r * rand(0.5, 0.97),
        lean = rand(0.25, 0.62);
      return {
        x: Math.sin(a) * d,
        z: Math.cos(a) * d,
        rx: Math.cos(a) * lean,
        rz: -Math.sin(a) * lean,
        ry: rand(TAU),
        s: rand(0.8, 2.2) * (rocky ? 0.85 : 0.95) * size,
        d: (d / r) * 0.12,
      };
    });
    const life = rocky ? 1.5 : 1.2;
    this.add(
      set.g,
      life,
      (k, dt) => {
        if (mat instanceof THREE.ShaderMaterial) {
          mat.uniforms.uT.value = k;
          mat.uniforms.uTime.value += dt;
        }
        items.forEach((it, i) => {
          const up = smooth(it.d, it.d + 0.08, k),
            e =
              up *
                (1 + 0.18 * Math.sin(Math.min(1, (k - it.d) / 0.2) * Math.PI)) *
                (1 - smooth(0.76, 1, k)) +
              0.001;
          set.set(i, (o) => {
            o.position.set(it.x, 0, it.z);
            o.rotation.set(it.rx, it.ry, it.rz);
            o.scale.set(e * it.s * 0.95, e * it.s * 1.35, e * it.s * 0.95);
          });
        });
      },
      [mat],
    );
    if (!rocky) return;
    const slab = this.solid(this.earth),
      m = new THREE.Mesh(vfxGeometry("crater"), slab),
      s = r * 0.8;
    m.castShadow = m.receiveShadow = true;
    m.rotation.y = rand(TAU);
    this.add(
      m,
      life + 0.8,
      (k) => {
        const e = smooth(0, 0.06, k) * (1 - smooth(0.78, 1, k));
        m.position.set(p.x, -0.5 * (1 - e), p.z);
        m.scale.set(
          s * (0.8 + 0.2 * smooth(0, 0.1, k)),
          Math.min(3, s * 0.75) * (e + 0.001),
          s * (0.8 + 0.2 * smooth(0, 0.1, k)),
        );
      },
      [slab],
    );
  }

  /** Tumbling chunks of ground. */
  debris(p: THREE.Vector3, n: number, power: number, color?: number) {
    const mat = this.solid(color ?? this.earth),
      set = this.scatter(["chunk_0", "chunk_1", "chunk_2", "chunk_3"], n, mat);
    const items = Array.from({ length: n }, () => {
      const a = rand(TAU),
        s = power * rand(0.3, 1);
      return {
        p: new THREE.Vector3(
          p.x + Math.sin(a) * 0.8,
          0.2,
          p.z + Math.cos(a) * 0.8,
        ),
        v: new THREE.Vector3(
          Math.sin(a) * s * 0.6,
          power * rand(0.6, 1.3),
          Math.cos(a) * s * 0.6,
        ),
        s: rand(0.18, 0.72),
        r: rand(TAU),
        w: rand(-9, 9),
      };
    });
    this.add(
      set.g,
      1.6,
      (k, dt) => {
        const e = 1 - smooth(0.78, 1, k);
        items.forEach((it, i) => {
          it.v.y -= 24 * dt;
          it.p.addScaledVector(it.v, dt);
          it.r += it.w * dt;
          if (it.p.y < 0.12) {
            it.p.y = 0.12;
            if (it.v.y < -6) this.puff(it.p, 1, 0.9, undefined, 0.6, 0.3);
            it.v.multiplyScalar(0.4);
            it.v.y = Math.abs(it.v.y);
            it.w *= 0.5;
          }
          set.set(i, (o) => {
            o.position.copy(it.p);
            o.rotation.set(it.r, i, it.r * 0.7);
            o.scale.setScalar(it.s * e + 0.001);
          });
        });
      },
      [mat],
    );
  }

  /** Frozen silhouette of a character. */
  ghost(source: THREE.Object3D, t: Tint, life = 0.45) {
    const mat = ghostMaterial(t),
      g = new THREE.Group(),
      geos: THREE.BufferGeometry[] = [];
    source.updateWorldMatrix(true, true);
    source.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.userData.noGhost || !o.visible)
        return;
      const m = new THREE.Mesh(
        o instanceof THREE.SkinnedMesh ? posed(o, geos) : o.geometry,
        mat,
      );
      m.matrixAutoUpdate = false;
      m.matrix.copy(o.matrixWorld);
      m.frustumCulled = false;
      g.add(m);
    });
    this.add(
      g,
      life,
      (k) => {
        mat.uniforms.uA.value = (1 - k) * 0.8;
      },
      [mat, ...geos],
    );
  }

  // ---- particle recipes ------------------------------------------------

  sparks(p: THREE.Vector3, t: Tint, n: number, speed: number, up = 0.5) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU),
        e = rand(-0.4, 1) * up * 2,
        s = speed * rand(0.35, 1),
        gem = i % 5 === 0;
      this.glow.emit({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: Math.sin(a) * s,
        vy: e * s,
        vz: Math.cos(a) * s,
        life: rand(0.22, 0.65),
        size: gem ? rand(0.12, 0.26) : rand(0.1, 0.22),
        color: this.c.set(t[i % 3 ? 1 : 0]),
        gain: gem ? 1.3 : 2.1,
        drag: 3,
        gravity: 9,
        stretch: gem ? 0 : 0.06,
        spin: gem ? rand(-9, 9) : 0,
        shape: gem ? Shape.Shard : Shape.Spark,
      });
    }
  }

  puff(
    p: THREE.Vector3,
    n: number,
    size: number,
    color = 0xc8b898,
    speed = 3,
    alpha = 0.5,
  ) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU),
        s = speed * rand(0.4, 1);
      this.dust.emit({
        x: p.x + Math.sin(a) * 0.3,
        y: p.y + size * 0.22 + rand(0.1, 0.35),
        z: p.z + Math.cos(a) * 0.3,
        vx: Math.sin(a) * s,
        vy: rand(0.2, 1),
        vz: Math.cos(a) * s,
        life: rand(0.6, 1.2),
        size: size * rand(1.2, 1.7),
        sizeEnd: size * rand(1.7, 2.3),
        color: this.c.set(color),
        alpha: Math.min(1, alpha * 1.5),
        drag: 2.8,
        spin: rand(-0.6, 0.6),
        shape: Shape.Dust,
      });
    }
  }

  motes(p: THREE.Vector3, t: Tint, n: number, r: number, rise = 2) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU),
        d = r * Math.sqrt(Math.random());
      this.glow.emit({
        x: p.x + Math.sin(a) * d,
        y: p.y + rand(0.1, 1),
        z: p.z + Math.cos(a) * d,
        vy: rise * rand(0.4, 1.2),
        life: rand(0.4, 1),
        size: rand(0.1, 0.28),
        color: this.c.set(t[1]),
        gain: 2,
        drag: 0.6,
        shape: i % 4 ? Shape.Glow : Shape.Star,
      });
    }
  }

  /** A torch flame for one frame at p (call it every frame): licks of fire rising off it, a hot core and the odd spark. */
  torch(p: THREE.Vector3, t: Tint, size = 0.35) {
    for (let i = 0; i < 2; i++)
      this.fire.emit({
        x: p.x + rand(-0.04, 0.04),
        y: p.y,
        z: p.z + rand(-0.04, 0.04),
        vy: rand(1.2, 2.2),
        life: rand(0.18, 0.32),
        size: size * rand(0.8, 1.2),
        sizeEnd: size * 0.3,
        color: this.c.set(t[i ? 2 : 1]),
        gain: 1.3,
        drag: 2,
        rot: rand(-0.5, 0.5),
        shape: Shape.Fire,
      });
    this.glow.emit({
      x: p.x,
      y: p.y,
      z: p.z,
      life: 0.06,
      size: size * 1.1,
      color: this.c.set(t[0]),
      gain: 1.6,
      shape: Shape.Glow,
    });
    if (Math.random() < 0.3)
      this.glow.emit({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: rand(-1, 1),
        vy: rand(1, 3),
        vz: rand(-1, 1),
        life: rand(0.3, 0.6),
        size: rand(0.05, 0.1),
        color: this.c.set(t[0]),
        gain: 2,
        drag: 1,
        gravity: -1,
        shape: Shape.Spark,
      });
  }

  /** A holy circle on the ground at p for `dur` s: a spinning rune that opens with a flash. Call `rise` while it lasts. */
  sanctum(p: THREE.Vector3, r: number, t: Tint, dur: number) {
    this.ring(p, r, t, 0.6);
    this.flash(p.clone().setY(0.3), t, r * 0.4);
    this.light(p, t[1], 24, 0.6);
    this.decal("rune", p, r, t[1], dur + 0.5, 0.35);
    this.meshFx(PLANE, ringMaterial(t), dur + 0.5, (k, m, u) => {
      m.position.set(p.x, 0.08, p.z);
      m.scale.setScalar(r * 2 * (0.6 + 0.4 * Math.min(1, k * 8)));
      u.uT.value = 0.5;
      u.uA.value = 1 - smooth(0.8, 1, k);
    });
  }
  /**
   * A shield sign floating over p() (over the head) while a ward lasts: a blue heater shield in a gold rim with a gold
   * cross, always facing the camera, bobbing gently. pulse() flashes it on a parry; end() fades it out.
   */
  shieldSign(p: () => THREE.Vector3) {
    const sh = (k: number) => {
      const s = new THREE.Shape();
      s.moveTo(-0.2 * k, 0.22 * k);
      s.lineTo(0.2 * k, 0.22 * k);
      s.lineTo(0.2 * k, 0.02 * k);
      s.quadraticCurveTo(0.18 * k, -0.18 * k, 0, -0.28 * k);
      s.quadraticCurveTo(-0.18 * k, -0.18 * k, -0.2 * k, 0.02 * k);
      s.closePath();
      return new THREE.ShapeGeometry(s, 8);
    };
    const rim = new THREE.MeshBasicMaterial({
        color: 0xf0c050,
        transparent: true,
        depthWrite: false,
      }),
      face = new THREE.MeshBasicMaterial({
        color: 0x2e5cc8,
        transparent: true,
        depthWrite: false,
      });
    const g = new THREE.Group(),
      mats = [rim, face];
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, z: number) => {
      const o = new THREE.Mesh(geo, m);
      o.position.z = z;
      o.renderOrder = 6;
      g.add(o);
    };
    add(sh(1.12), rim, 0);
    add(sh(0.92), face, 0.002);
    add(new THREE.PlaneGeometry(0.05, 0.3).translate(0, -0.01, 0), rim, 0.004);
    add(new THREE.PlaneGeometry(0.22, 0.05).translate(0, 0.05, 0), rim, 0.004);
    let pulse = 0,
      ending = -1,
      t = 0;
    const l = this.add(
      g,
      Infinity, // until end()
      (_k, dt) => {
        t += dt;
        pulse = Math.max(0, pulse - dt * 3);
        const c = p(),
          fade =
            ending < 0 ? Math.min(1, t * 4) : Math.max(0, 1 - (t - ending) * 3);
        g.position.set(c.x, c.y + Math.sin(t * 2.4) * 0.05, c.z);
        g.scale.setScalar(
          (0.9 + pulse * 0.5) * (0.6 + 0.4 * Math.min(1, t * 4)),
        );
        if (this.camera) g.quaternion.copy(this.camera.quaternion);
        for (const m of mats) m.opacity = 0.92 * fade;
        face.color.setHex(pulse > 0.05 ? 0x9cc4ff : 0x2e5cc8);
      },
      mats,
    );
    return {
      live: l,
      pulse: () => {
        pulse = 1;
      },
      end: () => {
        if (ending < 0) {
          ending = t;
          l.life = l.t + 0.4;
        }
      },
    };
  }

  /** Small glowing red crosses that appear one by one above p (over the head), drift up a little and fade: a healer's sign. */
  redCrosses(p: () => THREE.Vector3, n = 6, dur = 1.1) {
    const geo = [
      new THREE.BoxGeometry(0.06, 0.22, 0.02),
      new THREE.BoxGeometry(0.16, 0.06, 0.02),
    ];
    for (let i = 0; i < n; i++) {
      const delay = (i / n) * dur * 0.6,
        life = rand(0.7, 1),
        dx = rand(-0.45, 0.45),
        dz = rand(-0.45, 0.45),
        dy = rand(0.1, 0.5),
        size = rand(1.1, 1.6);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe8202e,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }); // solid red: additive turns pink against the sky
      const g = new THREE.Group();
      for (const b of geo) {
        const m = new THREE.Mesh(b, mat);
        m.renderOrder = 6;
        g.add(m);
      }
      g.scale.setScalar(size);
      const total = delay + life;
      this.add(
        g,
        total,
        (k) => {
          const t = k * total - delay,
            u = Math.max(0, t / life),
            c = p();
          g.visible = t >= 0;
          g.position.set(c.x + dx, c.y + dy + u * 0.45, c.z + dz);
          mat.opacity = Math.min(1, u * 5) * (1 - smooth(0.55, 1, u)) * 0.85;
          if (this.camera) g.quaternion.copy(this.camera.quaternion); // always faces the camera
        },
        [mat],
      );
    }
  }

  /** One short beam of light that floats up out of the ground at p toward the sky and fades. */
  rise(p: THREE.Vector3, t: Tint, len = 1.1, w = 0.03, speed = 7) {
    const life = rand(0.7, 1.1),
      a = rand(TAU),
      top = speed * life;
    this.meshFx(
      vfxGeometry("column"),
      energyMaterial(t, { tile: [1, 1], scroll: 3, top: 0.4, gain: 1.1 }),
      life,
      (k, m, u) => {
        m.position.set(p.x, top * k * k * 0.6 + top * k * 0.4 - len * 0.5, p.z);
        m.rotation.y = a;
        m.scale.set(w, len * (0.6 + 0.4 * Math.min(1, k * 5)), w);
        u.uA.value = Math.min(1, k * 6) * (1 - smooth(0.5, 1, k));
      },
      5,
    );
    this.glow.emit({
      x: p.x,
      y: 0.15,
      z: p.z,
      vy: rand(1.5, 3),
      life: rand(0.4, 0.8),
      size: rand(0.12, 0.25),
      color: this.c.set(t[0]),
      gain: 2,
      drag: 0.4,
      shape: Shape.Star,
    });
  }

  /**
   * The Saint Cross falls out of the sky onto p in 0.08 s, leaning `tilt` radians to one side (it comes down along that
   * slant, so the point still lands on p), stands driven a metre into the ground, flares, then sinks away the same way.
   */
  cross(
    p: THREE.Vector3,
    yaw: number,
    t: Tint,
    life = 2.2,
    tilt = (20 * Math.PI) / 180,
  ) {
    const mats = {
      white: new THREE.MeshStandardMaterial({
        color: 0xf6f3ec,
        emissive: new THREE.Color(0xfff6e0),
        emissiveIntensity: 0.25,
        metalness: 0.2,
        roughness: 0.35,
        transparent: true,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: 0xe2b452,
        emissive: new THREE.Color(t[1]),
        emissiveIntensity: 0.35,
        metalness: 0.9,
        roughness: 0.28,
        transparent: true,
      }),
      blue: new THREE.MeshStandardMaterial({
        color: 0x4a8cff,
        emissive: new THREE.Color(0x3a7cff),
        emissiveIntensity: 1.6,
        metalness: 0.1,
        roughness: 0.1,
        transparent: true,
      }),
      red: new THREE.MeshStandardMaterial({
        color: 0xff3a3a,
        emissive: new THREE.Color(0xff2020),
        emissiveIntensity: 1.4,
        metalness: 0.1,
        roughness: 0.1,
        transparent: true,
      }),
    };
    const g = new THREE.Group(),
      all = Object.values(mats);
    for (const part of crossGeometry()) {
      const m = new THREE.Mesh(part.g, mats[part.mat]);
      m.position.set(...part.at);
      m.castShadow = true;
      g.add(m);
    }
    g.rotation.set(0, yaw, tilt * (Math.random() < 0.5 ? -1 : 1), "YXZ"); // leans left or right in its own plane
    const along = new THREE.Vector3(0, 1, 0).applyQuaternion(g.quaternion);
    const fall = 0.08 / life,
      mid = 3.1; // the crossing sits 3.1 m along the slant from the point of impact: the lower point is buried 1 m deep
    this.add(
      g,
      life,
      (k) => {
        const f = Math.min(1, k / fall),
          out = smooth(1 - 0.55 / life, 1, k),
          flare = 1 - smooth(0.08, 0.48, k * life); // seconds: lands at 0.08, flare gone by 0.48, sinks over the last 0.55
        g.position
          .set(p.x, 0, p.z)
          .addScaledVector(along, mid + 16 * (1 - f * f) - 3 * out);
        for (const m of all) m.opacity = 1 - out;
        mats.white.emissiveIntensity = 0.25 + 3 * flare;
        mats.gold.emissiveIntensity = 0.35 + 2.5 * flare; // flares as it lands
      },
      all,
    );
  }

  flash(p: THREE.Vector3, t: Tint, size: number) {
    this.glow.emit({
      x: p.x,
      y: p.y,
      z: p.z,
      life: 0.2,
      size: size * 0.9,
      sizeEnd: size * 1.3,
      color: this.c.set(t[1]),
      gain: 0.7,
      alpha: 0.5,
      shape: Shape.Glow,
    });
    this.glow.emit({
      x: p.x,
      y: p.y,
      z: p.z,
      life: 0.24,
      size: size * 1.7,
      sizeEnd: size * 0.6,
      color: this.c.set(t[1]),
      gain: 1.2,
      shape: Shape.Star,
      rot: rand(-0.4, 0.4),
    });
  }

  hit(p: THREE.Vector3, t: Tint, size = 1) {
    this.glow.emit({
      x: p.x,
      y: p.y,
      z: p.z,
      life: 0.15,
      size: 0.9 * size,
      sizeEnd: 1.8 * size,
      color: this.c.set(t[1]),
      gain: 1.1,
      shape: Shape.Burst,
    });
    this.glow.emit({
      x: p.x,
      y: p.y,
      z: p.z,
      life: 0.2,
      size: 3.4 * size,
      sizeEnd: 2.2 * size,
      color: this.c.set(t[1]),
      gain: 1.35,
      shape: Shape.Cut,
      rot: rand(TAU),
    });
    this.sparks(p, t, Math.round(7 * size), 10 * size);
  }

  /** Simulated fireballs, tinted to the skill. */
  blast(p: THREE.Vector3, r: number, t: Tint, life = 0.85) {
    const c = this.c.set(t[1]);
    this.fire.emit({
      x: p.x,
      y: p.y + r * 0.18,
      z: p.z,
      vy: r * 0.5,
      life,
      size: r * 3.0,
      sizeEnd: r * 3.7,
      color: c,
      gain: 1.25,
      drag: 1.5,
      rot: rand(-0.35, 0.35),
      shape: Shape.Fire,
    });
    for (let i = 0, n = r > 2.2 ? 4 : 2; i < n; i++) {
      const a = (i / n) * TAU + rand(1),
        d = r * rand(0.5, 0.75),
        s = r * rand(1.0, 1.7);
      this.fire.emit({
        x: p.x + Math.sin(a) * d,
        y: p.y + rand(0.1) * r,
        z: p.z + Math.cos(a) * d,
        vx: Math.sin(a) * r,
        vy: r * rand(0.3, 0.9),
        vz: Math.cos(a) * r,
        life: life * rand(0.6, 0.95),
        size: s,
        sizeEnd: s * 1.4,
        color: c,
        gain: 1.1,
        drag: 2.5,
        rot: rand(-0.8, 0.8),
        shape: Shape.Fire,
      });
    }
  }

  boom(p: THREE.Vector3, r: number, t: Tint) {
    const q = this.v.copy(p).clone();
    q.y = Math.max(0.6, p.y);
    this.blast(q, r * 0.62, t);
    this.burst(q, r * 1.15, t);
    this.flash(q, t, Math.min(3, r * 0.7));
    this.sparks(q, t, 16 + r * 5, 8 + r * 2.4, 0.8);
    this.puff(p, Math.round(4 + r * 1.5), r * 0.55, 0xb8a890, r * 2.2, 0.36);
    this.ring(p, r * 1.35, t, 0.55);
    this.light(q, t[1], 8 + r * 3);
  }

  /** Light streaking inward, used while a big skill charges. */
  gather(p: THREE.Vector3, t: Tint, n: number, r: number) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU),
        e = rand(-0.3, 1.1),
        d = r * rand(0.6, 1),
        life = rand(0.25, 0.5);
      const x = Math.sin(a) * Math.cos(e) * d,
        y = Math.sin(e) * d,
        z = Math.cos(a) * Math.cos(e) * d;
      this.glow.emit({
        x: p.x + x,
        y: p.y + y,
        z: p.z + z,
        vx: -x / life,
        vy: -y / life,
        vz: -z / life,
        life,
        size: 0.16,
        sizeEnd: 0.06,
        color: this.c.set(t[1]),
        gain: 2.2,
        stretch: 0.06,
        shape: Shape.Spark,
      });
    }
  }

  dashDust(p: THREE.Vector3, yaw: number, t: Tint) {
    const f = forward(yaw, 1, this.v);
    for (let i = 0; i < 3; i++)
      this.glow.emit({
        x: p.x + rand(-0.5, 0.5),
        y: rand(0.1, 1.5),
        z: p.z + rand(-0.5, 0.5),
        vx: -f.x * 7,
        vy: rand(1),
        vz: -f.z * 7,
        life: rand(0.2, 0.5),
        size: rand(0.1, 0.22),
        color: this.c.set(t[1]),
        gain: 2,
        drag: 2,
        stretch: 0.09,
        shape: Shape.Spark,
      });
    this.puff(p, 1, 0.9, 0xd0c4a8, 1.2, clamp(0.3));
  }
}
