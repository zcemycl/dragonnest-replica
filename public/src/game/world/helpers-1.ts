import * as THREE from "three";
import type { ArenaDef } from "../types";
import { GLSL_NOISE, TAU, canvasTexture, clamp, fbm2, rand } from "../util";

export const ARENA_RADIUS = 25;

export const skyMaterial = (
  a: Pick<ArenaDef, "sky" | "sun" | "sunDir" | "floor">,
) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uA: { value: new THREE.Color(a.sky[0]) },
      uB: { value: new THREE.Color(a.sky[1]) },
      uC: { value: new THREE.Color(a.sky[2]) },
      uSun: { value: new THREE.Color(a.sun) },
      uDir: { value: new THREE.Vector3(...a.sunDir).normalize() },
      uTime: { value: 0 },
      uDim: { value: 1 },
      uStars: { value: a.floor === "tiles" || a.floor === "lava" ? 1 : 0 },
    },
    vertexShader:
      "varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }",
    fragmentShader: /* glsl */ `varying vec3 vD; uniform vec3 uA,uB,uC,uSun,uDir; uniform float uTime,uDim,uStars; ${GLSL_NOISE}
    void main(){
      vec3 d=normalize(vD); float h=d.y;
      vec3 c=mix(uC,uB,smoothstep(-.02,.22,h)); c=mix(c,uA,smoothstep(.15,.75,h));
      vec2 p=d.xz/(abs(h)+.18); float n=fbm(p*1.1+uTime*.012)+.35*fbm(p*3.+uTime*.02);
      float cl=smoothstep(.62,.95,n)*smoothstep(.02,.25,h);
      c=mix(c,mix(uB,vec3(1.),.45)*(uStars>.5?.75:1.05),cl*.75);
      float s=max(0.,dot(d,uDir)); c+=uSun*(pow(s,260.)*2.2+pow(s,14.)*.2);
      vec2 g=d.xz/(h+.4)*70.; float st=step(.988,hash(floor(g)))*smoothstep(.5,.1,length(fract(g)-.5));
      c+=st*uStars*(1.-cl)*smoothstep(.1,.4,h);
      gl_FragColor=vec4(c*uDim,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });

export const groundDetail = () => {
  const t = canvasTexture(512, (g, s) => {
    const im = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        // Blend with wrapped copies so the tile has no seam.
        const u = x / s,
          v = y / s,
          f = (a: number, b: number) => fbm2(a * 14, b * 14);
        const n =
          (f(u, v) * (1 - u) + f(u - 1, v) * u) * (1 - v) +
          (f(u, v - 1) * (1 - u) + f(u - 1, v - 1) * u) * v;
        const c = clamp(0.5 + (n - 0.5) * 1.5 + rand(-0.06, 0.06)) * 95 + 165,
          i = (y * s + x) * 4;
        im.data[i] = im.data[i + 1] = im.data[i + 2] = c;
        im.data[i + 3] = 255;
      }
    g.putImageData(im, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(22, 22);
  return t;
};

export const tileTexture = () =>
  canvasTexture(1024, (g, s) => {
    const n = 12,
      c = s / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = rand(-9, 9),
          dark = (x + y) % 2;
        g.fillStyle = dark
          ? `rgb(${50 + v},${46 + v},${86 + v})`
          : `rgb(${150 + v},${146 + v},${186 + v})`;
        g.fillRect(x * c, y * c, c, c);
        g.strokeStyle = "rgba(14,10,34,.7)";
        g.lineWidth = 4;
        g.strokeRect(x * c, y * c, c, c);
        g.strokeStyle = "rgba(255,255,255,.13)";
        g.lineWidth = 2;
        g.strokeRect(x * c + 5, y * c + 5, c - 10, c - 10);
        if (Math.random() < 0.35) {
          g.strokeStyle = "rgba(10,6,28,.5)";
          g.beginPath();
          let a = x * c + rand(c),
            b = y * c;
          g.moveTo(a, b);
          while (b < y * c + c) {
            a += rand(-14, 14);
            b += 14;
            g.lineTo(a, b);
          }
          g.stroke();
        }
      }
    g.translate(s / 2, s / 2);
    g.fillStyle = "#3a3468";
    g.beginPath();
    g.arc(0, 0, c * 2, 0, TAU);
    g.fill();
    g.strokeStyle = "#a79ce0";
    for (const [r, w] of [
      [2, 7],
      [1.75, 3],
      [1, 5],
    ]) {
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, c * r, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, c);
      g.lineTo(c * 0.2, c * 1.4);
      g.lineTo(0, c * 1.75);
      g.lineTo(-c * 0.2, c * 1.4);
      g.closePath();
      g.stroke();
    }
  });

export const veinTexture = () =>
  canvasTexture(1024, (g, s) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, s, s);
    g.lineCap = "round";
    const vein = (x: number, y: number, a: number, w: number) => {
      for (let i = 0; i < 26 && w > 0.8; i++) {
        a += rand(-0.6, 0.6);
        const nx = x + Math.cos(a) * 22,
          ny = y + Math.sin(a) * 22;
        for (const [k, col] of [
          [4, "rgba(120,14,0,.35)"],
          [2, "rgba(230,60,6,.7)"],
          [0.8, "rgba(255,190,80,1)"],
        ] as const) {
          g.strokeStyle = col;
          g.lineWidth = w * k;
          for (const ox of [-s, 0, s])
            for (const oy of [-s, 0, s]) {
              g.beginPath();
              g.moveTo(x + ox, y + oy);
              g.lineTo(nx + ox, ny + oy);
              g.stroke();
            }
        }
        x = nx;
        y = ny;
        w *= 0.95;
        if (Math.random() < 0.16)
          vein(x, y, a + (Math.random() < 0.5 ? 1 : -1), w * 0.7);
      }
    };
    for (let i = 0; i < 20; i++) vein(rand(s), rand(s), rand(TAU), rand(2, 5));
  });
