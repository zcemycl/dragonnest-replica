import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { damp } from "./util";

/** Bloom plus the impact look: radial zoom blur, colour fringing, flash and speed lines. */
export class Post {
  private readonly composer: EffectComposer;
  private readonly scenePass: RenderPass;
  private readonly impact: ShaderPass;
  blur = 0;
  flash = 0;
  lines = 0;
  readonly flashColor = new THREE.Color(1, 1, 1);

  constructor(renderer: THREE.WebGLRenderer) {
    const target = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(renderer, target);
    this.scenePass = new RenderPass(
      new THREE.Scene(),
      new THREE.PerspectiveCamera(),
    );
    this.composer.addPass(this.scenePass);
    this.composer.addPass(
      new UnrealBloomPass(new THREE.Vector2(256, 256), 0.34, 0.5, 1.05),
    );
    this.composer.addPass(new OutputPass());
    this.impact = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uBlur: { value: 0 },
        uCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
        uLines: { value: 0 },
        uTime: { value: 0 },
        uAspect: { value: 1.6 },
      },
      vertexShader:
        "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; uniform float uBlur,uLines,uTime,uAspect; uniform vec2 uCenter; uniform vec4 uFlash; varying vec2 vUv;
        float hash(float n){ return fract(sin(n)*43758.5453); }
        void main(){
          vec2 d=vUv-uCenter; vec3 c;
          if(uBlur<.004) c=texture2D(tDiffuse,vUv).rgb;
          else {
            float jitter=hash(dot(vUv,vec2(12.9898,78.233)))*.07, total=0.; c=vec3(0.);
            for(int i=0;i<14;i++){
              float k=float(i)/14.+jitter, w=1.-k*.7, s=uBlur*k;
              c.r+=texture2D(tDiffuse,vUv-d*s*1.05).r*w; c.g+=texture2D(tDiffuse,vUv-d*s).g*w; c.b+=texture2D(tDiffuse,vUv-d*s*.95).b*w; total+=w;
            }
            c/=total;
          }
          vec2 q=d*vec2(uAspect,1.); float a=atan(q.y,q.x), r=length(q);
          float cell=floor(a*46.), tick=floor(uTime*22.);
          float line=step(.78,hash(cell+tick*7.))*smoothstep(.42+hash(cell)*.3,1.05,r);
          c+=line*uLines*.5;
          vec2 v=vUv-.5; c*=1.-dot(v,v)*.62;
          c=mix(c,uFlash.rgb,uFlash.a);
          gl_FragColor=vec4(c,1.);
        }`,
    });
    this.composer.addPass(this.impact);
  }

  setScene(scene: THREE.Scene, camera: THREE.Camera) {
    this.scenePass.scene = scene;
    this.scenePass.camera = camera;
  }

  setSize(w: number, h: number, dpr: number) {
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.impact.uniforms.uAspect.value = w / h;
  }

  kick(blur: number, flash = 0, color = 0xffffff) {
    flash *= 0.55; // the effects carry the colour now, so the screen only needs a nudge
    this.blur = Math.max(this.blur, blur);
    if (flash > this.flash) {
      this.flash = flash;
      this.flashColor.set(color).convertLinearToSRGB();
    }
  }

  /** Drops any kick still showing. */
  calm() {
    this.blur = this.flash = 0;
  }

  render(dt: number, center: THREE.Vector2) {
    this.blur = damp(this.blur, 0, 7, dt);
    this.flash = damp(this.flash, 0, 8, dt);
    this.lines = damp(this.lines, 0, 5, dt);
    const u = this.impact.uniforms;
    u.uBlur.value = this.blur;
    u.uLines.value = this.lines;
    u.uTime.value += dt;
    u.uFlash.value.set(
      this.flashColor.r,
      this.flashColor.g,
      this.flashColor.b,
      this.flash,
    );
    u.uCenter.value.lerp(center, 1 - Math.exp(-14 * dt));
    this.composer.render(dt);
  }
}
