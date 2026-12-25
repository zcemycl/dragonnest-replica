import * as THREE from "three";
import { vfxTexture } from "./vfx";

/** The first eight are tiles in the Blender-rendered sprite sheet; Dust and Fire play simulated flipbooks. */
export const enum Shape {
  Glow = 0,
  Spark = 1,
  Smoke = 2,
  Shard = 3,
  Star = 4,
  Leaf = 5,
  Burst = 6,
  Cut = 7,
  Dust = 8,
  Fire = 9,
}

export interface Emit {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life: number;
  size: number;
  sizeEnd?: number;
  color: THREE.Color;
  /** Brightness multiplier; above 1 feeds the bloom. */
  gain?: number;
  alpha?: number;
  drag?: number;
  gravity?: number;
  stretch?: number;
  rot?: number;
  spin?: number;
  shape?: Shape;
}

/** One pooled, instanced batch of camera-facing quads. */
export class Particles {
  readonly mesh: THREE.Mesh;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly pos: Float32Array;
  private readonly vel: Float32Array;
  private readonly col: Float32Array;
  private readonly dat: Float32Array;
  private readonly sim: Float32Array; // age, life, size0, size1, drag, gravity, spin, alpha
  private count = 0;

  /** Light-like pools barely hide what is behind them; the rest cover it like paint. */
  constructor(
    private readonly max: number,
    light: boolean,
    order = light ? 7 : 5,
  ) {
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.dat = new Float32Array(max * 4);
    this.sim = new Float32Array(max * 8);
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geo.index = quad.index;
    this.geo.setAttribute("position", quad.attributes.position);
    const attr = (name: string, a: Float32Array, n: number) => {
      const b = new THREE.InstancedBufferAttribute(a, n);
      b.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(name, b);
    };
    attr("iPos", this.pos, 3);
    attr("iVel", this.vel, 3);
    attr("iCol", this.col, 4);
    attr("iDat", this.dat, 4);
    this.geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        tSprites: { value: vfxTexture("sprites") },
        tDust: { value: vfxTexture("dust") },
        tFire: { value: vfxTexture("explosion") },
        uCover: { value: light ? 0.6 : 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 iPos, iVel; attribute vec4 iCol, iDat;
        varying vec2 vP; varying vec4 vC; varying float vS, vLow;
        void main(){
          vP = position.xy+.5; vC = iCol; vS = iDat.w;
          vec4 mv = modelViewMatrix*vec4(iPos,1.);
          vec2 c = position.xy;
          if(iDat.y>0.){
            vec2 v = (modelViewMatrix*vec4(iVel,0.)).xy; float l = length(v);
            vec2 d = l>1e-4 ? v/l : vec2(0.,1.);
            mv.xy += d*c.x*(iDat.x+l*iDat.y) + vec2(-d.y,d.x)*c.y*iDat.x;
          } else {
            float s=sin(iDat.z), k=cos(iDat.z);
            mv.xy += mat2(k,s,-s,k)*c*iDat.x;
          }
          // Height over the arena floor, so smoke and fire melt into the ground instead of being cut by it.
          vLow = (cameraPosition.y+dot(vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]),mv.xyz))/clamp(iDat.x*.2,.15,.8);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vP; varying vec4 vC; varying float vS, vLow;
        uniform sampler2D tSprites, tDust, tFire; uniform float uCover;
        vec2 cell(float i, vec2 n){ return (vec2(mod(i,n.x), n.y-1.-floor(i/n.x))+clamp(vP,.01,.99))/n; }
        vec3 book(sampler2D t, float k){
          float f=k*63., i=floor(f);
          return mix(texture2D(t,cell(i,vec2(8.))).rgb, texture2D(t,cell(min(i+1.,63.),vec2(8.))).rgb, f-i);
        }
        /** Same hue, closer to white-hot: orange goes to yellow rather than pink. */
        vec3 hotter(vec3 c,float e){ float m=max(c.r,max(c.g,c.b))+1e-4; return pow(c/m,vec3(e))*m; }
        void main(){
          float id=floor(vS+.0005), k=clamp(vS-id,0.,1.); vec3 c; float a, cover=uCover;
          if(id<7.5){
            vec2 s=texture2D(tSprites,cell(id,vec2(4.,2.))).rg;
            a=s.r; c=mix(vC.rgb,hotter(vC.rgb,.22),s.g);
          } else if(id<8.5){
            vec3 s=book(tDust,k); a=s.g; c=vC.rgb*mix(.42,1.3,s.b);
          } else {
            // Fire over its own smoke: hot parts go white, cooling parts fall back to the tint.
            vec3 s=book(tFire,k); float f=s.r; vec3 hot=mix(vC.rgb*vC.rgb*.8,vC.rgb*1.15,smoothstep(.08,.5,f)); hot=mix(hot,hotter(vC.rgb,.36)*1.25,smoothstep(.55,1.,f));
            // The soot thins as it ages so it never hides the fight for long.
            vec3 soot=(vC.rgb*.16+.05)*(.35+1.5*s.b); float fa=smoothstep(.02,.35,f);
            a=max(s.g*.72*smoothstep(1.,.25,k),fa*.95); c=mix(soot,hot,fa); cover=.92;
          }
          a*=vC.a; if(id>7.5) a*=smoothstep(0.,1.,vLow); if(a<.004) discard;
          gl_FragColor=vec4(c*a,a*cover);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }

  emit(e: Emit) {
    // When the pool is full the oldest slot is recycled, so bursts never stall.
    const i =
      this.count < this.max ? this.count++ : (Math.random() * this.max) | 0;
    const p = i * 3,
      c = i * 4,
      s = i * 8,
      g = e.gain ?? 1;
    this.pos[p] = e.x;
    this.pos[p + 1] = e.y;
    this.pos[p + 2] = e.z;
    this.vel[p] = e.vx ?? 0;
    this.vel[p + 1] = e.vy ?? 0;
    this.vel[p + 2] = e.vz ?? 0;
    this.col[c] = e.color.r * g;
    this.col[c + 1] = e.color.g * g;
    this.col[c + 2] = e.color.b * g;
    this.col[c + 3] = 0;
    this.dat[c] = e.size;
    this.dat[c + 1] = e.stretch ?? 0;
    this.dat[c + 2] = e.rot ?? Math.random() * 6.28;
    this.dat[c + 3] = e.shape ?? Shape.Glow;
    const m = this.sim;
    m[s] = 0;
    m[s + 1] = e.life;
    m[s + 2] = e.size;
    m[s + 3] = e.sizeEnd ?? 0;
    m[s + 4] = e.drag ?? 0;
    m[s + 5] = e.gravity ?? 0;
    m[s + 6] = e.spin ?? 0;
    m[s + 7] = e.alpha ?? 1;
  }

  update(dt: number) {
    const { pos, vel, col, dat, sim } = this;
    let i = 0;
    while (i < this.count) {
      const s = i * 8,
        p = i * 3,
        c = i * 4;
      sim[s] += dt;
      const k = sim[s] / sim[s + 1];
      if (k >= 1) {
        const l = --this.count;
        if (l !== i) {
          pos.copyWithin(p, l * 3, l * 3 + 3);
          vel.copyWithin(p, l * 3, l * 3 + 3);
          col.copyWithin(c, l * 4, l * 4 + 4);
          dat.copyWithin(c, l * 4, l * 4 + 4);
          sim.copyWithin(s, l * 8, l * 8 + 8);
        }
        continue;
      }
      const dr = Math.exp(-sim[s + 4] * dt);
      vel[p] *= dr;
      vel[p + 1] = vel[p + 1] * dr - sim[s + 5] * dt;
      vel[p + 2] *= dr;
      pos[p] += vel[p] * dt;
      pos[p + 1] += vel[p + 1] * dt;
      pos[p + 2] += vel[p + 2] * dt;
      if (pos[p + 1] < 0.04 && sim[s + 5] > 0) {
        pos[p + 1] = 0.04;
        vel[p + 1] *= -0.35;
        vel[p] *= 0.7;
        vel[p + 2] *= 0.7;
      }
      dat[c] = sim[s + 2] + (sim[s + 3] - sim[s + 2]) * k;
      dat[c + 2] += sim[s + 6] * dt;
      // A flipbook carries its own fade; the whole part of w is the shape and the fraction is its age.
      const shape = Math.floor(dat[c + 3]),
        book = shape >= Shape.Dust;
      dat[c + 3] = shape + Math.min(0.998, k);
      col[c + 3] =
        sim[s + 7] *
        (book
          ? Math.min(1, k * 40) * (1 - k ** 4)
          : Math.min(1, k * 12) * (1 - k * k));
      i++;
    }
    this.geo.instanceCount = this.count;
    for (const n of ["iPos", "iVel", "iCol", "iDat"])
      this.geo.attributes[n].needsUpdate = true;
  }

  clear() {
    this.count = 0;
    this.geo.instanceCount = 0;
  }
}
