import * as THREE from "three";
import type { Tint } from "../types";
import { vfxTexture } from "../vfx";
import { rand } from "../util";

export type U = Record<string, THREE.IUniform>;

export const VERTEX = /* glsl */ `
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

export const HEAD = /* glsl */ `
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

export const vivid = (hex: number, k = 1.18) => {
  const c = new THREE.Color(hex),
    l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  return c.setRGB(
    Math.max(0, l + (c.r - l) * k),
    Math.max(0, l + (c.g - l) * k),
    Math.max(0, l + (c.b - l) * k),
  );
};

export const glow = (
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

export const slashMaterial = (t: Tint) =>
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

export const ringMaterial = (t: Tint) =>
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

export const shockMaterial = (t: Tint) =>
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

export const burstMaterial = (t: Tint) =>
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

export interface EnergyOpts {
  tile?: [number, number];
  scroll?: number;
  top?: number;
  loop?: number;
  cover?: number;
  gain?: number;
  soft?: number;
}

export const energyMaterial = (t: Tint, o: EnergyOpts = {}) =>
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

export const petalMaterial = (t: Tint) =>
  glow(
    t,
    vfxTexture("energy"),
    /* glsl */ `
  void main(){ float r=vUv.y, n=texture2D(tMap,vec2(vUv.x*.7+vW.x,r*.6-uTime*1.8)).r, f=.5+.5*sin(uTime*34.+vW.x*40.);
    paint(1.2-r*1.1+n*.25,sin(3.1416*vUv.x)*smoothstep(1.,.2,r+f*.22)*(.35+n*.8)); }`,
    { cover: 0.75 },
  );
