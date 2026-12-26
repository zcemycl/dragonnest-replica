import { WIND } from "@/constants";
import { GLSL_NOISE } from "./util";

/** Shared by everything the lobby's wind touches; uBlow is an extra gust (0-1). */
export const wind = { uTime: { value: 0 }, uBlow: { value: 0 } };

/** gust(p): 0 calm, 1 at the crest of a wind front. Fronts follow each other over the meadow, layer after layer. */
export const GLSL_WIND = /* glsl */ `
uniform float uTime,uBlow; ${GLSL_NOISE}
const vec2 WIND=vec2(${WIND.dir.join(",")});
float front(vec2 p,float span,float speed){
  float f=fract((dot(p,WIND)+(noise(p*.16)-.5)*3.6)/span-uTime*speed/span);
  return smoothstep(0.,.72,f)*(1.-smoothstep(.84,1.,f));
}
float gust(vec2 p){
  float g=front(p,${WIND.span.toFixed(1)},${WIND.speed.toFixed(1)})*(.6+.4*noise(p*.09+uTime*.1))+front(p.yx+7.,2.6,2.1)*.22;
  return min(1.25,g+uBlow*.6);
}`;
