// Radarschirm, Zielmarken im Bild, Liste und Funkzeile
import { hoehe, landTiefe, STADT } from './gelaende.js';
import { ARTEN, RADAR_WEITE } from './simulation.js';

const $ = id => document.getElementById(id);
const HELL = '238,242,246', FEIND = '255,106,85', ZIVIL = '125,183,255';
const km = m => (m / 1000).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
const weit = p => Math.hypot(p.x - STADT.x, p.z - STADT.z);
const NAME = Object.fromEntries(Object.entries(ARTEN).map(([k, a]) => [k, a.name]));

export class Anzeige {
  constructor(sim, ansicht) { this.sim = sim; this.ansicht = ansicht; this.gewaehlt = null; this.funkRest = 0; this.funkRang = 0; this.listeUhr = 0; this.zeilen = new Map(); this.marken = $('marken'); this.mc = this.marken.getContext('2d'); this.schirm = $('schirm'); this.sc = this.schirm.getContext('2d'); this.groesse(); }

  groesse() {
    const d = Math.min(devicePixelRatio || 1, 2); this.d = d; this.marken.width = innerWidth * d; this.marken.height = innerHeight * d;
    const g = this.schirm.clientWidth || 236; this.sg = g; this.schirm.width = this.schirm.height = g * d; this._karte();
  }

  _karte() {                                               // Küste und Berge als blasse Karte
    const n = Math.round(this.sg * this.d), k = this.karte = document.createElement('canvas'); k.width = k.height = n; const c = k.getContext('2d'), b = c.createImageData(n, n), R = this.sim.radar.pos, W = RADAR_WEITE * 1.04;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1, r = Math.hypot(u, v), q = (j * n + i) * 4; if (r > 1) continue;
      const x = R.x + u * W, z = R.z + v * W, land = landTiefe(x, z) > 0, h = land ? hoehe(x, z) : 0, hang = land ? (h - hoehe(x + 900, z + 900)) * 0.014 : 0, stadt = Math.hypot(x, z) < STADT.radius;
      const g = land ? 32 + h * 0.02 + Math.max(-14, Math.min(26, hang)) + (stadt ? 34 : 0) : 13;
      b.data.set([g * 0.80, g * 0.98, g * 1.22, 222 * Math.min(1, (1 - r) * n * 0.5)], q);
    }
    c.putImageData(b, 0, 0);
  }

  radarschirm() {
    const c = this.sc, d = this.d, g = this.sg, m = g / 2, s = this.sim, R = s.radar.pos, f = m / (RADAR_WEITE * 1.04); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, g, g); c.drawImage(this.karte, 0, 0, g, g);
    const P = p => [m + (p.x - R.x) * f, m + (p.z - R.z) * f];
    c.save(); c.beginPath(); c.arc(m, m, m - 1, 0, 7); c.clip();
    c.lineWidth = 1; c.strokeStyle = `rgba(${HELL},.11)`; for (const r of [10000, 20000, 30000]) { c.beginPath(); c.arc(m, m, r * f, 0, 7); c.stroke(); }
    const w = s.radar.winkel - Math.PI / 2, v = c.createConicGradient(w, m, m); v.addColorStop(0, `rgba(${HELL},0)`); v.addColorStop(0.80, `rgba(${HELL},0)`); v.addColorStop(1, `rgba(${HELL},.22)`); c.fillStyle = v; c.fillRect(0, 0, g, g);
    c.strokeStyle = `rgba(${HELL},.55)`; c.beginPath(); c.moveTo(m, m); c.lineTo(m + Math.cos(w) * m, m + Math.sin(w) * m); c.stroke();
    for (const t of s.spuren) {
      const farbe = t.freund ? ZIVIL : t.fest ? FEIND : HELL, alt = Math.max(0.35, 1 - t.seitMessung / 3.2);
      t.verlauf.forEach((p, i) => { const [x, y] = P(p); c.fillStyle = `rgba(${farbe},${0.10 + 0.24 * i / t.verlauf.length})`; c.beginPath(); c.arc(x, y, 1.2, 0, 7); c.fill(); });
      const [x, y] = P(t.pos); if (t.fest) { c.strokeStyle = `rgba(${farbe},${alt * 0.8})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + t.vel.x * f * 9, y + t.vel.z * f * 9); c.stroke(); }
      c.fillStyle = `rgba(${farbe},${alt})`; c.beginPath(); c.arc(x, y, t.klasse === 'drohne' ? 1.9 : 2.8, 0, 7); c.fill();
      if (t.id === this.gewaehlt) { c.strokeStyle = `rgba(${HELL},.95)`; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); }
    }
    for (const a of s.abfang) { const [x, y] = P(a.pos); c.strokeStyle = `rgba(${HELL},.9)`; c.lineWidth = 1.4; const l = Math.hypot(a.vel.x, a.vel.z) || 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x - a.vel.x / l * 5, y - a.vel.z / l * 5); c.stroke(); c.lineWidth = 1; }
    c.fillStyle = `rgba(${HELL},1)`; c.beginPath(); c.arc(m, m, 2, 0, 7); c.fill(); c.restore();
    c.font = '11px -apple-system, sans-serif'; c.fillStyle = `rgba(${HELL},.5)`; c.textAlign = 'center'; for (const r of [10, 20]) c.fillText(r + ' km', m, m + r * 1000 * f - 4);
  }

  marke() {
    const c = this.mc, d = this.d, A = this.ansicht, s = this.sim, kino = document.body.classList.contains('kino'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight); this.punkte = [];
    c.lineCap = 'round'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(3,7,14,.85)';
    const vorn = new Set(s.spuren.filter(t => t.fest && !t.freund).sort((a, b) => b.rang - a.rang).slice(0, 3).map(t => t.id)), belegt = [];
    for (const t of s.spuren) {
      if (kino && t.zielId !== A.kam.zielId) continue;
      const p = A.punkt(t.pos); if (!p.da) continue; const farbe = t.freund ? ZIVIL : FEIND, an = t.id === this.gewaehlt; this.punkte.push({ id: t.id, x: p.x, y: p.y });
      if (!t.fest) { c.strokeStyle = `rgba(${HELL},.6)`; c.lineWidth = 1.2; c.setLineDash([2, 4]); c.beginPath(); c.arc(p.x, p.y, 13, 0, 7); c.stroke(); c.setLineDash([]); continue; }
      if (t.klasse === 'ballist' && !kino) {                // vorausberechnete Bahn bis zum Einschlag
        c.strokeStyle = `rgba(${FEIND},.55)`; c.lineWidth = 1.2; c.setLineDash([3, 6]); c.beginPath(); c.moveTo(p.x, p.y); let e = null;
        for (let i = 1; i < 60; i++) { const q = s.vorhersage(t, i); if (q.y < 20) break; e = A.punkt(q); c.lineTo(e.x, e.y); } c.stroke(); c.setLineDash([]); if (e) { c.beginPath(); c.ellipse(e.x, e.y, 9, 4, 0, 0, 7); c.stroke(); }
      }
      const g = t.klasse === 'drohne' ? 8 : an || vorn.has(t.id) ? 15 : 12, l = g * 0.45; c.strokeStyle = `rgba(${farbe},${an ? 1 : 0.88})`; c.lineWidth = an ? 2.2 : 1.5; c.beginPath();
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(p.x + u * g, p.y + v * (g - l)); c.lineTo(p.x + u * g, p.y + v * g); c.lineTo(p.x + u * (g - l), p.y + v * g); } c.stroke();
      const frei = innerWidth <= 760 || p.x < innerWidth - 460 || p.y > 128 + Math.min(7, s.spuren.length) * 58;   // rechts steht schon die Liste
      if ((an || vorn.has(t.id) || t.freund) && !kino && frei && !this.ohneText) {
        const links = p.x > innerWidth - 175, x = p.x + (links ? -g - 9 : g + 9); let y = p.y; c.textAlign = links ? 'right' : 'left'; while (belegt.some(b => Math.abs(b.x - x) < 150 && Math.abs(b.y - y) < 33)) y += 34; belegt.push({ x, y });
        c.shadowBlur = 7; c.font = '550 13.5px -apple-system, sans-serif'; c.fillStyle = `rgb(${HELL})`; c.fillText(NAME[t.klasse], x, y - 8); c.font = '12.5px -apple-system, sans-serif'; c.fillStyle = `rgba(${HELL},.75)`;
        c.fillText(`${km(weit(t.pos))}, ${Math.round(Math.hypot(t.vel.x, t.vel.y, t.vel.z) * 3.6 / 10) * 10} km/h`, x, y + 8); c.shadowBlur = 0;
      }
    }
    if (!kino) for (const a of s.abfang) {
      if (!a.treffpunkt || a.phase === 'start') continue; const q = A.punkt(a.treffpunkt), p = A.punkt(a.pos); if (!q.da || !p.da) continue;
      c.strokeStyle = `rgba(${HELL},.34)`; c.lineWidth = 1; c.setLineDash([2, 5]); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); c.setLineDash([]); c.strokeStyle = `rgba(${HELL},.85)`; c.beginPath(); c.moveTo(q.x - 4, q.y - 4); c.lineTo(q.x + 4, q.y + 4); c.moveTo(q.x + 4, q.y - 4); c.lineTo(q.x - 4, q.y + 4); c.stroke();
    }
  }

  funk(text, rang = 1, dauer = 2.6) { if (this.funkRest > 0.6 && rang < this.funkRang) return; $('funk').textContent = text; $('funk').style.opacity = 1; this.funkRest = dauer; this.funkRang = rang; }

  ereignisse(liste) {
    for (const e of liste) {
      const sp = e.id && this.sim.spuren.find(s => s.id === e.id), kmh = e.tempo && Math.round(e.tempo * 3.6 / 50) * 50;
      if (e.typ === 'welle') this.funk(`Wave ${e.nummer} incoming`, 3);
      else if (e.typ === 'entdeckt') this.funk('Radar contact', 0, 1.6);
      else if (e.typ === 'erkannt') this.funk(e.freund ? 'Airliner identified, holding fire' : `${NAME[e.klasse]} identified${sp ? ', ' + km(weit(sp.pos)) + ' out' : ''}`, e.freund || e.klasse === 'ballist' ? 3 : 1);
      else if (e.typ === 'start') this.funk('Interceptor launched', 1, 1.8);
      else if (e.typ === 'treffer') this.funk(e.womit === 'kanone' ? `${NAME[e.art]} shot down by the guns` : `Hit: ${NAME[e.art].toLowerCase()} at ${km(e.pos.y)} altitude`, 2);
      else if (e.typ === 'vorbei') this.funk(e.koeder ? 'Fooled by a flare, turning back' : 'Missed, turning back for another try', 3, 3);
      else if (e.typ === 'umgelenkt') this.funk(`Target gone, interceptor redirected to a ${NAME[e.klasse].toLowerCase()}`, 2);
      else if (e.typ === 'verfehlt') this.funk(`${e.koeder ? 'Fooled by a flare' : 'Missed'}${kmh ? `, not enough speed left to turn back (${kmh} km/h)` : ''}`, 2);
      else if (e.typ === 'einschlag' && e.inStadt) this.funk(`City hit: ${NAME[e.art].toLowerCase()}`, 4, 3.2);
      else if (e.typ === 'geschafft') this.funk(`Wave ${e.nummer} cleared`, 4, 3.6);
      else if (e.typ === 'verloren') { const n = this.sim.zahlen.abgeschossen; $('endsatz').textContent = `You held out until wave ${e.welle} and shot down ${n} attacker${n === 1 ? '' : 's'}.`; setTimeout(() => { if (this.sim.vorbei) { $('ende').hidden = false; document.body.classList.add('vorbei'); } }, 1800); }
    }
  }

  tick(dt) {
    const s = this.sim; if (this.funkRest > 0 && (this.funkRest -= dt) <= 0) $('funk').style.opacity = 0;
    if ((this.listeUhr -= dt) > 0) return; this.listeUhr = 0.2;
    const setze = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }, feinde = s.spuren.filter(t => !t.freund), n = s.abfang.length;
    setze('welle', s.welle ? `Wave ${s.welle}` : 'Standby'); setze('satz', feinde.length ? `${feinde.length} target${feinde.length === 1 ? '' : 's'} on radar, ${n || 'no'} interceptor${n === 1 ? '' : 's'} in flight` : 'The sky is quiet');
    setze('stadt', Math.round(s.stadt.leben) + '%'); $('stadt').classList.toggle('knapp', s.stadt.leben < 40); setze('rohre', String(s.geladen())); $('rohre').classList.toggle('knapp', s.geladen() < 6); setze('abschuesse', String(s.zahlen.abgeschossen));
    if (this.gewaehlt && !s.spuren.some(t => t.id === this.gewaehlt)) this.gewaehlt = null;
    const platz = Math.max(2, Math.floor((innerHeight - 122 - 230) / 50)), oben = s.spuren.filter(t => t.fest).sort((a, b) => (b.id === this.gewaehlt) - (a.id === this.gewaehlt) || b.rang - a.rang).slice(0, Math.min(7, platz)), da = new Set();
    for (const t of oben) {
      da.add(t.id); let z = this.zeilen.get(t.id);
      if (!z) { z = document.createElement('li'); z.innerHTML = '<button class="zeile"><b></b><i></i><span></span><i class="rest"></i></button>'; z.firstChild.onclick = () => this.waehle(t.id); this.zeilen.set(t.id, z); }
      const [b, i, sp, r] = z.firstChild.children; b.textContent = NAME[t.klasse]; i.textContent = km(weit(t.pos)); sp.textContent = t.kehrtUm ? 'interceptor turning back' : { verfolgt: 'tracking', beschossen: t.beschossen > 1 ? `${t.beschossen} interceptors on the way` : 'interceptor on the way', zivil: 'civilian, holding fire' }[t.stufe] || ''; r.textContent = Number.isFinite(t.einschlagIn) && t.einschlagIn < 200 ? `${Math.round(t.einschlagIn)} s left` : '';
      z.className = (t.freund ? 'freund ' : '') + (t.id === this.gewaehlt ? 'gewaehlt' : '');
      let f = z.querySelector('.feuer'); const hand = !s.automatik && t.id === this.gewaehlt && !t.freund;
      if (hand && !f) { f = document.createElement('button'); f.className = 'feuer'; f.onclick = () => { if (!s.freigeben(t.id)) this.funk('Out of range or nothing loaded', 4, 1.8); }; z.append(f); }
      if (!hand && f) f.remove(); else if (f) f.textContent = t.beschossen ? 'Launch another' : 'Launch interceptor';
    }
    for (const [id, z] of this.zeilen) if (!da.has(id)) { z.remove(); this.zeilen.delete(id); }
    oben.forEach((t, i) => { const z = this.zeilen.get(t.id), l = $('liste'); if (l.children[i] !== z) l.insertBefore(z, l.children[i] || null); });
  }
  waehle(id) { this.gewaehlt = id; this.listeUhr = 0; this.beiWahl?.(id); }
  naechste(x, y, r = 34) { let b = null, w = r; for (const p of this.punkte || []) { const d = Math.hypot(p.x - x, p.y - y); if (d < w) { w = d; b = p.id; } } return b; }
  aufSchirm(x, y) { const m = this.sg / 2, f = m / (RADAR_WEITE * 1.04), R = this.sim.radar.pos; let b = null, w = 22; for (const t of this.sim.spuren) { const d = Math.hypot(m + (t.pos.x - R.x) * f - x, m + (t.pos.z - R.z) * f - y); if (d < w) { w = d; b = t.id; } } return b; }
}
