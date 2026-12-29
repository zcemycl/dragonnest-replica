import * as THREE from "three";

export const gradient = (() => {
  const t = new THREE.DataTexture(
    new Uint8Array([105, 168, 228, 255]),
    4,
    1,
    THREE.RedFormat,
  );
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

export interface RigGlow {
  uRim: { value: THREE.Color };
  uFlash: { value: number };
  /** How far the body is taken to dark blue (a shocked foe). */
  uShock: { value: number };
}

export function skinMaterial(glow: RigGlow, src?: THREE.Material) {
  const m = new THREE.MeshToonMaterial({
    vertexColors: !src,
    gradientMap: gradient,
    side: THREE.DoubleSide,
  });
  if (src instanceof THREE.MeshStandardMaterial) {
    m.map = src.map;
    m.color.copy(src.color);
    m.side = src.side;
    m.name = src.name;
    m.transparent = src.transparent;
    m.alphaTest = src.alphaTest;
    m.depthWrite = src.depthWrite;
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, glow);
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uRim; uniform float uFlash; uniform float uShock;",
      )
      .replace(
        "#include <opaque_fragment>",
        "float rimF=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.6);\noutgoingLight+=uRim*rimF;\noutgoingLight=mix(outgoingLight,outgoingLight*vec3(.18,.28,.75)+vec3(0.,.015,.16),uShock);\noutgoingLight=mix(outgoingLight,vec3(1.6),uFlash);\n#include <opaque_fragment>",
      );
  };
  m.customProgramCacheKey = () => "rig-skin";
  return m;
}

export const outlineMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  vertexShader:
    "void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); mv.xyz+=n*(.006+.0016*-mv.z); gl_Position=projectionMatrix*mv; }",
  fragmentShader: "void main(){ gl_FragColor=vec4(.035,.025,.05,1.); }",
});

export const shadowTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!,
    r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, "rgba(0,0,0,.55)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

export const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export const blobMat = new THREE.MeshBasicMaterial({
  map: shadowTex,
  transparent: true,
  depthWrite: false,
  fog: false,
});
