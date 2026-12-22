// Flugkörper und Fahrzeuge aus einfachen Formen. Nase zeigt nach -Z. Maße in Bildeinheiten (bewusst übergroß).
import * as THREE from 'three';

const mat = (farbe, rau = 0.55, metall = 0.35, extra = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: metall, ...extra });
const M = {
  jet: mat(0x59626d, 0.5, 0.5), jetDunkel: mat(0x2c3239, 0.4, 0.6), glas: mat(0x10161d, 0.1, 0.9),
  rot: mat(0x8d4a3f, 0.6, 0.2), feind: mat(0x6a6660, 0.6, 0.3), weiss: mat(0xa3a9af, 0.55, 0.1), hell: mat(0x868d94, 0.6, 0.2),
  oliv: mat(0x4a5145, 0.85, 0.1), olivD: mat(0x31372f, 0.9, 0.1), reifen: mat(0x15171a, 0.95, 0), tafel: mat(0x6d756b, 0.6, 0.25), blau: mat(0x2f4c74, 0.5, 0.2),
};
const teil = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const rohr = (r1, r2, l, n = 14) => new THREE.CylinderGeometry(r1, r2, l, n).rotateX(-Math.PI / 2);      // r1 = vorne
const gruppe = (...t) => { const g = new THREE.Group(); g.add(...t); return g; };

// Rumpf aus Querschnitten: [z, Breite, Höhe, yVersatz]
function rumpf(schnitte, n = 16, eck = 1) {
  const p = [], ix = [];
  for (const [z, b, h, y = 0] of schnitte) for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = q => Math.sign(q) * Math.pow(Math.abs(q), eck);
    p.push(f(c) * b, y + f(s) * h, z);
  }
  for (let k = 0; k < schnitte.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Fläche aus Umriss [x,z], dünn, für Flügel und Leitwerke
function flaeche(punkte, dicke = 0.012) {
  const s = new THREE.Shape(punkte.map(([x, z]) => new THREE.Vector2(x, -z)));
  return new THREE.ExtrudeGeometry(s, { depth: dicke, bevelEnabled: true, bevelThickness: dicke * 0.4, bevelSize: dicke * 0.8, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -dicke / 2, 0);
}
const beide = (punkte, m, y = 0, dicke) => { const g = flaeche(punkte, dicke), sp = flaeche(punkte.map(([x, z]) => [-x, z]).reverse(), dicke); return [teil(g, m, 0, y), teil(sp, m, 0, y)]; };

const bau = {
  jet() {
    const g = gruppe(
      teil(rumpf([[-0.98, 0.004, 0.004, -0.01], [-0.8, 0.036, 0.036], [-0.55, 0.066, 0.072, 0.008], [-0.25, 0.105, 0.085], [0.1, 0.15, 0.08], [0.5, 0.135, 0.07], [0.72, 0.11, 0.055]], 18, 0.8), M.jet),
      teil(rumpf([[-0.66, 0.004, 0.004, 0.07], [-0.52, 0.036, 0.042, 0.08], [-0.36, 0.04, 0.05, 0.085], [-0.12, 0.006, 0.012, 0.078]]), M.glas),
      ...beide([[0.1, -0.22], [0.66, 0.28], [0.66, 0.4], [0.12, 0.46]], M.jet, 0.0, 0.014),
      ...beide([[0.09, 0.52], [0.36, 0.74], [0.36, 0.84], [0.08, 0.78]], M.jet, 0, 0.01),
      ...beide([[0.05, -0.5], [0.12, -0.2], [0.1, 0]], M.jet, 0.01, 0.01),
      teil(rohr(0.052, 0.045, 0.14), M.jetDunkel, 0.057, 0, 0.77), teil(rohr(0.052, 0.045, 0.14), M.jetDunkel, -0.057, 0, 0.77));
    const flosse = flaeche([[0, 0.34], [0.3, 0.62], [0.3, 0.74], [0, 0.7]], 0.01);
    g.add(teil(flosse, M.jet, 0.1, 0.05, 0, 0, 0, 1.25), teil(flosse, M.jet, -0.1, 0.05, 0, 0, 0, Math.PI - 1.25)); return g;
  },
  marsch() { return gruppe(teil(rumpf([[-0.52, 0.004, 0.004], [-0.46, 0.045, 0.045], [-0.36, 0.062, 0.062], [0.4, 0.062, 0.062], [0.5, 0.04, 0.04]], 14, 0.75), M.feind), ...beide([[0.05, -0.08], [0.46, 0.02], [0.46, 0.1], [0.05, 0.08]], M.feind, 0, 0.01), ...beide([[0.03, 0.34], [0.2, 0.42], [0.2, 0.5], [0.03, 0.48]], M.feind, 0, 0.008), teil(flaeche([[0, 0.34], [0.2, 0.43], [0.2, 0.5], [0, 0.48]], 0.008), M.feind, 0, 0.03, 0, 0, 0, Math.PI / 2)); },
  ballist() { const g = gruppe(teil(rumpf([[-0.95, 0.004, 0.004], [-0.7, 0.055, 0.055], [-0.42, 0.095, 0.095], [0.7, 0.1, 0.1], [0.78, 0.075, 0.075]], 18), M.feind), teil(rohr(0.101, 0.101, 0.05, 18), M.rot, 0, 0, -0.36)); for (let i = 0; i < 4; i++) g.add(teil(flaeche([[0.09, 0.48], [0.25, 0.68], [0.25, 0.78], [0.09, 0.76]], 0.012), M.feind, 0, 0, 0, 0, 0, i * Math.PI / 2 + Math.PI / 4)); return g; },
  drohne() { return gruppe(teil(rumpf([[-0.36, 0.004, 0.004], [-0.26, 0.04, 0.04], [0.2, 0.05, 0.05], [0.3, 0.03, 0.03]], 12, 0.8), M.feind), ...beide([[0.02, -0.26], [0.4, 0.22], [0.4, 0.3], [0.02, 0.24]], M.feind, 0, 0.014), teil(flaeche([[-0.06, 0.2], [0.08, 0.22], [0.08, 0.3], [-0.06, 0.3]], 0.008), M.feind, 0.4, 0, 0, 0, 0, Math.PI / 2), teil(flaeche([[-0.06, 0.2], [0.08, 0.22], [0.08, 0.3], [-0.06, 0.3]], 0.008), M.feind, -0.4, 0, 0, 0, 0, Math.PI / 2)); },
  bombe() { return gruppe(teil(rumpf([[-0.36, 0.004, 0.004], [-0.24, 0.05, 0.05], [0.2, 0.055, 0.055], [0.3, 0.03, 0.03]], 12), M.feind), ...beide([[0.04, -0.08], [0.34, 0.08], [0.34, 0.13], [0.04, 0.06]], M.feind, 0.02, 0.008), ...beide([[0.02, 0.18], [0.12, 0.26], [0.12, 0.32], [0.02, 0.3]], M.feind, 0, 0.008)); },
  zivil() { return gruppe(teil(rumpf([[-1.2, 0.01, 0.01, -0.02], [-1.12, 0.06, 0.06, -0.01], [-0.95, 0.105, 0.11], [0.55, 0.108, 0.112], [1.15, 0.02, 0.025, 0.06]], 20), M.weiss), ...beide([[0.08, -0.3], [1.14, 0.38], [1.14, 0.46], [0.1, 0.22]], M.hell, -0.04, 0.02), ...beide([[0.03, 0.86], [0.42, 1.1], [0.42, 1.18], [0.03, 1.08]], M.hell, 0.05, 0.012), teil(flaeche([[0, 0.72], [0.42, 1.08], [0.42, 1.22], [0, 1.08]], 0.014), M.blau, 0, 0.08, 0, 0, 0, Math.PI / 2), teil(rohr(0.06, 0.045, 0.24), M.hell, 0.4, -0.12, -0.12), teil(rohr(0.06, 0.045, 0.24), M.hell, -0.4, -0.12, -0.12)); },
  abfang() { const g = gruppe(teil(rumpf([[-0.6, 0.003, 0.003], [-0.44, 0.03, 0.03], [-0.3, 0.04, 0.04], [0.5, 0.04, 0.04], [0.54, 0.032, 0.032]], 16), M.weiss), teil(rohr(0.0405, 0.0405, 0.05, 16), M.jetDunkel, 0, 0, -0.16)); for (let i = 0; i < 4; i++) { const r = i * Math.PI / 2 + Math.PI / 4; g.add(teil(flaeche([[0.035, 0.32], [0.14, 0.44], [0.14, 0.52], [0.035, 0.52]], 0.008), M.hell, 0, 0, 0, 0, 0, r), teil(flaeche([[0.036, -0.06], [0.085, 0.04], [0.085, 0.2], [0.036, 0.22]], 0.005), M.hell, 0, 0, 0, 0, 0, r)); } return g; },
};
const vorlage = {};
export function modell(art) { vorlage[art] ??= bau[art](); return vorlage[art].clone(); }

const kiste = (b, h, t) => new THREE.BoxGeometry(b, h, t);
function laster(laenge = 1.9) {
  const g = gruppe(teil(kiste(0.5, 0.09, laenge), M.olivD, 0, 0.2, 0), teil(kiste(0.5, 0.3, 0.36), M.oliv, 0, 0.38, -laenge / 2 + 0.16), teil(kiste(0.44, 0.13, 0.02), M.glas, 0, 0.44, -laenge / 2 - 0.025));
  const rad = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14).rotateZ(Math.PI / 2);
  for (const z of [-0.36, -0.14, 0.2, 0.34]) for (const x of [-0.24, 0.24]) g.add(teil(rad, M.reifen, x, 0.11, z * laenge));
  return g;
}
export function werfer() {
  const g = laster(2), rohre = new THREE.Group(), r = new THREE.CylinderGeometry(0.066, 0.066, 1.15, 14), deckel = new THREE.CylinderGeometry(0.068, 0.068, 0.03, 14);
  g.deckel = [];
  for (let i = 0; i < 8; i++) { const x = (i % 4 - 1.5) * 0.145, z = (i >> 2) * 0.15; const d = teil(deckel, M.hell, x, 0.59, z); g.deckel.push(d); rohre.add(teil(r, M.tafel, x, 0, z), d); }
  rohre.add(teil(kiste(0.6, 0.08, 0.34), M.olivD, 0, -0.42, 0.07), teil(kiste(0.6, 0.08, 0.34), M.olivD, 0, 0.3, 0.07));
  rohre.position.set(0, 0.86, 0.62); g.add(rohre); return g;
}
export function radarwagen() {
  const g = laster(1.9), dreh = new THREE.Group();
  g.add(teil(kiste(0.42, 0.34, 0.6), M.oliv, 0, 0.42, 0.0), teil(new THREE.CylinderGeometry(0.07, 0.1, 0.9, 12), M.olivD, 0, 0.7, 0.55));
  const platte = teil(kiste(1.15, 0.78, 0.07), M.tafel, 0, 0.42, -0.06, 0.16); dreh.add(platte, teil(kiste(0.2, 0.3, 0.2), M.olivD, 0, 0.12, 0.05));
  for (let i = 0; i < 7; i++) platte.add(teil(kiste(1.09, 0.012, 0.012), M.olivD, 0, -0.33 + i * 0.11, -0.037));
  dreh.position.set(0, 1.1, 0.55); g.add(dreh); g.dreh = dreh; return g;
}
export function kommandowagen() { const g = laster(1.7); g.add(teil(kiste(0.5, 0.44, 1.05), M.oliv, 0, 0.47, 0.26), teil(new THREE.CylinderGeometry(0.008, 0.012, 1.3, 6), M.olivD, 0.16, 1.2, 0.6)); return g; }
export function kanone() {
  const g = gruppe(teil(new THREE.CylinderGeometry(0.3, 0.36, 0.22, 18), M.olivD, 0, 0.11, 0)), dreh = new THREE.Group(), lauf = new THREE.Group();
  dreh.add(teil(kiste(0.36, 0.36, 0.42), M.oliv, 0, 0.2, 0.04), teil(new THREE.SphereGeometry(0.15, 18, 12), M.hell, 0, 0.48, 0.06));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; lauf.add(teil(rohr(0.014, 0.014, 0.75, 8), M.jetDunkel, Math.cos(a) * 0.036, Math.sin(a) * 0.036, -0.46)); }
  lauf.position.y = 0.24; dreh.add(lauf); dreh.position.y = 0.2; g.add(dreh); g.dreh = dreh; g.lauf = lauf; return g;
}
