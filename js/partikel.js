// Rauch, Feuer und Funken: ein großer Ringspeicher, bewegt wird alles auf der Grafikkarte.
import * as THREE from 'three';
import { LICHT } from './licht.js';

export class Partikel {
  constructor(szene, { menge, leuchtend }) {
    this.menge = menge; this.kopf = 0; this.neu = 0;
    const g = this.g = new THREE.BufferGeometry(), F = THREE.BufferAttribute;
    this.a = { position: 3, aVel: 3, aZeit: 2, aForm: 4, aFarbe: 4 };
    for (const [n, k] of Object.entries(this.a)) { const at = new F(new Float32Array(menge * k), k); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: leuchtend ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uZeit: { value: 0 }, uProj: { value: 800 }, uMax: { value: 420 } },
      vertexShader: /* glsl */`
        attribute vec3 aVel; attribute vec2 aZeit; attribute vec4 aForm; attribute vec4 aFarbe;
        uniform float uZeit, uProj, uMax; varying vec4 vF; varying float vT; varying vec3 vW; varying float vR;
        void main() {
          float t = uZeit - aZeit.x, q = t / max(aZeit.y, 0.001);
          if (t < 0.0 || q >= 1.0 || aZeit.y <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          float k = aForm.z; vec3 p = position + aVel * (1.0 - exp(-k * t)) / k; p.y += aForm.w * t * t * 0.5;
          vec4 mv = viewMatrix * vec4(p, 1.0); float w = max(-mv.z, 0.01);
          float r = mix(aForm.x, aForm.y, 1.0 - pow(1.0 - q, 2.2)); float px = r * uProj / w;
          vF = aFarbe; vF.a *= min(1.0, px / 1.6) * smoothstep(0.35, 2.2, w);
          gl_PointSize = clamp(px, 1.6, uMax); gl_Position = projectionMatrix * mv; vT = q; vW = p; vR = fract(aZeit.x * 91.7 + position.x * 7.3) * 6.283;
        }`,
      fragmentShader: /* glsl */`
        ${LICHT} varying vec4 vF; varying float vT; varying vec3 vW; varying float vR;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
          ${leuchtend ? `
          float a = pow(1.0 - d, 2.2) * (1.0 - vT) * (1.0 - vT);
          gl_FragColor = vec4(vF.rgb * a * vF.a, 1.0);` : `
          float c = cos(vR), s = sin(vR); vec2 q = mat2(c, -s, s, c) * p;
          float n = rausch(q * 2.3 + vR) * 0.65 + rausch(q * 5.1 - vR) * 0.35;
          float a = smoothstep(1.0, 0.15, d + (n - 0.5) * 0.75) * vF.a * pow(1.0 - vT, 1.35) * smoothstep(0.0, 0.03, vT);
          vec3 blick = normalize(vW - cameraPosition); float gegen = pow(max(dot(blick, SONNE), 0.0), 3.0);
          vec3 l = vec3(0.10, 0.135, 0.20) + vec3(0.62, 0.30, 0.15) * (0.32 + 0.9 * gegen) * (0.55 + 0.45 * smoothstep(0.7, -0.7, p.y)) + 0.09 * n;
          vec3 heiss = vec3(3.2, 1.15, 0.3) * exp(-vT * 34.0) * step(1.0, vF.r * 0.0 + 1.0);
          gl_FragColor = vec4(dunst(l * vF.rgb, vW, cameraPosition) + heiss * vF.g * 0.55, a);`}
        }` });
    this.punkte = new THREE.Points(g, this.m); this.punkte.frustumCulled = false; this.punkte.renderOrder = leuchtend ? 6 : 5; szene.add(this.punkte);
  }
  // p, v in Bildeinheiten; form = [Größe Anfang, Größe Ende, Bremse, Schwerkraft]; farbe = [r,g,b,a]
  setze(zeit, p, v, leben, form, farbe) {
    const i = this.kopf, a = this.g.attributes;
    a.position.array.set([p.x, p.y, p.z], i * 3); a.aVel.array.set([v.x, v.y, v.z], i * 3);
    a.aZeit.array.set([zeit, leben], i * 2); a.aForm.array.set(form, i * 4); a.aFarbe.array.set(farbe, i * 4);
    this.kopf = (i + 1) % this.menge; this.neu++;
  }
  bild(zeit, proj) {
    this.m.uniforms.uZeit.value = zeit; this.m.uniforms.uProj.value = proj;
    if (!this.neu) return;
    const n = Math.min(this.neu, this.menge), ab = (this.kopf - n + this.menge) % this.menge;
    for (const [name, k] of Object.entries(this.a)) {
      const at = this.g.attributes[name]; at.clearUpdateRanges();
      if (ab + n <= this.menge) at.addUpdateRange(ab * k, n * k);
      else { at.addUpdateRange(ab * k, (this.menge - ab) * k); at.addUpdateRange(0, (ab + n - this.menge) * k); }
      at.needsUpdate = true;
    }
    this.neu = 0;
  }
  leeren() { this.g.attributes.aZeit.array.fill(0); this.neu = this.menge; }
}

// Punktlichter, die sich jedes Bild ändern: Triebwerke, Blitze, Positionslampen
export class Lichter {
  constructor(szene, menge = 400) {
    this.menge = menge; this.n = 0; const g = this.g = new THREE.BufferGeometry();
    for (const [n, k] of [['position', 3], ['aFarbe', 3], ['aGroesse', 2]]) { const a = new THREE.BufferAttribute(new Float32Array(menge * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uProj: { value: 800 } },
      vertexShader: `attribute vec3 aFarbe; attribute vec2 aGroesse; uniform float uProj; varying vec3 vF;
        void main() { vec4 mv = viewMatrix * vec4(position, 1.0); vF = aFarbe; gl_PointSize = clamp(max(aGroesse.x * uProj / max(-mv.z, 0.01), aGroesse.y), 0.0, 900.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vF; void main() { float d = length(gl_PointCoord * 2.0 - 1.0); if (d > 1.0) discard; float a = pow(1.0 - d, 3.0) + 1.6 * smoothstep(0.2, 0.0, d); gl_FragColor = vec4(vF * a, 1.0); }` });
    this.punkte = new THREE.Points(g, this.m); this.punkte.frustumCulled = false; this.punkte.renderOrder = 7; szene.add(this.punkte);
  }
  anfang() { this.n = 0; }
  // groesse in Bildeinheiten, mindestens minPx Bildpunkte
  setze(p, r, g, b, groesse, minPx = 0) {
    if (this.n >= this.menge) return; const i = this.n++, a = this.g.attributes;
    a.position.array.set([p.x, p.y, p.z], i * 3); a.aFarbe.array.set([r, g, b], i * 3); a.aGroesse.array.set([groesse, minPx], i * 2);
  }
  ende(proj) { this.m.uniforms.uProj.value = proj; this.g.setDrawRange(0, this.n); for (const a of Object.values(this.g.attributes)) a.needsUpdate = true; }
}
