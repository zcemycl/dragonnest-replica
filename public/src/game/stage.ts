import * as THREE from "three";
import type { ClassDef } from "./types";
import { heroSpec } from "./models";
import { Rig } from "./rig";
import { loadSkin } from "./skin";
import { Fx } from "./fx";
import { GLSL_NOISE, damp, rand } from "./util";

/** The dark, glittering stage behind class select and the splash card. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1.6, 0.1, 100);
  readonly fx = new Fx();
  private rig?: Rig;
  private def?: ClassDef;
  private model?: string;
  private readonly tint = {
    uMain: { value: new THREE.Color(0x2a80ff) },
    uTime: { value: 0 },
    uPulse: { value: 0 },
  };
  private readonly want = new THREE.Color(0x2a80ff);
  private readonly rim: THREE.PointLight[] = [];
  private turn = 0;
  private poseIn = 2.5;
  private swings = 0;
  splash = false;

  constructor() {
    this.scene.background = new THREE.Color(0x020308);
    this.scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x18203c, 0.75));
    const key = new THREE.DirectionalLight(0xfff2e0, 1.9);
    key.position.set(-2.5, 4, 5);
    this.scene.add(key);
    for (const x of [-1.6, 1.6]) {
      const l = new THREE.PointLight(0xffffff, 6, 9, 1.6);
      l.position.set(x, 1.8, -1.4);
      this.scene.add(l);
      this.rim.push(l);
    }
    const mat = (fragmentShader: string) =>
      new THREE.ShaderMaterial({
        uniforms: this.tint,
        depthWrite: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        vertexShader:
          "varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",
        fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform vec3 uMain; uniform float uTime,uPulse; ${GLSL_NOISE}\n${fragmentShader}`,
      });
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 17),
      mat(/* glsl */ `
      void main(){
        vec2 p=(vUv-vec2(.5,.36))*vec2(2.,1.); float r=length(p), a=atan(p.y,p.x);
        float rays=pow(noise(vec2(a*9.,uTime*.16)),1.6)*.9+pow(noise(vec2(a*22.,-uTime*.22)),3.)*.9;
        float glow=exp(-r*6.5)*.62+exp(-r*2.3)*.26;
        float v=glow+rays*exp(-r*2.4)*(.42+uPulse)+fbm(vUv*vec2(7.,4.)+uTime*.03)*.1*exp(-r*1.2);
        vec3 c=mix(uMain,vec3(1.),smoothstep(.75,1.9,v))*v; c*=smoothstep(.33,.37,vUv.y)*.85+.15;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`),
    );
    back.position.set(0, 3.1, -9);
    this.scene.add(back);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 22).rotateX(-Math.PI / 2),
      mat(/* glsl */ `
      void main(){
        float d=length(vW.xz*vec2(.5,1.)); vec2 g=vW.xz*9.; vec2 id=floor(g); float h=hash(id);
        float tw=pow(.5+.5*sin(uTime*(1.+h*4.)+h*60.),6.); float dots=step(.8,h)*smoothstep(.36,.0,length(fract(g)-.5))*tw;
        float sheen=exp(-abs(vW.x)*.42)*exp(-max(0.,vW.z+9.)*.15)*(.35+.65*fbm(vW.xz*vec2(1.2,3.5)+uTime*.12));
        float ring=smoothstep(.05,0.,abs(length(vW.xz)-1.05))*.5+smoothstep(.025,0.,abs(length(vW.xz)-1.2))*.35;
        vec3 c=uMain*(sheen*.5+dots*2.2*exp(-d*.14)+ring+exp(-length(vW.xz)*1.5)*.5);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`),
    );
    floor.position.z = -1;
    this.scene.add(floor);
    this.scene.add(this.fx.root);
  }

  /** Show a class on the stage; model picks its costume (the class's own model when left out). */
  setHero(def: ClassDef, model = def.model) {
    if (this.def === def && this.model === model) return;
    const sameClass = this.def === def;
    this.def = def;
    this.model = model;
    const show = (spec: ReturnType<typeof heroSpec>) => {
      if (this.def !== def || this.model !== model) return; // picked another class or costume while the model loaded
      if (this.rig) {
        this.scene.remove(this.rig.root);
        this.rig.dispose();
      }
      this.rig = new Rig(spec);
      this.scene.add(this.rig.root);
    };
    if (!sameClass || !this.rig) show(heroSpec(def)); // a costume change keeps the old outfit up until the new one loads
    if (model)
      void loadSkin(model).then(
        (m) => show({ ...heroSpec(def), model: m }),
        () => {},
      );
    this.want.set(def.tint[1]).lerp(new THREE.Color(def.tint[2]), 0.35);
    for (const l of this.rim) l.color.set(def.tint[1]);
    this.fx.clear();
    const p = new THREE.Vector3(0, 0.05, 0);
    this.fx.ring(p, 2.6, def.tint, 0.7);
    this.fx.motes(p, def.tint, 26, 1, 3);
    this.tint.uPulse.value = 1.2;
    this.turn = -0.5;
    this.poseIn = 1.4;
    this.swings = 0;
  }

  /** The flourish played behind the class name. */
  flourish() {
    if (!this.def || !this.rig) return;
    const t = this.def.tint,
      p = new THREE.Vector3(0, 0, 0);
    this.splash = true;
    this.tint.uPulse.value = 2.6;
    this.rig.play("spin", 0.55);
    this.turn = 0.25;
    for (let i = 0; i < 3; i++)
      this.fx.slash(p, i * 2, t, {
        r: 1.9,
        tilt: rand(-0.5, 0.5),
        dur: 0.5 + i * 0.12,
        whirl: true,
        y: 0.8,
      });
    this.fx.boom(p, 2, t);
    this.poseIn = 0.56;
    this.swings = 1;
  }

  update(dt: number, aspect: number) {
    this.tint.uTime.value += dt;
    this.tint.uMain.value.lerp(this.want, 1 - Math.exp(-5 * dt));
    this.tint.uPulse.value = damp(this.tint.uPulse.value, 0, 2, dt);
    this.poseIn -= dt;
    if (this.poseIn <= 0 && this.rig && this.def) {
      if (this.splash) {
        if (this.swings) {
          this.swings = 0;
          this.rig.play("cheer", 9, true);
        }
      } else {
        const melee = !this.def.ranged;
        this.rig.play(
          melee
            ? this.swings % 2
              ? "swingB"
              : "swingA"
            : this.swings % 2
              ? "raise"
              : "shootB",
          melee ? 0.6 : 1,
        );
        if (melee)
          this.fx.slash(new THREE.Vector3(), this.turn, this.def.tint, {
            r: 1.7,
            tilt: this.swings % 2 ? 0.35 : -0.35,
            flip: this.swings % 2 === 1,
            y: 0.75,
          });
        else
          this.fx.gather(
            new THREE.Vector3(0, 1.3, 0.5),
            this.def.tint,
            24,
            1.6,
          );
        this.swings++;
        this.poseIn = this.swings % 2 ? 0.55 : 4.5;
      }
      if (this.splash) this.poseIn = 99;
    }
    if (this.rig) {
      this.turn = damp(
        this.turn,
        Math.sin(this.tint.uTime.value * 0.5) * 0.35,
        2,
        dt,
      );
      this.rig.root.rotation.y = this.turn;
      this.rig.glow.uRim.value.copy(this.want).multiplyScalar(0.22);
      this.rig.update(dt, 0);
    }
    if (this.def && Math.random() < dt * 22)
      this.fx.motes(
        new THREE.Vector3(rand(-3, 3), 0, rand(-4, 1)),
        this.def.tint,
        1,
        0.6,
        0.9,
      );
    this.fx.update(dt);
    const narrow = aspect < 1,
      d = narrow ? 7.4 : 5.6,
      z = this.splash ? 4.7 : d;
    this.camera.position.set(
      0,
      damp(this.camera.position.y, this.splash ? 0.75 : 1.05, 4, dt),
      damp(this.camera.position.z || d, z, 2.6, dt),
    );
    this.camera.aspect = aspect;
    this.camera.lookAt(0, narrow ? 0.55 : this.splash ? 0.72 : 0.82, 0);
    this.camera.updateProjectionMatrix();
  }
}
