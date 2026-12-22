// Das Gehirn: Angreifer, Radar, Verfolgung, Feuerleitung, Abfangraketen.
// Reine Logik ohne Bild, damit sie sich ohne Browser testen lässt.
// Alle Leistungswerte sind für das Spiel erfunden und gehören zu keinem echten System.
import { hoehe, freieSicht, STADT, STELLUNG, KANTE, weich } from './gelaende.js';

const G = 9.81;
export const RADAR_WEITE = 30000;
const UMLAUF = 2.4;                 // Sekunden pro Antennendrehung

export const ARTEN = {
  jet:     { name: 'Fighter jet',          tempo: 270, echo: 1.0,  schaden: 0,  wende: 65 },
  marsch:  { name: 'Cruise missile',  tempo: 245, echo: 0.62, schaden: 13, wende: 40 },
  ballist: { name: 'Ballistic missile', tempo: 0, echo: 0.75, schaden: 24, wende: 0 },
  drohne:  { name: 'Drone',            tempo: 105, echo: 0.42, schaden: 5,  wende: 15 },
  bombe:   { name: 'Glide bomb',        tempo: 215, echo: 0.55, schaden: 11, wende: 12 },
  zivil:   { name: 'Airliner', tempo: 235, echo: 1.4,  schaden: 0,  wende: 5 },
};

// Erfundene Flugleistung der Abfangrakete
const AR = { schub: 6, beschl: 215, kippen: 0.9, bremse: 6.4e-5, zuender: 17, quer: 350, leben: 46, minTempo: 330, zweitDauer: 3.2, zweitBeschl: 215, wendeTempo: 235, wendeLeben: 72 };

const v = (x = 0, y = 0, z = 0) => ({ x, y, z });
const plus = (a, b, s = 1) => v(a.x + b.x * s, a.y + b.y * s, a.z + b.z * s);
const minus = (a, b) => v(a.x - b.x, a.y - b.y, a.z - b.z);
const punkt = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const laenge = a => Math.hypot(a.x, a.y, a.z);
const einheit = a => { const l = laenge(a) || 1; return v(a.x / l, a.y / l, a.z / l); };
const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const luft = y => Math.exp(-Math.max(0, y) / 8500);

// Dreht eine Geschwindigkeit Richtung Wunsch, höchstens um maxWinkel
function drehe(vel, wunsch, maxWinkel) {
  const tempo = laenge(vel), a = einheit(vel), b = einheit(wunsch);
  const w = Math.acos(klemme(punkt(a, b), -1, 1));
  if (w < 1e-5) return v(b.x * tempo, b.y * tempo, b.z * tempo);
  const t = Math.min(1, maxWinkel / w);
  let s = w > 3.1 ? v(-a.z, 0.01, a.x) : minus(b, v(a.x * punkt(a, b), a.y * punkt(a, b), a.z * punkt(a, b)));
  s = einheit(s);
  const c = Math.cos(w * t), d = Math.sin(w * t);
  return v((a.x * c + s.x * d) * tempo, (a.y * c + s.y * d) * tempo, (a.z * c + s.z * d) * tempo);
}

// Strecke, die eine Abfangrakete nach t Sekunden geschafft hat (grobe Tabelle für die Planung)
function strecke(t, h) {
  if (t <= AR.schub) return 0.5 * AR.beschl * t * t * 0.93;
  const v0 = AR.beschl * AR.schub * 0.93, k = AR.bremse * luft(h);
  return 0.5 * AR.beschl * AR.schub ** 2 * 0.93 + Math.log(1 + k * v0 * (t - AR.schub)) / k;
}
function tempoNach(t, h) {
  if (t <= AR.schub) return AR.beschl * t * 0.93;
  const v0 = AR.beschl * AR.schub * 0.93, k = AR.bremse * luft(h);
  return v0 / (1 + k * v0 * (t - AR.schub));
}

export class Simulation {
  constructor({ seed = 11 } = {}) { this.seed = seed; this.neustart(); }

  neustart() {
    this._s = this.seed >>> 0; this._id = 1;
    this.zeit = 0; this.welle = 0; this.pause = 2; this.vorbei = false; this._denken = 0; this._lief = false;
    this.automatik = true;
    this.ziele = []; this.spuren = []; this.abfang = []; this.koeder = [];
    this.plan = []; this.ereignisse = [];
    this.stadt = { leben: 100 };
    this.zahlen = { abgeschossen: 0, gestartet: 0, treffer: 0, einschlaege: 0, wenden: 0, zweiterAnlauf: 0 };
    const y = hoehe(STELLUNG.x, STELLUNG.z);
    this.radar = { pos: v(STELLUNG.x, y + 32, STELLUNG.z), winkel: 0, weite: RADAR_WEITE };
    this.werfer = [[-430, -330], [40, -480], [500, -300]].map(([dx, dz], i) => {
      const x = STELLUNG.x + dx, z = STELLUNG.z + dz;
      return { id: i, pos: v(x, hoehe(x, z) + 12, z), rohre: Array(8).fill(0), sperre: 0 };   // 0 = geladen, sonst Restzeit
    });
    this.kanonen = [[-1500, -1700], [1650, -1500], [200, 1900]].map(([x, z], i) =>
      ({ id: i, pos: v(x, hoehe(x, z) + 22, z), ziel: null, feuert: false, hitze: 0, richtung: v(0, 0.4, -1) }));
  }

  z() { let t = (this._s += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  zz(a, b) { return a + (b - a) * this.z(); }
  gauss() { return (this.z() + this.z() + this.z() + this.z() - 2) * 1.73; }
  melde(typ, daten = {}) { this.ereignisse.push({ typ, zeit: this.zeit, ...daten }); }
  ereignisseHolen() { const e = this.ereignisse; this.ereignisse = []; return e; }
  geladen() { return this.werfer.reduce((s, w) => s + w.rohre.filter(r => r <= 0).length, 0); }
  spurVon(zielId) { return this.spuren.find(s => s.zielId === zielId); }

  // ---------- Angreifer ----------
  angriff(art, anzahl = 1, warten = 0) {
    const mitte = this.zz(-0.95, 0.95);
    for (let i = 0; i < anzahl; i++) this.plan.push({ art, bei: this.zeit + warten + i * (art === 'drohne' ? 0.5 : 0.9), winkel: mitte + (i - (anzahl - 1) / 2) * (art === 'drohne' ? 0.055 : 0.13) + this.zz(-0.03, 0.03) });
  }

  naechsteWelle() {
    const n = ++this.welle;
    this.melde('welle', { nummer: n });
    if (n === 1) { this.angriff('jet', 2); this.angriff('zivil', 1, 5); this.angriff('marsch', 2, 14); return; }
    const hart = Math.max(0, n - 6);
    this.angriff('jet', Math.min(12, 1 + Math.floor(n / 2) + Math.floor(hart / 2)), this.zz(0, 4));
    this.angriff('ballist', Math.min(16, Math.floor(n / 2) + hart), this.zz(5, 14));
    this.angriff('marsch', Math.min(18, n + hart), this.zz(3, 12));
    if (n >= 3) this.angriff('drohne', Math.min(26, 2 + n + hart), this.zz(0, 8));
    if (n >= 8) this.angriff('ballist', Math.min(10, n - 6), this.zz(18, 30));
    if (n % 2 === 1) this.angriff('zivil', 1, this.zz(2, 12));
  }

  _erzeuge(art, winkel) {
    const A = ARTEN[art], id = this._id++;
    // winkel 0 = Norden, positiv = Osten
    const r = art === 'drohne' ? 15000 : art === 'ballist' ? 33000 : 31500;
    const x = Math.sin(winkel) * r, z = -Math.cos(winkel) * r;
    const ziel = v(STADT.x + this.zz(-1300, 1300), 0, STADT.z + this.zz(-1200, 1300)); ziel.y = hoehe(ziel.x, ziel.z);
    const t = { id, art, pos: v(x, 0, z), vel: v(), ziel, lebt: true, phase: 'anflug', alter: 0, koederRest: 5, koederUhr: 0, seite: this.z() < 0.5 ? -1 : 1, neigung: 0 };
    if (art === 'jet') t.pos.y = this.zz(4200, 7800);
    if (art === 'marsch') for (let s = 0; s <= 2400; s += 200) t.pos.y = Math.max(t.pos.y, hoehe(x * (1 - s / r), z * (1 - s / r)) + 90);
    if (art === 'drohne') t.pos.y = Math.max(0, hoehe(x, z)) + this.zz(350, 650);
    if (art === 'zivil') { t.pos = v(-31000 * t.seite, 10200, this.zz(-15000, -9000)); t.vel = v(A.tempo * t.seite, 0, this.zz(-12, 12)); }
    else if (art === 'ballist') {
      t.pos.y = 21000; const T = this.zz(38, 44), d = minus(ziel, t.pos);
      t.vel = v(d.x / T, d.y / T + 0.5 * G * T, d.z / T);
    } else { const d = einheit(v(ziel.x - x, 0, ziel.z - z)); t.vel = v(d.x * A.tempo, 0, d.z * A.tempo); }
    this.ziele.push(t);
    this.melde('auftauchen', { id, art });
    return t;
  }

  _zielSchritt(t, dt) {
    const A = ARTEN[t.art]; t.alter += dt;
    if (t.art === 'ballist') { t.vel.y -= G * dt; }
    else if (t.art !== 'zivil') {
      const zuZiel = minus(t.ziel, t.pos), eben = Math.hypot(zuZiel.x, zuZiel.z);
      let wunsch;
      if (t.art === 'jet') {
        const jaeger = this.abfang.filter(a => a.zielId === t.id && abstand(a.pos, t.pos) < 6500)
          .sort((a, b) => abstand(a.pos, t.pos) - abstand(b.pos, t.pos))[0];
        if (jaeger) {                                   // Ausweichen: quer zur Rakete drehen, Täuschkörper werfen
          const zu = einheit(minus(jaeger.pos, t.pos));
          wunsch = v(-zu.z * t.seite, Math.sin(t.alter * 1.4) * 0.35, zu.x * t.seite);
          t.koederUhr -= dt;
          if (t.koederRest > 0 && t.koederUhr <= 0 && abstand(jaeger.pos, t.pos) < 3800) {
            t.koederRest--; t.koederUhr = 0.55;
            this.koeder.push({ id: this._id++, pos: { ...t.pos }, vel: v(t.vel.x * 0.5, 15, t.vel.z * 0.5), rest: 4 });
            this.melde('koeder', { pos: { ...t.pos }, vel: { ...t.vel } });
            for (const a of this.abfang) if (a.zielId === t.id && !a.getaeuscht && abstand(a.pos, t.pos) < 3800 && this.z() < 0.045) a.getaeuscht = this.koeder.at(-1).id;
          }
          // Letzte Sekunde: hart wegreißen, abwechselnd nach oben und unten
          if (jaeger.knapp && jaeger.phase === 'endanflug' && jaeger.restzeit < 1.15) { t.bruch = 0.5; t.bruchHoch ??= this.z() < 0.5 ? -1 : 1; }
          if (t.bruch > 0) { t.bruch -= dt; wunsch = plus(wunsch, v(0, 1.6 * t.bruchHoch, 0)); } else t.bruchHoch = undefined;
        } else if (t.phase === 'anflug') {
          wunsch = v(zuZiel.x, (5200 - t.pos.y) * 0.4, zuZiel.z);
          if (eben < 9500) {
            t.phase = 'abdrehen';
            const b = this._erzeuge('bombe', 0); b.pos = plus(t.pos, v(0, -25, 0)); b.vel = { ...t.vel }; b.ziel = t.ziel;
            this.melde('abwurf', { id: t.id });
          }
        } else wunsch = v(t.pos.x - STADT.x, 900, t.pos.z - STADT.z);
        if (t.phase === 'abdrehen' && Math.hypot(t.pos.x, t.pos.z) > KANTE - 1500) { t.lebt = false; this.melde('entkommen', { id: t.id }); }
      } else if (t.art === 'marsch') {                  // folgt dem Gelände knapp über dem Boden
        const d = einheit(v(zuZiel.x, 0, zuZiel.z));
        // Steigung, die nötig ist, um über alles Kommende zu passen; weit vorausschauen, sonst endet er am Berg
        let steigung = -0.35; for (let s = 120; s <= 4400; s += s < 1500 ? 160 : 320) steigung = Math.max(steigung, (Math.max(0, hoehe(t.pos.x + d.x * s, t.pos.z + d.z * s)) + 85 - t.pos.y) / s);
        wunsch = eben < 700 ? zuZiel : v(d.x, Math.min(1.6, steigung), d.z);
      } else if (t.art === 'drohne') {
        const d = einheit(v(zuZiel.x, 0, zuZiel.z));
        const boden = Math.max(0, hoehe(t.pos.x + d.x * 500, t.pos.z + d.z * 500));
        wunsch = eben < 1300 ? zuZiel : v(d.x + Math.sin(t.alter * 0.35 + t.id) * 0.18, klemme((boden + 420 - t.pos.y) * 0.004, -0.4, 0.5), d.z);
      } else wunsch = zuZiel;                            // Gleitbombe
      const vorher = Math.atan2(t.vel.x, -t.vel.z);
      t.vel = drehe(t.vel, wunsch, ((t.bruch > 0 ? 90 : A.wende) / A.tempo) * dt);   // 90 m/s² = 9 g, mehr hält kein Pilot aus
      const tempo = laenge(t.vel), f = 1 + klemme((A.tempo - tempo) / tempo, -0.2, 0.2) * dt;
      t.vel = v(t.vel.x * f, t.vel.y * f, t.vel.z * f);
      let dw = Math.atan2(t.vel.x, -t.vel.z) - vorher; if (dw > Math.PI) dw -= 2 * Math.PI; if (dw < -Math.PI) dw += 2 * Math.PI;
      t.neigung += (klemme((dw / dt) * 5.5, -1.25, 1.25) - t.neigung) * Math.min(1, dt * 3);
    }
    t.pos = plus(t.pos, t.vel, dt);
    if (t.art === 'marsch' && Math.hypot(t.ziel.x - t.pos.x, t.ziel.z - t.pos.z) > 700) t.pos.y = Math.max(t.pos.y, hoehe(t.pos.x, t.pos.z) + 30);   // schmale Grate
    if (t.art === 'zivil') { if (Math.abs(t.pos.x) > KANTE - 1000) t.lebt = false; return; }
    if (t.alter > 1 && t.pos.y <= Math.max(0, hoehe(t.pos.x, t.pos.z)) + 3) {
      t.lebt = false;
      const inStadt = Math.hypot(t.pos.x - STADT.x, t.pos.z - STADT.z) < STADT.radius;
      if (inStadt && A.schaden) { this.stadt.leben = Math.max(0, this.stadt.leben - A.schaden); this.zahlen.einschlaege++; }
      this.melde('einschlag', { id: t.id, art: t.art, pos: { ...t.pos }, inStadt });
      if (this.stadt.leben <= 0 && !this.vorbei) { this.vorbei = true; this.melde('verloren', { welle: this.welle }); }
    }
  }

  // ---------- Radar und Verfolgung ----------
  _radarSchritt(dt) {
    const alt = this.radar.winkel, neu = alt + (2 * Math.PI * dt) / UMLAUF;
    for (const t of this.ziele) {
      if (!t.lebt) continue;
      const d = minus(t.pos, this.radar.pos), weit = laenge(d);
      let w = Math.atan2(d.x, -d.z); if (w < 0) w += 2 * Math.PI;
      const gestreift = (w >= alt && w < neu) || (w + 2 * Math.PI >= alt && w + 2 * Math.PI < neu);
      const spur = this.spurVon(t.id);
      const imFokus = spur && spur.fest && this.abfang.some(a => a.zielId === t.id);
      if (imFokus) spur.fokusUhr = (spur.fokusUhr || 0) - dt;
      const fokus = imFokus && spur.fokusUhr <= 0;        // beschossene Ziele schaut das Radar öfter an
      if (!gestreift && !fokus) continue;
      if (fokus) spur.fokusUhr = 0.15;
      const reichweite = this.radar.weite * Math.pow(ARTEN[t.art].echo, 0.25) * 1.05;
      const chance = klemme(1.6 - 1.15 * Math.pow(weit / reichweite, 4), 0, 0.97);
      if (weit > this.radar.weite * 1.08 || this.z() > chance || !freieSicht(this.radar.pos, t.pos)) {
        if (spur && gestreift) spur.verpasst++;
        continue;
      }
      const unscharf = (fokus ? 7 : 26) + weit * (fokus ? 0.0006 : 0.0022);
      this._messung(t, plus(t.pos, v(this.gauss(), this.gauss() * 0.8, this.gauss()), unscharf * 0.6), unscharf);
    }
    this.radar.winkel = neu % (2 * Math.PI);
    for (const s of this.spuren) {
      s.alter += dt; s.seitMessung += dt;
      s.pos = this.vorhersage(s, dt);
      if (s.klasse === 'ballist') s.vel.y -= G * dt;
      s.unsicher = Math.min(2200, s.unsicher + dt * 55);
    }
    this.spuren = this.spuren.filter(s => {
      const t = this.ziele.find(q => q.id === s.zielId);
      const weg = !t || !t.lebt || s.verpasst >= 5 || s.seitMessung > UMLAUF * 5;
      if (weg && t && t.lebt) this.melde('verloren_spur', { id: s.id, klasse: s.klasse });
      return !weg;
    });
  }

  _messung(t, ort, unscharf) {
    let s = this.spurVon(t.id);
    if (!s) {
      s = { id: this._id++, zielId: t.id, pos: ort, vel: v(), messPos: ort, treffer: 1, verpasst: 0, alter: 0, seitMessung: 0, unsicher: 1600, fest: false, klasse: null, freund: false, stufe: 'entdeckt', einschlagIn: Infinity, verlauf: [{ ...ort }], beschossen: 0 };
      this.spuren.push(s); this.melde('entdeckt', { id: s.id, zielId: t.id }); return;
    }
    const dt = Math.max(0.05, s.seitMessung);
    s.treffer++; s.verpasst = 0; s.seitMessung = 0; s.messPos = ort;
    if (s.treffer === 2) { s.vel = v((ort.x - s.pos.x) / dt, (ort.y - s.pos.y) / dt, (ort.z - s.pos.z) / dt); s.pos = ort; }
    else {                                                 // Schätzung und Messung mischen
      const a = dt < 0.5 ? 0.35 : 0.62, b = dt < 0.5 ? 0.07 : 0.34;
      const r = minus(ort, s.pos);
      s.pos = plus(s.pos, r, a); s.vel = plus(s.vel, r, b / dt);
    }
    s.unsicher += (unscharf - s.unsicher) * 0.55;
    if (dt > 0.5 || s.verlauf.length < 3) { s.verlauf.push({ ...s.pos }); if (s.verlauf.length > 9) s.verlauf.shift(); }
    if (!s.fest && s.treffer >= 3) {
      s.fest = true;
      const tempo = laenge(s.vel), y = s.pos.y;
      s.freund = t.art === 'zivil';                        // Funkkennung: nur Zivilflugzeuge antworten
      // Bauart aus Tempo, Höhe und Flugweg erraten
      s.klasse = s.freund ? 'zivil' : tempo > 480 ? 'ballist' : tempo < 165 ? 'drohne' : t.art === 'bombe' ? 'bombe' : y - Math.max(0, hoehe(s.pos.x, s.pos.z)) < 900 ? 'marsch' : 'jet';
      s.stufe = 'verfolgt';
      this.melde('erkannt', { id: s.id, klasse: s.klasse, freund: s.freund });
    }
  }

  vorhersage(s, t) { const p = plus(s.pos, s.vel, t); if (s.klasse === 'ballist') p.y -= 0.5 * G * t * t; return p; }

  // ---------- Leitstelle ----------
  _bewerte(s) {
    if (s.freund || !s.fest) { s.einschlagIn = Infinity; s.rang = -1; return; }
    const d = v(STADT.x - s.pos.x, 0, STADT.z - s.pos.z), eben = laenge(d);
    const zu = (d.x * s.vel.x + d.z * s.vel.z) / (eben || 1);
    s.naehert = zu > 25 || eben < 3000;
    if (s.klasse === 'ballist') { const y = Math.max(0, s.pos.y); s.einschlagIn = (s.vel.y + Math.sqrt(s.vel.y ** 2 + 2 * G * y)) / G; }
    else s.einschlagIn = s.naehert ? Math.max(0, eben - (s.klasse === 'jet' ? 9500 : 0)) / Math.max(40, zu) : Infinity;
    s.rang = !s.naehert && s.klasse !== 'jet' ? 0 : 1000 / (6 + Math.min(s.einschlagIn, 200)) + ARTEN[s.klasse].schaden * 0.6;
  }

  treffpunkt(s, von) {
    for (let t = 2; t <= 40; t += 0.5) {
      const p = this.vorhersage(s, t + AR.kippen * 0.5);
      if (p.y < Math.max(0, hoehe(p.x, p.z)) + (s.klasse === 'marsch' ? 0 : 25)) { if (s.klasse !== 'marsch') return null; p.y = Math.max(0, hoehe(p.x, p.z)) + 85; }
      const weit = abstand(p, von), h = (p.y + von.y) / 2;
      if (strecke(t, h) >= weit) return tempoNach(t, h) > AR.minTempo + 90 ? { pos: p, in: t } : null;
    }
    return null;
  }

  _leitstelle(dt) {
    this._denken = (this._denken || 0) - dt;
    for (const w of this.werfer) { w.sperre = Math.max(0, w.sperre - dt); for (let i = 0; i < 8; i++) if (w.rohre[i] > 0) w.rohre[i] = Math.max(0, w.rohre[i] - dt); }
    if (this._denken > 0) return;
    this._denken = 0.2;
    for (const s of this.spuren) {
      this._bewerte(s);
      // Eine umkehrende Rakete zählt nur, solange noch Zeit ist; wird es knapp, startet eine neue
      const n = this.abfang.filter(a => a.zielId === s.zielId && !a.getaeuscht && !(a.wende && s.einschlagIn < 35)).length;
      s.kehrtUm = this.abfang.some(a => a.zielId === s.zielId && a.phase === 'wende');
      s.beschossen = n; if (s.fest) s.stufe = s.freund ? 'zivil' : n ? 'beschossen' : 'verfolgt';
    }
    if (!this.automatik) return;
    for (const s of [...this.spuren].sort((a, b) => b.rang - a.rang)) {
      if (!s.fest || s.freund || s.rang <= 0) continue;
      const doppelt = s.klasse === 'ballist' ? 2 : 1;
      if (s.beschossen >= doppelt || s.unsicher > 420) continue;
      // Drohnen sind billig: erst nah heranlassen, bei knappem Vorrat der Kanone überlassen
      if (s.klasse === 'drohne' && (this.geladen() < 9 || Math.hypot(s.pos.x, s.pos.z) > 9000)) continue;
      if (this.freigeben(s.id)) return;                     // ein Start pro Takt
    }
  }

  freigeben(spurId) {
    const s = this.spuren.find(q => q.id === spurId);
    if (!s || !s.fest || s.freund) return false;
    let best = null;
    for (const w of this.werfer) {
      const rohr = w.rohre.findIndex(r => r <= 0);
      if (rohr < 0 || w.sperre > 0) continue;
      const t = this.treffpunkt(s, w.pos);
      if (t && (!best || w.rohre.filter(r => r <= 0).length > best.voll)) best = { w, rohr, t, voll: w.rohre.filter(r => r <= 0).length };
    }
    if (!best) return false;
    best.w.rohre[best.rohr] = 15; best.w.sperre = 0.7;
    const id = this._id++, pos = plus(best.w.pos, v((best.rohr % 4 - 1.5) * 9, 0, (best.rohr >> 2) * 12 - 6));
    this.abfang.push({ id, zielId: s.zielId, spurId: s.id, pos, vel: v(0, 32, 0), alter: 0, phase: 'start', brennt: true, treffpunkt: best.t.pos, restzeit: best.t.in, naechste: Infinity, wende: false, wenden: 0, zweit: AR.zweitDauer, getaeuscht: 0, knapp: this.z() < 0.24, fehler: v(this.gauss(), this.gauss(), this.gauss()) });
    s.beschossen++; s.stufe = 'beschossen'; this.zahlen.gestartet++;
    this.melde('start', { id, pos: { ...pos }, werfer: best.w.id, klasse: s.klasse });
    return true;
  }

  // ---------- Abfangraketen ----------
  // Eine Zeitscheibe Flug: zum Treffpunkt lenken, dann Schub, Luftwiderstand und Kurvenverlust.
  // Wird auch für die Vorausschau benutzt, deshalb gilt für beide dieselbe Physik.
  _lenke(a, basis, dt, nah) {
    const tempo = Math.max(1, laenge(a.vel)), dichte = luft(a.pos.y), brennt = a.alter < AR.schub;
    const rest = this._treffzeit(a, basis, tempo), p = this.vorhersage(basis, rest), boden = Math.max(0, hoehe(p.x, p.z));
    if (p.y < boden + 40) p.y = boden + 60;
    a.treffpunkt = p; a.restzeit = rest;
    const wunsch = plus(minus(p, a.pos), a.fehler, nah ? 7.5 : 0), eben = Math.hypot(wunsch.x, wunsch.z);
    if (!nah && !a.wende && eben > 5000) wunsch.y += eben * 0.16;     // hoch steigen, dünne Luft bremst weniger
    if (a.wende) { const h = a.pos.y - Math.max(0, hoehe(a.pos.x, a.pos.z)); if (h < 260) wunsch.y += eben * (260 - h) / 500; }   // in der Kurve nicht in den Boden
    const griff = AR.quer * klemme((tempo / 720) ** 2, 0.3, 1) * klemme(dichte * 1.7, 0.45, 1);
    const alt = einheit(a.vel); a.vel = drehe(a.vel, wunsch, (a.alter < 2.6 ? 1.5 : griff / tempo) * dt);
    const r = einheit(a.vel), dreh = Math.acos(klemme(punkt(alt, r), -1, 1)) / dt;
    // Zweite Zündung: ein kleiner Treibstoffrest, einmalig, erst wenn die Nase wieder zum Ziel zeigt (früher würde nur die Kurve weiter)
    let schub = brennt ? AR.beschl : 0; if (a.wende && !brennt && a.zweit > 0 && punkt(r, einheit(wunsch)) > 0.97) { a.zweit -= dt; schub = AR.zweitBeschl; }
    a.brennt = schub > 0;
    const kurve = a.alter < 2.6 ? 0 : dreh * tempo * 0.11;            // enge Kurven kosten Tempo
    const dv = schub - AR.bremse * dichte * tempo * tempo * (brennt ? 0.3 : 1) - G * r.y - kurve;
    a.vel = plus(a.vel, r, dv * dt);
  }

  // Kann diese Rakete ein Ziel mit ihrem Restschwung noch erreichen? Fliegt es in Gedanken einmal durch.
  schafftEs(a, ziel) {
    const b = { pos: { ...a.pos }, vel: { ...a.vel }, alter: a.alter, wende: 1, zweit: a.zweit, fehler: v() }, z = { pos: { ...ziel.pos }, vel: { ...ziel.vel }, klasse: ziel.klasse || ziel.art }, dt = 0.12;
    for (let t = 0; t < 36; t += dt) {
      this._lenke(b, z, dt, false); const vorher = minus(b.pos, z.pos); b.alter += dt; b.pos = plus(b.pos, b.vel, dt); z.pos = this.vorhersage(z, dt); if (z.klasse === 'ballist') z.vel.y -= G * dt;
      const rv = minus(b.vel, z.vel), tn = klemme(-punkt(vorher, rv) / (punkt(rv, rv) || 1), 0, dt);
      if (t > 0.6 && laenge(plus(vorher, rv, tn)) < 45) return t;
      if (laenge(b.vel) < AR.wendeTempo + 25 || b.alter > AR.wendeLeben || b.pos.y < Math.max(0, hoehe(b.pos.x, b.pos.z)) + 8 || z.pos.y < Math.max(0, hoehe(z.pos.x, z.pos.z))) return 0;
    }
    return 0;
  }

  // Vorbeigeflogen: umdrehen, wenn es physikalisch reicht, sonst Selbstzerstörung
  _vorbei(a, t, koeder) {
    a.getaeuscht = 0; const sek = t && a.wenden < 3 ? this.schafftEs(a, t) : 0;
    if (sek) { a.wende = true; a.wenden++; a.phase = 'wende'; a.knapp = this.z() < 0.12; a.naechste = Infinity; a.fehler = v(this.gauss(), this.gauss(), this.gauss()); this.zahlen.wenden++; this.melde('vorbei', { id: a.id, zielId: a.zielId, pos: { ...a.pos }, koeder, sek }); return; }
    a.aus = 'verfehlt'; this.melde('verfehlt', { id: a.id, zielId: a.zielId, pos: { ...a.pos }, koeder, tempo: laenge(a.vel) });
  }

  _abfangSchritt(a, dt) {
    a.alter += dt;
    const t = this.ziele.find(q => q.id === a.zielId && q.lebt), spur = this.spurVon(a.zielId);
    if (!t && !a.getaeuscht) {                             // Ziel schon weg: ein anderes übernehmen, wenn der Schwung reicht
      const frei = this.spuren.filter(s => s.fest && !s.freund && s.rang > 0 && !this.abfang.some(q => q !== a && q.zielId === s.zielId)).sort((x, y) => y.rang - x.rang).slice(0, 4);
      const neu = a.alter > 2 && frei.find(s => this.schafftEs(a, s));
      if (neu) { a.zielId = neu.zielId; a.spurId = neu.id; a.naechste = Infinity; a.wende = true; a.phase = 'wende'; this.melde('umgelenkt', { id: a.id, klasse: neu.klasse }); }
      else { a.aus = 'zerstoert'; this.melde('selbstzerstoerung', { id: a.id, pos: { ...a.pos } }); }
      return;
    }
    const koeder = a.getaeuscht && this.koeder.find(k => k.id === a.getaeuscht);
    if (a.getaeuscht && !koeder) { this._vorbei(a, t, true); return; }
    const tempo = Math.max(1, laenge(a.vel)), wahr = koeder || t;
    if (a.alter < AR.kippen) a.vel.y += AR.beschl * 0.75 * dt;      // senkrecht aus dem Rohr
    else {
      // Erst führt das Bodenradar (geschätzte Spur), auf den letzten Kilometern sieht die Rakete selbst –
      // aber nur nach vorne. Beim Umdrehen muss wieder das Radar helfen.
      const vorn = punkt(einheit(a.vel), einheit(minus(wahr.pos, a.pos))) > 0.25, nah = vorn && abstand(wahr.pos, a.pos) < 4200;
      a.phase = nah ? 'endanflug' : a.wende ? 'wende' : 'flug';
      // Bei einem knappen Ausweichen reagiert die Rakete zu spät und fliegt die letzte knappe Sekunde geradeaus
      const zuSpaet = nah && a.knapp && t && t.art === 'jet' && !koeder && abstand(t.pos, a.pos) / Math.max(1, laenge(minus(a.vel, t.vel))) < 0.95;
      if (zuSpaet) { a.brennt = false; a.restzeit = Math.min(a.restzeit, 0.9); a.vel = plus(a.vel, einheit(a.vel), -AR.bremse * luft(a.pos.y) * tempo * tempo * dt); } else this._lenke(a, nah || !spur ? { pos: wahr.pos, vel: wahr.vel, klasse: t ? t.art : 'jet' } : spur, dt, nah);
    }
    const altPos = a.pos; a.pos = plus(a.pos, a.vel, dt);
    // Kleinster Abstand innerhalb dieses Zeitschritts (beide bewegen sich sehr schnell)
    const rel = minus(altPos, plus(wahr.pos, wahr.vel, -dt)), rv = minus(a.vel, wahr.vel);
    const tn = klemme(-punkt(rel, rv) / (punkt(rv, rv) || 1), 0, dt), nahste = laenge(plus(rel, rv, tn));
    if (a.alter > 1.2 && nahste < AR.zuender) {
      if (koeder) { this._vorbei(a, t, true); return; }     // durch den Täuschkörper hindurch
      a.aus = 'treffer'; if (a.wenden) this.zahlen.zweiterAnlauf++;
      this._zerstoere(t, plus(wahr.pos, wahr.vel, tn - dt), 'rakete', a); return;
    }
    const weit = abstand(wahr.pos, a.pos);
    if (a.phase === 'endanflug') a.naechste = Math.min(a.naechste, weit);
    if (a.naechste < 1500 && weit > a.naechste + 160) { this._vorbei(a, t, !!koeder); return; }
    const leben = a.wende ? AR.wendeLeben : AR.leben, mindest = a.wende ? AR.wendeTempo : AR.minTempo;
    if (a.alter > leben || (a.alter > 9 && tempo < mindest) || a.pos.y < Math.max(0, hoehe(a.pos.x, a.pos.z)) + 2) {
      a.aus = 'verfehlt'; this.melde('verfehlt', { id: a.id, zielId: a.zielId, pos: { ...a.pos }, tempo });
    }
  }

  // Frühester Zeitpunkt, zu dem die Rakete dort sein kann, wo das Ziel dann ist
  _treffzeit(a, basis, tempo) {
    const schubRest = Math.max(0, AR.schub - a.alter), k = AR.bremse * luft(a.pos.y);
    const weg = t => {
      const b = Math.min(t, schubRest), s1 = tempo * b + 0.46 * AR.beschl * b * b;
      return t <= schubRest ? s1 : s1 + Math.log(1 + k * (tempo + 0.92 * AR.beschl * b) * (t - b)) / k;
    };
    const fehlt = t => abstand(this.vorhersage(basis, t), a.pos) - weg(t);
    if (fehlt(0) <= 0) return 0;
    let hi = 0; for (let t = 0.25; t <= 42; t += t < 4 ? 0.25 : 0.75) if (fehlt(t) <= 0) { hi = t; break; }
    if (!hi) return klemme(abstand(basis.pos, a.pos) / Math.max(400, tempo), 0, 20);
    let lo = Math.max(0, hi - 0.75);
    for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (fehlt(m) <= 0) hi = m; else lo = m; }
    return hi;
  }

  _zerstoere(t, pos, womit, a) {
    t.lebt = false; this.zahlen.abgeschossen++; if (womit === 'rakete') this.zahlen.treffer++;
    this.melde('treffer', { id: a?.id, zielId: t.id, art: t.art, pos: { ...pos }, vel: { ...t.vel }, womit });
  }

  // ---------- Kanonen: letzte Verteidigung direkt an der Stadt ----------
  _kanoneSchritt(k, dt) {
    k.feuert = false;
    let t = this.ziele.find(q => q.id === k.ziel && q.lebt);
    if (!t || abstand(t.pos, k.pos) > 2600) {
      // Die Kanone hat ein eigenes kleines Radar und braucht das große nicht
      t = this.automatik ? this.ziele.filter(q => q.lebt && q.art !== 'zivil' && abstand(q.pos, k.pos) < 2500).sort((a, b) => abstand(a.pos, k.pos) - abstand(b.pos, k.pos))[0] : null;
      k.ziel = t ? t.id : null;
    }
    k.hitze = Math.max(0, k.hitze - dt * 0.35);
    if (!t) return;
    const flug = abstand(t.pos, k.pos) / 1000, soll = einheit(minus(plus(t.pos, t.vel, flug), k.pos));
    k.richtung = drehe(k.richtung, soll, 2.6 * dt);
    if (punkt(einheit(k.richtung), soll) < 0.998 || k.ueberhitzt) { if (k.hitze < 0.35) k.ueberhitzt = false; return; }
    k.feuert = true; k.hitze += dt * 0.8; if (k.hitze > 1) k.ueberhitzt = true;
    const proSek = { drohne: 0.75, bombe: 0.4, marsch: 0.38, ballist: 0.12, jet: 0.4 }[t.art] || 0;
    if (this.z() < proSek * dt * weich(2700, 900, abstand(t.pos, k.pos)) * 1.6) this._zerstoere(t, t.pos, 'kanone');
  }

  schritt(dt) {
    this.zeit += dt;
    if (!this.vorbei && !this.plan.length && !this.ziele.some(t => t.art !== 'zivil')) {
      if (this._lief) { this._lief = false; this.pause = 5; this.stadt.leben = Math.min(100, this.stadt.leben + (this.welle < 8 ? 6 : 3)); this.melde('geschafft', { nummer: this.welle }); }
      this.pause -= dt;
      if (this.pause <= 0) { this.naechsteWelle(); this._lief = true; }
    }
    this.plan = this.plan.filter(p => { if (p.bei > this.zeit) return true; this._erzeuge(p.art, p.winkel); return false; });
    for (const t of [...this.ziele]) if (t.lebt) this._zielSchritt(t, dt);
    for (const k of this.koeder) { k.rest -= dt; k.vel.y -= G * 0.6 * dt; k.pos = plus(k.pos, k.vel, dt); }
    this.koeder = this.koeder.filter(k => k.rest > 0);
    this._radarSchritt(dt);
    this._leitstelle(dt);
    for (const a of [...this.abfang]) this._abfangSchritt(a, dt);
    this.abfang = this.abfang.filter(a => !a.aus);
    for (const k of this.kanonen) this._kanoneSchritt(k, dt);
    this.ziele = this.ziele.filter(t => t.lebt);
  }
}
