import * as THREE from "three";
import type { Tint } from "../types";
import { vfxTexture } from "../vfx";
import { glow } from "./helpers-1";

export const domeMaterial = (t: Tint) =>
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

export const discMaterial = (t: Tint) =>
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

export const boltMaterial = (t: Tint) =>
  glow(
    t,
    null,
    /* glsl */ `
  void main(){ paint(vW.y>1.?.8:1.4,step(vUv.y,uT*9.)*(1.-smoothstep(.45,1.,uT))*(.6+.4*step(.4,fract(uTime*23.)))); }`,
    { cover: 0.2, gain: 1.6 },
  );

export const crystalMaterial = (t: Tint) =>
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

export const runeMaterial = (t: Tint) =>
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

export const crackMaterial = (t: Tint) =>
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

export const DANGER: Tint = [0xffe0b0, 0xff3420, 0x8a0c08];

export const warnMaterial = (lane: boolean) =>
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

export function posed(o: THREE.SkinnedMesh, keep: THREE.BufferGeometry[]) {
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

export const ghostMaterial = (t: Tint) =>
  glow(
    t,
    null,
    /* glsl */ `
  void main(){ float f=pow(1.-facing(),1.5); paint(.3+f*.8,.2+f*.8); }`,
    { cover: 0.35 },
  );

export const withLayer = (g: THREE.BufferGeometry) =>
  g.setAttribute(
    "uv1",
    new THREE.BufferAttribute(
      new Float32Array(g.attributes.position.count * 2),
      2,
    ),
  );

export const PLANE = withLayer(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
);

export const LANE = withLayer(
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

export type CrossPart = {
  g: THREE.BufferGeometry;
  mat: "white" | "gold" | "blue" | "red";
  at: [number, number, number];
};

export let crossParts: CrossPart[] | null = null;

export function rememberCross(parts: CrossPart[]) {
  crossParts = parts;
  return parts;
}
