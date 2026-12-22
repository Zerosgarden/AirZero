// Das Bild: Kamera, Modelle, Rauchspuren, Explosionen
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { S, SONNE } from './licht.js';
import { baueWelt, TREFFER_MAX } from './welt.js';
import { Partikel, Lichter } from './partikel.js';
import { modell, werfer, radarwagen, kommandowagen, kanone } from './modelle.js';
import { hoehe, STELLUNG } from './gelaende.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const zuBild = (p, v, t = 0) => V((p.x + (v ? v.x * t : 0)) * S, (p.y + (v ? v.y * t : 0)) * S, (p.z + (v ? v.z * t : 0)) * S);
const zf = (a, b) => a + (b - a) * Math.random();
const kugel = (r = 1) => { const v = V(zf(-1, 1), zf(-1, 1), zf(-1, 1)); return v.normalize().multiplyScalar(r * Math.cbrt(Math.random())); };
const OBEN = V(0, 1, 0);

export class Ansicht {
  constructor(leinwand) {
    this.r = new THREE.WebGLRenderer({ canvas: leinwand, antialias: false, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.18;
    this.szene = new THREE.Scene(); this.kamera = new THREE.PerspectiveCamera(42, 1, 0.15, 9000);
    this.welt = baueWelt(this.szene);
    this.szene.add(new THREE.HemisphereLight(0x7e9cc8, 0x2a2a2c, 1.5));
    const sonne = new THREE.DirectionalLight(0xffa466, 2.5); sonne.position.copy(SONNE).multiplyScalar(100); this.szene.add(sonne);
    const kante = new THREE.DirectionalLight(0x9db8e6, 0.9); kante.position.set(40, 60, 70); this.szene.add(kante);
    this.rauch = new Partikel(this.szene, { menge: 26000 }); this.feuer = new Partikel(this.szene, { menge: 9000, leuchtend: true }); this.lichter = new Lichter(this.szene);
    this.modelle = new Map(); this.truemmer = []; this.braende = []; this.blitze = []; this.zeit = 0; this.beben = 0; this.tasten = { vor: 0, rechts: 0, hoch: 0, schnell: false };
    this.kam = { art: 'frei', az: 0.30, hoch: 0.115, weit: 98, mitte: V(3, 17, -14), blick: V(0, 0, -1), id: null, ruhe: 0 };
    this._stellung();
    const ziel = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Math.min(devicePixelRatio || 1, 2) > 1.2 ? 2 : 4 });
    this.k = new EffectComposer(this.r, ziel); this.k.addPass(new RenderPass(this.szene, this.kamera));
    this.k.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.55, 0.9)); this.k.addPass(new OutputPass());
    this.dichte = Math.min(window.devicePixelRatio || 1, 1.75); this.groesse();
  }

  groesse() {
    const b = innerWidth, h = innerHeight; this.kamera.aspect = b / h; this.kamera.fov = b < h ? 62 : 42; this.kamera.updateProjectionMatrix();
    this.r.setPixelRatio(this.dichte); this.r.setSize(b, h); this.k.setPixelRatio(this.dichte); this.k.setSize(b, h);
    this.bloom.setSize(b * this.dichte / 2, h * this.dichte / 2);   // Leuchten reicht in halber Auflösung
    this.proj = h * this.dichte / Math.tan(this.kamera.fov * Math.PI / 360);
  }

  _stellung() {
    this.werfer = []; this.kanonen = [];
    const setze = (o, x, z, dreh, gr = 1.5) => { o.position.set(x * S, hoehe(x, z) * S, z * S); o.rotation.y = dreh; o.scale.setScalar(gr); this.szene.add(o); return o; };
    [[-430, -330, 0.35], [40, -480, 0.05], [500, -300, -0.3]].forEach(([dx, dz, d]) => this.werfer.push(setze(werfer(), STELLUNG.x + dx, STELLUNG.z + dz, d)));
    this.radar = setze(radarwagen(), STELLUNG.x, STELLUNG.z, 0.5, 1.9);
    setze(kommandowagen(), STELLUNG.x + 330, STELLUNG.z + 190, 1.2); setze(kommandowagen(), STELLUNG.x - 330, STELLUNG.z + 160, -0.9);
    [[-1500, -1700], [1650, -1500], [200, 1900]].forEach(([x, z]) => this.kanonen.push(setze(kanone(), x, z, 0, 1.7)));
  }

  leeren() { for (const m of this.modelle.values()) this.szene.remove(m.o); this.modelle.clear(); this.truemmer = []; this.braende = []; this.blitze = []; this.rauch.leeren(); this.feuer.leeren(); for (const t of this.welt.treffer.value) t.set(0, 0, 0); this.kam.art = 'frei'; }

  // ---------- Effekte ----------
  blitzen(p, staerke, dauer) { this.blitze.push({ p: p.clone(), staerke, dauer, rest: dauer }); }
  explosion(p, gross = 1, vel = V()) {
    const z = this.zeit; this.blitzen(p, 15 * gross, 0.26);
    for (let i = 0; i < 30 * gross; i++) this.feuer.setze(z, p.clone().add(kugel(0.5 * gross)), kugel(5 * gross).addScaledVector(vel, 0.25), zf(0.35, 1.0), [0.7 * gross, 2.3 * gross, 2.6, 0.2], [zf(0.5, 1.0), zf(0.13, 0.34), 0.035, 1]);
    for (let i = 0; i < 70 * gross; i++) this.feuer.setze(z, p, kugel(14 * gross).addScaledVector(vel, 0.5), zf(0.7, 2.4), [0.13, 0.05, 0.9, -1.6], [5, 2.4, 0.8, 1]);
    for (let i = 0; i < 26 * gross; i++) this.rauch.setze(z + zf(0, 0.12), p.clone().add(kugel(0.9 * gross)), kugel(4.6 * gross).addScaledVector(vel, 0.22), zf(4, 11), [0.5 * gross, zf(1.2, 2.5) * gross, 1.4, 0.012], [zf(0.4, 0.62), 0.5, 0.52, zf(0.25, 0.5)]);
    this.beben = Math.max(this.beben, 1.4 * gross / (1 + this.kamera.position.distanceTo(p) * 0.09));
  }
  abschuss(e) {
    const p = zuBild(e.pos), v = zuBild(e.vel), g = { jet: 1.25, ballist: 1.35, marsch: 1, bombe: 0.8, drohne: 0.62 }[e.art] || 1; this.explosion(p, g, v);
    for (let i = 0; i < (e.art === 'drohne' ? 3 : 7); i++) this.truemmer.push({ p: p.clone(), v: v.clone().multiplyScalar(zf(0.25, 0.75)).add(kugel(1.3)), rest: zf(5, 13), uhr: 0, glut: Math.random() < 0.6 });
  }
  einschlag(e) {
    const p = zuBild(e.pos); p.y += 0.15; const z = this.zeit, g = { ballist: 1.5, marsch: 1.15, bombe: 1.1, drohne: 0.7 }[e.art] || 1; this.explosion(p, g, V(0, 3, 0));
    for (let i = 0; i < 46 * g; i++) { const w = zf(0, 6.28), a = zf(0.4, 3.2); this.rauch.setze(z, p, V(Math.cos(w) * a, zf(0.4, 6.5) * g, Math.sin(w) * a), zf(6, 16), [0.5, 2.8 * g, 1.3, 0.01], [0.46, 0.42, 0.4, 0.62]); }
    if (e.inStadt) { this.braende.push({ p, rest: 55, g, uhr: 0 }); if (this.braende.length > 14) this.braende.shift(); const t = this.welt.treffer.value; this._t = ((this._t ?? -1) + 1) % TREFFER_MAX; t[this._t].set(p.x, p.z, 3.2 * g); }
  }
  ereignisse(liste) {
    for (const e of liste) {
      if (e.typ === 'treffer') this.abschuss(e);
      else if (e.typ === 'einschlag') this.einschlag(e);
      else if (e.typ === 'start') { const p = zuBild(e.pos); this.blitzen(p, 9, 0.9); this.beben = Math.max(this.beben, 0.5 / (1 + this.kamera.position.distanceTo(p) * 0.12)); for (let i = 0; i < 40; i++) { const w = zf(0, 6.28), a = zf(1, 5); this.rauch.setze(this.zeit + zf(0, 0.8), p.clone().add(V(0, -0.1, 0)), V(Math.cos(w) * a, zf(0.1, 1.1), Math.sin(w) * a), zf(5, 11), [0.25, 1.7, 1.7, 0.02], [1.05, 1.02, 1, 0.5]); } }
      else if (e.typ === 'selbstzerstoerung' || e.typ === 'verfehlt') this.explosion(zuBild(e.pos), 0.4);
      else if (e.typ === 'koeder') { const p = zuBild(e.pos), v = zuBild(e.vel); for (let i = 0; i < 5; i++) { const q = v.clone().multiplyScalar(0.55).add(kugel(1.5)); this.feuer.setze(this.zeit, p, q, zf(2, 3.4), [0.55, 0.3, 0.8, -0.35], [5, 3.6, 2, 1]); for (let k = 1; k < 9; k++) { const t = k * 0.16, f = (1 - Math.exp(-0.8 * t)) / 0.8; this.rauch.setze(this.zeit + t, p.clone().addScaledVector(q, f).add(V(0, -0.175 * t * t, 0)), V(), 3.5, [0.12, 0.5, 1, 0], [1, 1, 1, 0.32]); } } }
    }
  }

  // Rauchspur entlang der geflogenen Strecke, gleichmäßig verteilt
  _spur(m, p, schritt, fn) {
    if (m.weit) schritt *= Math.max(0.12, Math.min(1, m.weit / 45));      // nah dran dichter, sonst sieht man einzelne Wölkchen
    if (!m.letzte) { m.letzte = p.clone(); return; }
    const d = p.clone().sub(m.letzte), w = d.length(); if (w < schritt) return;
    const n = Math.min(60, Math.floor(w / schritt)); d.multiplyScalar(1 / w);
    for (let i = 1; i <= n; i++) fn(m.letzte.clone().addScaledVector(d, i * schritt), d);
    m.letzte.addScaledVector(d, n * schritt); if (w > schritt * 60) m.letzte.copy(p);
  }

  _flugkoerper(o, art, rest) {
    let m = this.modelle.get(o.id);
    if (!m) { m = { o: modell(art), art, p: V(), d: V(0, 0, -1), roll: 0 }; this.szene.add(m.o); this.modelle.set(o.id, m); }
    m.da = this.bildNr; m.p = zuBild(o.pos, o.vel, rest); m.d.set(o.vel.x, o.vel.y, o.vel.z).normalize();
    const w = m.p.distanceTo(this.kamera.position); m.weit = w;
    m.o.position.copy(m.p); m.o.up.copy(Math.abs(m.d.y) > 0.985 ? V(0, 0, 1) : OBEN); m.o.lookAt(m.p.clone().sub(m.d)); m.o.rotateZ(-(o.neigung || 0));
    m.gross = Math.max(1, w / 70); m.o.scale.setScalar(m.gross); return m;
  }

  bild(sim, rest, dtSpiel, dtEcht) {
    this.zeit += dtSpiel; this.bildNr = (this.bildNr || 0) + 1; const z = this.zeit, R = this.rauch, F = this.feuer, L = this.lichter; L.anfang();
    for (const t of sim.ziele) {
      const m = this._flugkoerper(t, t.art, rest), h = m.p.clone().addScaledVector(m.d, -0.8 * m.gross);
      if (t.art === 'jet') { const flucht = t.phase === 'abdrehen' || Math.abs(t.neigung) > 0.3; for (const s of [-1, 1]) L.setze(h.clone().add(V(0, 0, 0).crossVectors(m.d, OBEN).multiplyScalar(0.057 * s * m.gross)), flucht ? 3.4 : 1.6, flucht ? 1.6 : 0.8, flucht ? 0.9 : 0.5, (flucht ? 0.34 : 0.2) * m.gross); this._spur(m, m.p, 0.8, (p, d) => R.setze(z, p.addScaledVector(d, -0.9), V(), 11, [0.09, 0.42, 1, 0], [1.1, 1.1, 1.15, 0.24])); }
      else if (t.art === 'zivil') { this._spur(m, m.p, 0.7, (p, d) => R.setze(z, p.addScaledVector(d, -1.6), V(), 24, [0.14, 0.75, 1, 0], [1.2, 1.2, 1.25, 0.3])); if (z % 1.2 < 0.09) L.setze(m.p, 5, 5, 5, 0.8, 9); const q = V().crossVectors(m.d, OBEN).multiplyScalar(1.12 * m.gross); L.setze(m.p.clone().add(q), 0.2, 2.2, 0.5, 0.2, 3); L.setze(m.p.clone().sub(q), 2.6, 0.2, 0.15, 0.2, 3); }
      else if (t.art === 'ballist') { const hitze = Math.min(1, Math.max(0, (16500 - t.pos.y) / 9000)); L.setze(m.p.clone().addScaledVector(m.d, 0.75 * m.gross), 4 * hitze + 0.4, 1.7 * hitze + 0.2, 0.6 * hitze + 0.15, 0.9 * m.gross * (0.35 + hitze), 3); this._spur(m, m.p, 0.42, p => { F.setze(z, p, kugel(0.25), 1.5, [0.5, 0.12, 1, 0], [1.9 * hitze, 0.75 * hitze, 0.25 * hitze, 1]); R.setze(z, p, kugel(0.12), 9, [0.18, 0.75, 1, 0], [0.8, 0.78, 0.78, 0.3 * hitze + 0.06]); }); }
      else if (t.art !== 'bombe') { L.setze(h, 1.7, 0.75, 0.35, 0.2 * m.gross); if (t.art === 'marsch') this._spur(m, m.p, 0.6, p => R.setze(z, p, V(), 4, [0.08, 0.3, 1, 0], [0.7, 0.7, 0.72, 0.2])); }
    }
    for (const a of sim.abfang) {
      const m = this._flugkoerper(a, 'abfang', rest), h = m.p.clone().addScaledVector(m.d, -0.56 * m.gross);
      if (a.brennt) { const f = zf(0.85, 1.15), n = Math.min(1, 0.22 + m.weit / 22); L.setze(h, 6 * f * n, 3.4 * f * n, 1.5 * f * n, 0.85 * m.gross * f * Math.sqrt(n), 5);   // nah dran weniger Glanz, sonst sieht man die Rakete nicht
        this._spur(m, h, 0.2, (p, d) => { R.setze(z, p, kugel(0.3).addScaledVector(d, -1.2), zf(12, 19), [0.13, zf(0.6, 1.05), 1.4, 0.004], [1.12, 1.1, 1.08, 0.42]); if (Math.random() < 0.5 * n) F.setze(z, p, d.clone().multiplyScalar(-2), 0.18, [0.3 * Math.sqrt(n), 0.1, 1, 0], [3.4 * n, 1.5 * n, 0.45 * n, 1]); }); }
      else { L.setze(h, 0.9, 0.5, 0.3, 0.12 * m.gross, 2); this._spur(m, h, a.wende ? 0.34 : 0.65, p => R.setze(z, p, V(), a.wende ? 12 : 7, a.wende ? [0.09, 0.5, 1, 0] : [0.05, 0.3, 1, 0], [1.1, 1.1, 1.15, a.wende ? 0.36 : 0.2])); }   // in der Kurve kondensiert die Luft: dickere Spur
    }
    for (const [id, m] of this.modelle) if (m.da !== this.bildNr) { this.szene.remove(m.o); this.modelle.delete(id); }
    for (const t of this.truemmer) { t.rest -= dtSpiel; t.v.y -= 0.0981 * 1.6 * dtSpiel; t.v.multiplyScalar(1 - 0.12 * dtSpiel); t.p.addScaledVector(t.v, dtSpiel); if (t.p.y < Math.max(0, hoehe(t.p.x / S, t.p.z / S) * S)) t.rest = 0; if (t.glut) L.setze(t.p, 2.4, 0.9, 0.25, 0.22, 2.5); this._spur(t, t.p, 0.17, p => R.setze(z, p, kugel(0.05), 6, [0.08, 0.45, 1, 0], [0.45, 0.43, 0.43, 0.34])); }
    this.truemmer = this.truemmer.filter(t => t.rest > 0);
    for (const b of this.braende) { b.rest -= dtSpiel; b.uhr -= dtSpiel; const s = Math.min(1, b.rest / 15); L.setze(b.p, 2.6 * s * zf(0.7, 1.2), 0.95 * s, 0.22 * s, 1.5 * b.g, 4); if (b.uhr <= 0 && dtSpiel > 0) { b.uhr = 0.16; R.setze(z, b.p.clone().add(kugel(0.35)), V(0.32 + zf(-0.1, 0.1), zf(0.9, 1.3), 0.12), zf(9, 17), [0.35, 2.3 * b.g, 0.12, 0], [0.3, 0.28, 0.28, 0.5 * s]); F.setze(z, b.p.clone().add(kugel(0.4)), V(0, zf(0.5, 1.3), 0), 0.9, [0.55, 0.1, 1, 0], [2.6, 0.9, 0.2, s]); } }
    this.braende = this.braende.filter(b => b.rest > 0);
    let hell = null; for (const b of this.blitze) { b.rest -= dtSpiel; const f = Math.max(0, b.rest / b.dauer) ** 2; b.jetzt = b.staerke * f; L.setze(b.p, 0.35 * b.staerke * f, 0.2 * b.staerke * f, 0.1 * b.staerke * f, 1.2 + b.staerke * 0.16 * (1.2 - f), 6); if (!hell || b.jetzt > hell.jetzt) hell = b; }
    this.blitze = this.blitze.filter(b => b.rest > 0); const wb = this.welt.blitz.value; hell ? wb.set(hell.p.x, hell.p.y, hell.p.z, hell.jetzt) : wb.setW(0);
    for (const t of this.welt.tuerme) if ((z * 0.7 + t.x) % 2 < 1) L.setze(t, 2.4, 0.12, 0.08, 0.13, 2.6);
    this.radar.dreh.rotation.y = -sim.radar.winkel - 0.5;
    sim.werfer.forEach((w, i) => w.rohre.forEach((r, k) => { this.werfer[i].deckel[k].visible = r <= 0; }));
    sim.kanonen.forEach((k, i) => { const o = this.kanonen[i], r = k.richtung; o.dreh.rotation.y = Math.atan2(-r.x, -r.z); o.lauf.rotation.x = Math.asin(Math.max(-0.1, Math.min(1, r.y))); if (!k.feuert || dtSpiel <= 0) return; o.lauf.rotation.z += dtSpiel * 40; const p = o.position.clone().add(V(0, 0.75, 0)).add(V(r.x, r.y, r.z).multiplyScalar(1.2)); L.setze(p, 5, 3, 1.2, 0.5 * zf(0.7, 1.3), 4); if (Math.random() < 0.75) F.setze(z, p, V(r.x, r.y, r.z).multiplyScalar(11).add(kugel(0.14)), 2.1, [0.2, 0.16, 0.05, -0.1], [6, 2.6, 0.8, 1]); });
    this.welt.zeit.value = z; R.bild(z, this.proj); F.bild(z, this.proj); L.ende(this.proj);
    this._kamera(dtEcht, dtSpiel); this.k.render();
  }

  // ---------- Kamera ----------
  _kamera(dt, dtSpiel) {
    const k = this.kam, c = this.kamera; k.ruhe += dt; const m = k.id != null && this.modelle.get(k.id);
    if (k.art === 'folgen' && m) {
      const zu = k.zielId != null && this.modelle.get(k.zielId);
      const soll = zu ? zu.p.clone().sub(m.p).normalize().lerp(m.d, 0.35).normalize() : m.d.clone();
      if (k.frisch) { k.blick.copy(soll); k.frisch = false; } else k.blick.lerp(soll, 1 - Math.exp(-dt * 5)).normalize();
      const seite = V().crossVectors(k.blick, OBEN).normalize(), ab = m.art === 'abfang' ? 3.1 : 5;
      c.position.copy(m.p).addScaledVector(k.blick, -ab).addScaledVector(seite, ab * 0.22).add(V(0, ab * 0.24, 0));
      k.punkt = m.p.clone().addScaledVector(k.blick, zu ? Math.min(30, zu.p.distanceTo(m.p)) * 0.6 + 2 : 6); c.lookAt(k.punkt); k.halt = c.position.clone();
    } else if (k.art === 'flug') {                         // selbst fliegen: WASD, Q runter, E hoch
      const t = this.tasten, cp = Math.cos(k.nick), vor = V(-Math.sin(k.gier) * cp, Math.sin(k.nick), -Math.cos(k.gier) * cp), rechts = V(Math.cos(k.gier), 0, -Math.sin(k.gier));
      const boden = Math.max(0, hoehe(k.pos.x / S, k.pos.z / S) * S), tempo = Math.max(7, Math.min(46, 7 + (k.pos.y - boden) * 0.7)) * (t.schnell ? 3 : 1);
      const soll = V().addScaledVector(vor, t.vor).addScaledVector(rechts, t.rechts).add(V(0, t.hoch, 0)); if (soll.lengthSq() > 1) soll.normalize();
      k.v.lerp(soll.multiplyScalar(tempo), 1 - Math.exp(-dt * 7)); k.pos.addScaledVector(k.v, dt);
      k.pos.x = Math.max(-325, Math.min(325, k.pos.x)); k.pos.z = Math.max(-325, Math.min(325, k.pos.z)); k.pos.y = Math.min(190, k.pos.y);
      const unten = Math.max(Math.max(0, hoehe(k.pos.x / S, k.pos.z / S) * S) + 0.45, this.welt.dach(k.pos.x, k.pos.z) + 0.3); if (k.pos.y < unten) { k.pos.y += (unten - k.pos.y) * (1 - Math.exp(-dt * 14)); k.v.y = Math.max(0, k.v.y); }
      k.kipp += (-t.rechts * 0.035 - k.kipp) * (1 - Math.exp(-dt * 5)); c.position.copy(k.pos); c.rotation.set(k.nick, k.gier, k.kipp, 'YXZ');
    } else if (k.art === 'folgen') {                       // Ziel ist weg: kurz auf die Explosion schauen
      if (k.explosion && !k.weg) { k.weg = true; k.halt = k.explosion.clone().addScaledVector(k.blick, -19).add(V(0, 2.5, 0)); }   // im Blitz auf Abstand gehen
      if (k.halt) { if (k.explosion) k.halt.addScaledVector(k.blick, -dt * 1.5); c.position.copy(k.halt); if (k.punkt) c.lookAt(k.explosion || k.punkt); } else k.art = 'frei';
    } else {
      if (k.ruhe > 4) k.az += dt * 0.006 * Math.cos(this.zeit * 0.05);
      const p = V(Math.sin(k.az) * Math.cos(k.hoch), Math.sin(k.hoch), Math.cos(k.az) * Math.cos(k.hoch)).multiplyScalar(k.weit).add(k.mitte);
      p.y = Math.max(p.y, Math.max(0, hoehe(p.x / S, p.z / S)) * S + 1.6); c.position.copy(p); c.lookAt(k.mitte);
      if (k.heim) { k.heim.t += dt / 1.1; const q = Math.min(1, k.heim.t), e = q * q * (3 - 2 * q); c.position.lerpVectors(k.heim.p, p, e); c.quaternion.copy(k.heim.q.clone().slerp(c.quaternion, e)); if (q >= 1) k.heim = null; }   // weich zurück zur Übersicht
    }
    this.beben *= Math.exp(-dt * 3.2); if (this.beben > 0.002) { const b = this.beben * 0.012; c.rotateX(zf(-b, b)); c.rotateY(zf(-b, b)); }
    this.kameraTempo = this._alt && dt > 0 ? Math.min(140, c.position.distanceTo(this._alt) / dt) : 0; (this._alt ??= V()).copy(c.position);
    c.updateMatrixWorld();
  }
  // Freiflug beginnt genau dort, wo die Kamera gerade steht
  fliege() { const k = this.kam, d = this.kamera.getWorldDirection(V()); Object.assign(k, { art: 'flug', id: null, zielId: null, heim: null, pos: this.kamera.position.clone(), v: V(), gier: Math.atan2(-d.x, -d.z), nick: Math.asin(Math.max(-1, Math.min(1, d.y))), kipp: 0 }); }
  heim() { const c = this.kamera; this.frei({ heim: { p: c.position.clone(), q: c.quaternion.clone(), t: 0 }, ruhe: 0 }); }
  ziehe(dx, dy) { const k = this.kam; if (k.art === 'flug') { k.gier -= dx * 0.0034; k.nick = Math.max(-1.5, Math.min(1.5, k.nick - dy * 0.0034)); return; } k.heim = null; k.az -= dx * 0.0042; k.hoch = Math.max(0.02, Math.min(1.45, k.hoch + dy * 0.0036)); k.ruhe = 0; }
  zoome(f) { const k = this.kam; if (k.art === 'flug') { const d = this.kamera.getWorldDirection(V()); k.v.addScaledVector(d, Math.max(-60, Math.min(60, -Math.log(f) * 60))); return; } this.kam.weit = Math.max(9, Math.min(330, this.kam.weit * f)); this.kam.ruhe = 0; }
  folge(id, zielId = null) { Object.assign(this.kam, { art: 'folgen', id, zielId, frisch: true, halt: null, explosion: null, weg: false }); }
  frei(teil) { Object.assign(this.kam, { art: 'frei', id: null, zielId: null }, teil); }

  // Meter-Position → Bildschirmpunkt
  punkt(p) { const v = V(p.x * S, p.y * S, p.z * S).project(this.kamera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, da: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; }
}
