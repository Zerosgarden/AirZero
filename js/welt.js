// Himmel, Meer, Land und Stadt
import * as THREE from 'three';
import { hoehe, landTiefe, KANTE, STADT, STELLUNG } from './gelaende.js';
import { S, SONNE, LICHT } from './licht.js';

const RASTER = 1.72, DREH = 0.32;                          // Straßennetz: Abstand und Drehung
export const TREFFER_MAX = 16;

export function baueWelt(szene) {
  const treffer = { value: Array.from({ length: TREFFER_MAX }, () => new THREE.Vector3(0, 0, 0)) }, zeit = { value: 0 }, blitz = { value: new THREE.Vector4(0, 0, 0, 0) };
  // Himmel
  const himmel = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }`,
    fragmentShader: /* glsl */`${LICHT} varying vec3 vD;
      void main() { vec3 d = normalize(vD); vec3 c = himmel(vec3(d.x, max(d.y, 0.0), d.z));
        vec2 k = d.xz / (abs(d.y) + 0.35); float zug = rausch(vec2(k.x * 1.6 + k.y * 0.6, k.y * 7.0 - k.x * 2.0)) * rausch(k * 3.1 + 4.0);
        c += himmel(vec3(d.x, 0.03, d.z)) * smoothstep(0.24, 0.75, zug) * smoothstep(0.03, 0.2, d.y) * smoothstep(0.75, 0.25, d.y) * 0.42;
        vec3 q = floor(d * 210.0); float h = hash21(q.xy + q.z * 17.13); vec3 f = fract(d * 210.0) - 0.5;
        c += vec3(0.75, 0.85, 1.0) * step(0.9962, h) * smoothstep(0.32, 0.0, length(f)) * smoothstep(0.18, 0.7, d.y) * (0.35 + 0.65 * fract(h * 991.0));
        gl_FragColor = vec4(c * (1.0 + (hash21(gl_FragCoord.xy) - 0.5) * 0.035), 1.0); }` }));
  himmel.renderOrder = -10; himmel.frustumCulled = false; szene.add(himmel);

  // Meer
  const meer = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uZeit: zeit, uBlitz: blitz },
    vertexShader: `varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: /* glsl */`${LICHT} uniform float uZeit; uniform vec4 uBlitz; varying vec3 vW;
      vec2 welle(vec2 p) { float e = 0.35; float a = rausch(p), b = rausch(p + vec2(e, 0.0)), c = rausch(p + vec2(0.0, e)); return vec2(a - b, a - c) / e; }
      void main() { float w = length(vW - cameraPosition); vec3 blick = (vW - cameraPosition) / w;
        vec2 g = welle(vW.xz * 1.1 + uZeit * vec2(0.16, 0.11)) * 0.11 + welle(vW.xz * 3.3 - uZeit * vec2(0.2, 0.28)) * 0.07 + welle(vW.xz * 0.23 + uZeit * 0.03) * 0.05;
        g *= 1.0 / (1.0 + w * 0.006); vec3 n = normalize(vec3(g.x, 1.0, g.y));
        vec3 r = reflect(blick, n); r.y = abs(r.y); float f = 0.03 + 0.97 * pow(1.0 - max(dot(-blick, n), 0.0), 5.0);
        vec3 c = mix(vec3(0.006, 0.017, 0.03), himmel(r), f);
        c += vec3(1.0, 0.45, 0.18) * pow(max(dot(r, SONNE), 0.0), 160.0) * 1.1;
        float d = length(vW - uBlitz.xyz); c += vec3(1.0, 0.55, 0.25) * uBlitz.w * 9.0 / (30.0 + d * d) * (0.3 + f);
        gl_FragColor = vec4(dunst(c, vW, cameraPosition) * (1.0 + (hash21(gl_FragCoord.xy) - 0.5) * 0.035), 1.0); }` }));
  szene.add(meer);

  // Land: in der Mitte feiner, Schatten der Berge einmal vorberechnet
  const N = 380, K = KANTE, pos = new Float32Array((N + 1) ** 2 * 3), nor = new Float32Array(pos.length), schatten = new Float32Array((N + 1) ** 2), ix = [];
  const G = 480, netz = new Float32Array((G + 1) ** 2);
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) netz[j * (G + 1) + i] = hoehe((i / G * 2 - 1) * K, (j / G * 2 - 1) * K);
  const schnell = (x, z) => { const u = (x / K + 1) / 2 * G, w = (z / K + 1) / 2 * G; if (u < 0 || w < 0 || u >= G || w >= G) return 0; const i = u | 0, j = w | 0, a = u - i, b = w - j, q = j * (G + 1) + i; return (netz[q] * (1 - a) + netz[q + 1] * a) * (1 - b) + (netz[q + G + 1] * (1 - a) + netz[q + G + 2] * a) * b; };
  const lage = q => { const t = q / N * 2 - 1; return Math.sign(t) * Math.pow(Math.abs(t), 1.55) * K; };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const q = j * (N + 1) + i, x = lage(i), z = lage(j), h = hoehe(x, z), e = 60;
    pos.set([x * S, h * S, z * S], q * 3);
    const nx = hoehe(x - e, z) - hoehe(x + e, z), nz = hoehe(x, z - e) - hoehe(x, z + e), l = Math.hypot(nx, 2 * e, nz); nor.set([nx / l, 2 * e / l, nz / l], q * 3);
    let frei = 1; for (let s = 1; s < 22; s++) { const w = 90 * s * (1 + s * 0.22), y = h + 8 + SONNE.y * w; frei = Math.min(frei, 0.5 + (y - schnell(x + SONNE.x * w, z + SONNE.z * w)) / (w * 0.05 + 12)); if (frei <= 0) break; }
    schatten[q] = Math.max(0, Math.min(1, frei));
    if (i < N && j < N) ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); lg.setAttribute('aFrei', new THREE.BufferAttribute(schatten, 1)); lg.setIndex(ix);
  const stadtTeil = /* glsl */`uniform vec3 uTreffer[${TREFFER_MAX}];
    float strom(vec2 p) { float s = 1.0; for (int i = 0; i < ${TREFFER_MAX}; i++) if (uTreffer[i].z > 0.0) s *= smoothstep(uTreffer[i].z * 0.55, uTreffer[i].z, length(p - uTreffer[i].xy) + rausch(p * 1.7) * 1.2); return s; }`;
  szene.add(new THREE.Mesh(lg, new THREE.ShaderMaterial({ uniforms: { uTreffer: treffer, uBlitz: blitz },
    vertexShader: `attribute float aFrei; varying float vS; varying vec3 vW, vN; void main() { vW = position; vN = normal; vS = aFrei; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LICHT} ${stadtTeil} uniform vec4 uBlitz; varying float vS; varying vec3 vW, vN;
      void main() { vec2 p = vW.xz; float w = length(vW - cameraPosition);
        float fein = rausch(p * 6.0) * 0.5 + rausch(p * 19.0) * 0.3 + rausch(p * 1.3) * 0.5;
        vec3 n = normalize(vN + vec3(rausch(p * 4.0) - 0.5, 0.0, rausch(p * 4.0 + 9.0) - 0.5) * 0.35 / (1.0 + w * 0.01));
        vec3 wiese = mix(vec3(0.024, 0.034, 0.024), vec3(0.052, 0.056, 0.038), fein); vec3 wald = vec3(0.013, 0.024, 0.017);
        vec3 fels = mix(vec3(0.07, 0.068, 0.07), vec3(0.15, 0.14, 0.135), fein);
        vec3 c = mix(wiese, wald, smoothstep(0.34, 0.74, rausch(p * 0.23) * 0.42 + rausch(p * 0.9) * 0.28 + rausch(p * 3.7) * 0.3) * 0.9);
        c = mix(c, fels, clamp(smoothstep(0.86, 0.70, vN.y) + smoothstep(6.5, 9.5, vW.y + fein * 2.0) * 0.8, 0.0, 1.0));
        c = mix(c, vec3(0.34, 0.37, 0.42), smoothstep(8.6, 11.5, vW.y + fein * 2.2) * smoothstep(0.62, 0.82, vN.y));
        c = mix(vec3(0.15, 0.13, 0.10), c, smoothstep(0.03, 0.16, vW.y));
        float r = length(p); float stadt = smoothstep(27.0, 21.0, r + rausch(p * 0.35) * 7.0 - 2.0) * smoothstep(0.08, 0.14, vW.y);
        c = mix(c, vec3(0.030, 0.032, 0.036), stadt * 0.85);
        vec3 licht = vec3(0.30, 0.40, 0.60) * (0.45 + 0.55 * n.y) + vec3(2.1, 0.86, 0.36) * max(dot(n, normalize(SONNE + vec3(0.0, 0.16, 0.0))), 0.0) * vS;
        c *= licht * 1.15;
        float cs = cos(${DREH}), sn = sin(${DREH}); vec2 q = mat2(cs, sn, -sn, cs) * p; vec2 a = abs(fract(q / ${RASTER.toFixed(3)} + 0.5) - 0.5) * ${RASTER.toFixed(3)};
        float breit = 0.045 + w * 0.0006; float strasse = max(smoothstep(breit, 0.0, a.x), smoothstep(breit, 0.0, a.y));
        float an = strom(p); c += vec3(1.0, 0.50, 0.17) * strasse * stadt * an * (0.20 + 0.45 * hash21(floor(q / ${RASTER.toFixed(3)}))) * (0.045 / breit) * 2.3;
        float d2 = dot(vW - uBlitz.xyz, vW - uBlitz.xyz); c += vec3(1.0, 0.55, 0.25) * uBlitz.w * 5.0 / (18.0 + d2) * (0.4 + 0.6 * max(dot(n, normalize(uBlitz.xyz - vW)), 0.0));
        gl_FragColor = vec4(dunst(c, vW, cameraPosition), 1.0); }` })));

  // Stadt
  let s = 4242; const z = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9E3779B9 | 0) >>> 0) / 4294967296;
  const haeuser = [], cs = Math.cos(DREH), sn = Math.sin(DREH);
  for (let i = -17; i <= 17; i++) for (let j = -17; j <= 17; j++) {
    const mx = (i + 0.5) * RASTER, mz = (j + 0.5) * RASTER;
    for (const [ox, oz] of [[-0.215, -0.215], [0.215, -0.215], [-0.215, 0.215], [0.215, 0.215]]) {
      const a = mx + ox * RASTER, b = mz + oz * RASTER, x = cs * a - sn * b, y = sn * a + cs * b, r = Math.hypot(x, y);
      const p = Math.pow(Math.max(0, 1 - r / 27), 0.55); if (r > 26 || z() > p * 1.12) continue;
      if (landTiefe(x / S, y / S) < 260) continue;
      const kern = Math.exp(-(((x + 2) ** 2 + (y + 4) ** 2) / 46)), kern2 = Math.exp(-(((x - 9) ** 2 + (y - 5) ** 2) / 22)) * 0.5;
      const h = 0.32 + z() * 0.42 + Math.pow(z(), 1.9) * 7.2 * Math.max(kern, kern2) + kern * 0.9;
      haeuser.push([x, y, 0.42 + z() * 0.24, 0.42 + z() * 0.24, h]);
    }
  }
  const hg = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), hm = new THREE.InstancedMesh(hg, new THREE.ShaderMaterial({ uniforms: { uTreffer: treffer, uBlitz: blitz },
    vertexShader: `varying vec3 vW, vN, vL; varying vec2 vM; varying float vH; void main() { mat4 m = instanceMatrix; vec4 w = m * vec4(position, 1.0); vW = w.xyz; vec3 g = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz));
      vN = normalize(mat3(m) * (normal / (g * g))); vL = position * g; vH = g.y; vM = m[3].xz; vec3 an = abs(normal); vL = an.x > 0.5 ? vec3(vL.z, vL.y, 1.0) : an.z > 0.5 ? vec3(vL.x, vL.y, 1.0) : vec3(0.0, 0.0, 0.0); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LICHT} ${stadtTeil} uniform vec4 uBlitz; varying vec3 vW, vN, vL; varying vec2 vM; varying float vH;
      void main() { float k = hash21(vM), w = length(vW - cameraPosition); vec3 grund = mix(vec3(0.020, 0.024, 0.032), vec3(0.060, 0.058, 0.062), k);
        vec3 c = grund * (vec3(0.30, 0.40, 0.60) * (0.5 + 0.5 * vN.y) + vec3(2.4, 1.05, 0.44) * max(dot(vN, normalize(SONNE)), 0.0) * smoothstep(0.1, 0.9, vW.y));
        c += vec3(0.018, 0.024, 0.037) * step(0.5, vN.y) * (0.6 + 0.8 * k); vec3 r = reflect(normalize(vW - cameraPosition), vN); c += himmel(vec3(r.x, abs(r.y), r.z)) * 0.10 * vL.z * (0.4 + k);
        if (vL.z > 0.5) { vec2 g = vec2(0.082, 0.098), q = vL.xy / g; vec2 id = floor(q), f = fract(q); float hell = step(0.50 + 0.26 * fract(k * 7.0), hash21(id + vM * 13.0));
          float scharf = smoothstep(0.9, 0.35, fwidth(q.y)); float fenster = step(0.2, f.x) * step(f.x, 0.8) * step(0.25, f.y) * step(f.y, 0.78);
          float an = mix(0.035 + 0.13 * fract(k * 13.0) * fract(k * 13.0), hell * fenster, scharf); vec3 ton = mix(vec3(1.0, 0.58, 0.25), vec3(0.72, 0.82, 1.0), step(0.8, hash21(id.yy + vM)));
          c += ton * an * strom(vM) * (0.55 + 0.75 * hash21(id * 1.7 + vM)) * 1.35 * smoothstep(0.03, 0.08, vL.y); }
        
        vec3 b = uBlitz.xyz - vW; c += vec3(1.0, 0.55, 0.25) * uBlitz.w * 2.2 / (18.0 + dot(b, b)) * (0.3 + 0.7 * max(dot(vN, normalize(b)), 0.0));
        gl_FragColor = vec4(dunst(c, vW, cameraPosition), 1.0); }` }), haeuser.length);
  const m = new THREE.Matrix4(), qd = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -DREH);
  haeuser.forEach(([x, y, b, t, h], i) => hm.setMatrixAt(i, m.compose(new THREE.Vector3(x, hoehe(x / S, y / S) * S - 0.05, y), qd, new THREE.Vector3(b, h, t))));
  hm.frustumCulled = false; szene.add(hm);
  const tuerme = haeuser.filter(h => h[4] > 4.6).map(([x, y, , , h]) => new THREE.Vector3(x, hoehe(x / S, y / S) * S + h, y));
  // Dachhöhe an einer Stelle, damit die Kamera nicht durch Häuser fliegt
  const fach = new Map(); for (const h of haeuser) { const a = cs * h[0] + sn * h[1], b = -sn * h[0] + cs * h[1], k = Math.floor(a / RASTER) + ',' + Math.floor(b / RASTER); if (!fach.has(k)) fach.set(k, []); fach.get(k).push([a, b, h[2] / 2 + 0.16, h[3] / 2 + 0.16, hoehe(h[0] / S, h[1] / S) * S + h[4]]); }
  const dach = (x, y) => { const a = cs * x + sn * y, b = -sn * x + cs * y; let d = 0; for (const [p, q, u, v, o] of fach.get(Math.floor(a / RASTER) + ',' + Math.floor(b / RASTER)) || []) if (Math.abs(a - p) < u && Math.abs(b - q) < v) d = Math.max(d, o); return d; };
  return { zeit, blitz, treffer, tuerme, dach, anzahl: haeuser.length };
}
