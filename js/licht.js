// Gemeinsames Licht für Himmel, Meer, Land, Stadt und Rauch, damit alles zusammengehört.
import * as THREE from 'three';
export const S = 0.01;                                    // 1 Bildeinheit = 100 m
export const SONNE = new THREE.Vector3(-0.62, 0.115, -0.78).normalize();
const s = SONNE, f = n => n.toFixed(5);
export const LICHT = /* glsl */`
const vec3 SONNE = vec3(${f(s.x)}, ${f(s.y)}, ${f(s.z)});
vec3 himmel(vec3 d) {
  float h = max(d.y, 0.0);
  float n = max(dot(normalize(vec3(d.x, 0.0001, d.z)), normalize(vec3(SONNE.x, 0.0, SONNE.z))), 0.0);
  vec3 rand = mix(vec3(0.052, 0.086, 0.145), vec3(0.92, 0.33, 0.115), pow(n, 11.0));
  rand = mix(rand, vec3(0.17, 0.135, 0.19), pow(n, 2.5) * 0.5);
  vec3 mitte = mix(vec3(0.020, 0.038, 0.080), vec3(0.075, 0.070, 0.125), pow(n, 3.0));
  vec3 oben = vec3(0.004, 0.008, 0.021);
  vec3 c = mix(rand, mitte, smoothstep(0.0, 0.17, h));
  c = mix(c, oben, smoothstep(0.10, 0.62, h));
  float a = max(dot(d, SONNE), 0.0);
  return c + vec3(1.0, 0.42, 0.14) * (pow(a, 140.0) * 0.6 + pow(a, 26.0) * 0.07);
}
vec3 dunst(vec3 c, vec3 welt, vec3 auge) {
  vec3 d = welt - auge; float w = length(d);
  float dicht = 1.0 - exp(-pow(w * 0.0027, 1.9));
  dicht *= mix(1.0, 0.45, clamp(welt.y / 45.0, 0.0, 1.0));
  vec3 e = normalize(vec3(d.x, abs(d.y) * 0.25 + 0.01, d.z));
  return mix(c, himmel(e) * mix(0.8, 1.0, dicht), clamp(dicht, 0.0, 1.0));
}
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
`;
