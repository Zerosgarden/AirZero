// Spielt die berechneten Klänge räumlich ab: Richtung, Entfernung, Tonhöhe bei Vorbeiflug, Zeitlupe
import * as K from './klang.js';
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const S = 0.01;

export class Ton {
  constructor() { this.an = true; this.stimmen = 0; this.sireneAb = 0; this.dichte = {}; }
  // Browser erlauben Ton erst nach dem ersten Klick oder Tastendruck
  // Mit festem Kontext (für Aufnahmen) wird der Ton gerechnet statt abgespielt
  wecken(fest) {
    if (fest) this.fest = true;
    if (!this.an) return; if (this.c) { if (this.c.state === 'suspended' && !document.hidden) this.c.resume(); return; }
    const c = this.c = fest || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive', sampleRate: K.RATE });
    const puffer = d => { const b = c.createBuffer(1, d.length, K.RATE); b.copyToChannel(d, 0); return b; };
    this.b = { klick: [puffer(K.klick())] };
    this.haupt = c.createGain(); this.haupt.gain.value = 0.62; const presse = c.createDynamicsCompressor(); presse.threshold.value = -16; presse.ratio.value = 5; presse.attack.value = 0.004; presse.release.value = 0.28;
    const deckel = c.createWaveShaper(), kurve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; kurve[i] = Math.tanh(x * 1.15) * 0.92; } deckel.curve = kurve;   // nie lauter als erlaubt
    this.mix = c.createGain(); this.mix.connect(presse).connect(this.haupt).connect(deckel).connect(c.destination); this.ausgang = deckel;
    this.hall = c.createConvolver(); const h = K.hall(), hb = c.createBuffer(2, h[0].length, K.RATE); hb.copyToChannel(h[0], 0); hb.copyToChannel(h[1], 1); this.hall.buffer = hb; const hg = c.createGain(); hg.gain.value = 0.55; this.hall.connect(hg).connect(this.mix);
    // Die übrigen Klänge nacheinander rechnen, damit das Bild nicht stockt
    const bau = [['ping', K.ping], ['erkannt', K.erkannt], ['warnung', K.warnung], ['zivil', K.zivil], ['start', () => K.start(3)], ['luft', () => K.explosion(1)], ['triebwerk', K.triebwerk], ['jet', K.jet], ['wind', K.wind], ['kanone', K.kanone], ['drohne', K.drohne], ['boden', () => K.explosion(4, { dauer: 5, tiefe: 44, grollen: 1.7, prasseln: 1.1 })], ['zischen', () => K.zischen(7)], ['vorbei', () => K.vorbei(23)], ['klein', () => K.explosion(6, { dauer: 1.6, tiefe: 95, grollen: 0.3 })], ['luft', () => K.explosion(2, { dauer: 4.2, tiefe: 54 })], ['start', () => K.start(8)], ['sirene', K.sirene], ['geschafft', K.geschafft], ['verloren', K.verloren], ['luft', () => K.explosion(11, { tiefe: 70, knall: 1.5 })], ['boden', () => K.explosion(12, { dauer: 4.6, tiefe: 40, grollen: 2, prasseln: 1.3 })]];
    const weiter = () => { const n = bau.shift(); if (!n) { this.bereit = true; return; } (this.b[n[0]] ??= []).push(puffer(n[1]())); setTimeout(weiter, 8); }; setTimeout(weiter, 0);
    this.dauer = {};
  }
  _laeuft() { return this.c && (this.fest || this.c.state === 'running'); }
  schalte(an) { this.an = an; if (an) { this.wecken(); this.c?.resume(); } else this.c?.suspend(); }
  ruhe(weg) { if (this.c) weg || !this.an ? this.c.suspend() : this.c.resume(); }

  // Hörposition aus der Kamera
  hoerer(kamera) { const e = kamera.matrixWorld.elements; this.o = { x: e[12], y: e[13], z: e[14], rx: e[0], ry: e[1], rz: e[2] }; }
  _lage(p) { const o = this.o || { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0 }, x = p.x * S - o.x, y = p.y * S - o.y, z = p.z * S - o.z, w = Math.hypot(x, y, z) || 0.01; return { w, seite: klemme((x * o.rx + y * o.ry + z * o.rz) / w, -1, 1) * Math.min(1, w / 2) * 0.85, x: x / w, y: y / w, z: z / w }; }

  // Einmaliger Klang; ohne Ort = Anzeige-Ton in der Mitte
  spiele(name, { pos, laut = 1, weite = 45, hall = 0.25, tempo = 1, streu = 0.08, ab = 0 } = {}) {
    const liste = this.an && this._laeuft() && this.b[name]; if (!liste || this.stimmen > 22) return;
    const c = this.c, l = pos ? this._lage(pos) : { w: 0, seite: 0 }, g0 = laut / (1 + l.w / weite); if (g0 < 0.012) return;
    const q = c.createBufferSource(), g = c.createGain(), t = c.currentTime + (pos ? Math.min(1.3, l.w * 0.006) : 0); q.buffer = liste[Math.random() * liste.length | 0]; q.playbackRate.value = (1 + (Math.random() * 2 - 1) * streu) * tempo; g.gain.value = g0; let k = q;
    if (pos) { const f = c.createBiquadFilter(), p = c.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = 420 + 15000 / (1 + l.w / 22); p.pan.value = l.seite; q.connect(f).connect(g).connect(p); k = p; if (hall) { const s = c.createGain(); s.gain.value = hall * (0.5 + Math.min(1, l.w / 60)); p.connect(s).connect(this.hall); } } else { q.connect(g); k = g; }
    k.connect(this.mix); this.stimmen++; q.onended = () => { this.stimmen--; k.disconnect(); }; q.start(t, ab);
  }

  ereignis(e, sim, tempo = 1) {
    if (!this.an || !this.c) return; const r = 0.55 + 0.45 * tempo, z = this.c.currentTime, oft = (n, s) => { if (z < (this.dichte[n] || 0)) return true; this.dichte[n] = z + s; return false; };
    if (e.typ === 'start') this.spiele('start', { pos: e.pos, laut: 0.85, weite: 40, tempo: r });
    else if (e.typ === 'treffer') this.spiele('luft', { pos: e.pos, laut: e.art === 'drohne' ? 0.75 : 1.25, weite: 60, hall: 0.5, tempo: r * (e.art === 'drohne' ? 1.3 : e.art === 'ballist' ? 0.85 : 1) });
    else if (e.typ === 'einschlag') { this.spiele('boden', { pos: e.pos, laut: 1.6, weite: 75, hall: 0.6, tempo: r }); }
    else if (e.typ === 'verfehlt' || e.typ === 'selbstzerstoerung') this.spiele('klein', { pos: e.pos, laut: 0.6, weite: 35, tempo: r });
    else if (e.typ === 'vorbei') this.spiele('vorbei', { pos: e.pos, laut: 1.3, weite: 30, hall: 0.4, tempo: r, ab: e.vorlauf ? 0 : 0.3 });
    else if (e.typ === 'koeder') this.spiele('zischen', { pos: e.pos, laut: 1.1, weite: 22, tempo: r });
    else if (e.typ === 'entdeckt') { if (!oft('ping', 0.35)) this.spiele('ping', { laut: 0.10, streu: 0.01 }); }
    else if (e.typ === 'erkannt') { if (e.freund) this.spiele('zivil', { laut: 0.16, streu: 0 }); else if (e.klasse === 'ballist') { if (!oft('warnung', 2)) this.spiele('warnung', { laut: 0.2, streu: 0 }); if (!oft('sirene', 30)) this.spiele('sirene', { pos: { x: 0, y: 200, z: 0 }, laut: 1.1, weite: 80, hall: 0.7, streu: 0 }); } else if (!oft('erkannt', 0.5)) this.spiele('erkannt', { laut: 0.13, streu: 0 }); }
    else if (e.typ === 'geschafft') this.spiele('geschafft', { laut: 0.3, streu: 0 });
    else if (e.typ === 'verloren') this.spiele('verloren', { laut: 0.5, streu: 0 });
  }

  // Dauergeräusche: je Sorte eine Stimme, die dem lautesten Objekt folgt
  _dauer(name, puffer, liste, laut, weite, tempo) {
    let best = null, summe = 0; for (const o of liste) { const l = this._lage(o.pos), g = 1 / (1 + (l.w / weite) ** 1.4); summe += g * g; if (!best || g > best.g) best = { g, l, vel: o.vel }; }
    let s = this.dauer[name]; if (!s) { if (!best || !this.b[puffer]) return; const c = this.c; s = this.dauer[name] = { q: c.createBufferSource(), f: c.createBiquadFilter(), g: c.createGain(), p: c.createStereoPanner() }; s.q.buffer = this.b[puffer][0]; s.q.loop = true; s.f.type = 'lowpass'; s.g.gain.value = 0; s.q.connect(s.f).connect(s.g).connect(s.p).connect(this.mix); s.q.start(0, Math.random()); }
    const t = this.c.currentTime, setze = (p, v, w = 0.07) => p.setTargetAtTime(v, t, w); setze(s.g.gain, best ? Math.min(1.15, Math.sqrt(summe)) * laut : 0); if (!best) return;
    const zu = -(best.vel.x * best.l.x + best.vel.y * best.l.y + best.vel.z * best.l.z);            // kommt näher = höher
    setze(s.q.playbackRate, klemme(1 + zu / 1500, 0.72, 1.4) * tempo); setze(s.f.frequency, 380 + 15000 / (1 + best.l.w / 14)); setze(s.p.pan, best.l.seite);
  }
  bild(sim, kamera, tempo, kameraTempo) {
    if (!this.an || !this._laeuft() || !this.b.wind) return; this.hoerer(kamera); const laeuft = tempo > 0.02, r = 0.55 + 0.45 * tempo, art = (...a) => laeuft ? sim.ziele.filter(t => a.includes(t.art)) : [];
    this._dauer('triebwerk', 'triebwerk', laeuft ? sim.abfang.filter(a => a.brennt) : [], 1.05, 15, r); this._dauer('gleiten', 'wind', laeuft ? sim.abfang.filter(a => !a.brennt) : [], 0.8, 3.5, r * 1.7);
    this._dauer('jet', 'jet', art('jet', 'zivil'), 1.1, 14, r); this._dauer('marsch', 'jet', art('marsch', 'bombe'), 0.65, 9, r * 1.35); this._dauer('ballist', 'triebwerk', art('ballist'), 1.2, 20, r * 0.62);
    this._dauer('drohne', 'drohne', art('drohne'), 0.75, 11, r); this._dauer('kanone', 'kanone', laeuft ? sim.kanonen.filter(k => k.feuert).map(k => ({ pos: k.pos, vel: { x: 0, y: 0, z: 0 } })) : [], 1, 55, r);
    // Wind: leise immer da, beim Fliegen und in der Höhe lauter
    const o = this.o, w = 0.035 + Math.min(0.05, o.y * 0.0006) + Math.min(0.26, kameraTempo * 0.0036); let s = this.dauer.luftzug; if (!s) { const c = this.c; s = this.dauer.luftzug = { q: c.createBufferSource(), g: c.createGain() }; s.q.buffer = this.b.wind[0]; s.q.loop = true; s.g.gain.value = 0; s.q.connect(s.g).connect(this.mix); s.q.start(); }
    s.g.gain.setTargetAtTime(w, this.c.currentTime, 0.15); s.q.playbackRate.setTargetAtTime(0.8 + Math.min(0.9, kameraTempo * 0.009), this.c.currentTime, 0.2);
  }
}
