// Nimmt den Clip Bild für Bild auf (läuft nur über clip/aufnahme.py, nicht im Spiel)
import * as THREE from 'three';
import { Ton } from '../js/ton.js';
import { RATE } from '../js/klang.js';
const { sim, ansicht: A, anzeige } = window.__spiel, DT = 1 / 60, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), OBEN = V(0, 1, 0), misch = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
const B = 1080, H = 1920, blatt = document.createElement('canvas'); blatt.width = B; blatt.height = H; const c = blatt.getContext('2d'), protokoll = []; let rest = 0, bildNr = 0, plan, szene, kam;
A.dichte = 2; A.groesse(); anzeige.groesse(); document.body.classList.add('kino');
A._kamera = function (dt) { kam?.(dt); const k = this.kamera; this.beben *= Math.exp(-dt * 3.2); if (this.beben > 0.002) { const b = this.beben * 0.012; k.rotateX((Math.random() * 2 - 1) * b); k.rotateY((Math.random() * 2 - 1) * b); } k.updateMatrixWorld(); };
const M = () => A.modelle.get(szene.id), J = () => A.modelle.get(szene.ziel), K = A.kamera, seite = d => V().crossVectors(d, OBEN).normalize();
const vor = (bis, zeichnen) => { while (sim.zeit < bis - 1e-6) { if (zeichnen) schritt(1 / 30, 1); else { sim.schritt(DT); sim.ereignisseHolen(); } } };
function schritt(dt, tempo) { const spiel = dt * tempo, liste = []; rest += spiel; while (rest >= DT) { sim.schritt(DT); liste.push(...sim.ereignisseHolen()); rest -= DT; } A.ereignisse(liste); A.bild(sim, rest, spiel, dt); return liste; }

function text(zeilen, y, gross, dick = 800) { c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 22; c.shadowOffsetY = 3; c.font = `${dick} ${gross}px -apple-system, "SF Pro Display", "Helvetica Neue", sans-serif`; c.letterSpacing = `${-gross * 0.02}px`; zeilen.forEach((z, i) => { for (let k = 0; k < 2; k++) c.fillText(z, B / 2, y + i * gross * 1.14); }); c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; }

// ---------- Kamerafahrten ----------
const glatt = (v, ziel, dt, k) => v.lerp(ziel, 1 - Math.exp(-dt * k));
const einstellungen = {
  // 1: am Jet, die Rakete kommt frontal, verfehlt ihn und rast an der Kamera vorbei
  vorbei() { const r = M().p.clone().sub(J().p).normalize(), s = seite(r), blick = J().p.clone().addScaledVector(r, 5); return dt => { const m = M(), j = J(), durch = sim.zeit > szene.vorbei - 0.12; if (j) K.position.copy(j.p).addScaledVector(r, -4.3).addScaledVector(s, 0.75).add(V(0, 2.3, 0)); const z = durch && m ? m.p.clone() : j.p.clone().addScaledVector(r, 4.2).add(V(0, 0.9, 0)); glatt(blick, z, dt, durch ? 7 : 20); K.lookAt(blick); }; },
  // 2: seitlich vor der Rakete, man sieht die Kurve in der Rauchspur
  kurve() { const pos = V(), blick = V(); let neu = true; return dt => { const m = M(); if (!m) return; const s = seite(m.d), p = m.p.clone().addScaledVector(m.d, 2.7).addScaledVector(s, 1.7).add(V(0, 1.15, 0)), b = m.p.clone().addScaledVector(m.d, -0.9); if (neu) { pos.copy(p); blick.copy(b); neu = false; } const d = p.clone().sub(m.p); if (!this_d) this_d = d.clone(); glatt(this_d, d, dt, 3.2); K.position.copy(m.p).add(this_d); K.lookAt(b); }; },
  // 3: dahinter, der Jet voraus, die zweite Zündung schiebt
  jagd() { let blick = null; return dt => { const m = M(), j = J(); if (!m || !j) return; const b = j.p.clone().sub(m.p).normalize().lerp(m.d, 0.06).normalize(); blick ? glatt(blick, b, dt, 9).normalize() : blick = b; K.position.copy(m.p).addScaledVector(blick, -2.9).addScaledVector(seite(blick), 0.42).add(V(0, 1.2, 0)); K.lookAt(m.p.clone().addScaledVector(blick, 7).add(V(0, 0.35, 0))); }; },
  // 4: schräg vor dem Jet, die Rakete holt ihn von hinten ein; beim Treffer geht die Kamera auf Abstand
  treffer() { let halt = null, wo = null, r = null; return dt => { const m = M(), j = J(); if (j && m) { r = m.p.clone().sub(j.p).normalize(); wo = j.p.clone(); const s = seite(r); K.position.copy(j.p).addScaledVector(r, -3.7).addScaledVector(s, 1.9).add(V(0, 0.75, 0)); K.lookAt(j.p.clone().addScaledVector(r, 1.4)); } else { if (!halt) halt = wo.clone().addScaledVector(r, -15).add(V(3, 2.2, 0)); halt.addScaledVector(r, -dt * 2.2); K.position.copy(halt); K.lookAt(wo); } }; },
  // 5: Übersicht im Großkampf
  weit() { let az = 0.16; return dt => { az += dt * 0.018; const p = V(Math.sin(az) * Math.cos(0.13), Math.sin(0.13), Math.cos(az) * Math.cos(0.13)).multiplyScalar(100).add(V(4, 24, -14)); K.position.copy(p); K.lookAt(4, 24, -14); }; },
};
let this_d = null;

window.clipStart = (s) => {
  szene = s; sim.seed = s.seed; sim.neustart(); A.leeren(); sim.pause = 1e9; sim.angriff('jet', 3); rest = 0; kam = () => { K.position.set(0, 60, 0); K.lookAt(0, 50, -100); };
  vor(s.vorbei - 13); vor(s.vorbei - 0.85, true); const t = s.treffer, zuend = s.zuendung;
  // [Kamera, bis Spielzeit, Tempo je Spielzeit, Text]
  plan = [
    { k: 'vorbei', bis: s.vorbei + 0.62, tempo: z => { const d = z - s.vorbei; return d < -0.55 ? 0.6 : d < 0.12 ? 0.3 : 0.62; }, text: () => { text(['my missiles come', 'back if they miss'], 330, 84); text(['air defense game I built'], 520, 44, 600); } },
    { k: 'kurve', bis: zuend - 0.25, tempo: () => s.kurveTempo, text: () => text(['turning around'], 330, 76) },
    { k: 'jagd', bis: t - 0.95, tempo: () => s.jagdTempo, text: () => text(['second engine burn'], 330, 76) },
    { k: 'treffer', dauer: 3.2, tempo: z => z < t - 0.3 ? 0.6 : z < t ? 0.3 : 0.42, text: () => {} },
    { k: 'weit', dauer: 4.4, tempo: () => 1, marken: true, start: () => { sim.seed = 21; sim.neustart(); A.leeren(); rest = 0; document.body.classList.remove('kino'); anzeige.ohneText = true; sim.pause = 1e9; sim.angriff('jet', 5); sim.angriff('ballist', 4, 15); sim.angriff('drohne', 8); sim.angriff('marsch', 4); sim.angriff('ballist', 3, 24); vor(38); const w = kam; vor(56.5, true); }, text: () => text(['should I put it online?'], 330, 84) },
  ]; plan.i = -1; naechste(); protokoll.length = 0; bildNr = 0; return plan.length;
};
let seit = 0; const naechste = () => { const p = plan[++plan.i]; if (!p) return false; seit = 0; this_d = null; if (p.start) { kam = einstellungen[p.k](); p.start(); } kam = einstellungen[p.k](); p.ab = bildNr; return true; };
// nimmt n Bilder auf; Rückgabe: Liste JPEG (Base64), leer = fertig
window.clipBilder = (n, guete = 0.93) => {
  const aus = []; while (n-- > 0) {
    let p = plan[plan.i]; if (!p) break; if ((p.bis && sim.zeit >= p.bis) || (p.dauer && seit >= p.dauer)) { if (!naechste()) break; p = plan[plan.i]; }
    const tempo = p.tempo(sim.zeit), liste = schritt(1 / 60, tempo); seit += 1 / 60;
    c.drawImage(A.r.domElement, 0, 0, B, H); if (p.marken || plan.i < 3) { anzeige.gewaehlt = null; A.kam.zielId = szene.ziel; anzeige.marke(); c.drawImage(anzeige.marken, 0, 0, B, H); } p.text();
    const o = v => ({ x: v.x, y: v.y, z: v.z }); protokoll.push({ e: liste.map(e => ({ typ: e.typ, art: e.art, klasse: e.klasse, freund: e.freund, pos: e.pos && o(e.pos) })), tempo, m: Array.from(K.matrixWorld.elements), ziele: sim.ziele.map(t => ({ art: t.art, pos: o(t.pos), vel: o(t.vel) })), abfang: sim.abfang.map(a => ({ brennt: a.brennt, pos: o(a.pos), vel: o(a.vel) })), kanonen: sim.kanonen.map(k => ({ feuert: k.feuert, pos: o(k.pos) })) });
    bildNr++; aus.push(blatt.toDataURL('image/jpeg', guete).slice(23)); }
  return aus;
};
window.clipStand = () => ({ bild: bildNr, i: plan.i, zeit: sim.zeit, ab: plan.map(p => p.ab) });
// Ton aus dem Protokoll rechnen, ohne etwas abzuspielen
window.clipTon = async () => {
  const dauer = protokoll.length / 60 + 0.4, off = new OfflineAudioContext(2, Math.ceil(dauer * RATE), RATE), ton = new Ton(); ton.wecken(off); while (!ton.bereit) await new Promise(r => setTimeout(r, 20));
  // Das Wusch hat seine Spitze nach 0,42 s: so früh starten, dass sie auf den Vorbeiflug an der Kamera fällt
  let nah = 1e9, wo = 0; for (let i = 0; i < plan[1].ab + 20; i++) { const p = protokoll[i]; for (const a of p.abfang) { const d = Math.hypot(a.pos.x / 100 - p.m[12], a.pos.y / 100 - p.m[13], a.pos.z / 100 - p.m[14]); if (d < nah) { nah = d; wo = i; } } }
  let ev = null; for (const p of protokoll.slice(0, plan[2].ab)) { const k = p.e.findIndex(e => e.typ === 'vorbei'); if (k >= 0) ev = p.e.splice(k, 1)[0]; }
  const hoch = 0.55 + 0.45 * 0.4, fr = Math.max(0, Math.round(wo - 0.42 / hoch * 60)); if (ev) { const p = protokoll[wo], a = p.abfang.reduce((x, y) => { const d = q => Math.hypot(q.pos.x / 100 - p.m[12], q.pos.y / 100 - p.m[13], q.pos.z / 100 - p.m[14]); return d(x) < d(y) ? x : y; }); protokoll[fr].e.push({ typ: 'vorbei', pos: a.pos, vorlauf: true }); } window.clipWusch = { vorbeiflug: wo / 60, start: fr / 60, abstand: nah };
  const anzeigeToene = new Set(['entdeckt', 'erkannt', 'geschafft', 'verloren']);
  for (let i = 0; i < protokoll.length; i += 2) { const p = protokoll[i], q = protokoll[i + 1]; off.suspend(Math.max(0, i / 60)).then(() => { const kamera = { matrixWorld: { elements: p.m } }; ton.hoerer(kamera); for (const e of [...p.e, ...(q?.e || [])]) if (!anzeigeToene.has(e.typ)) ton.ereignis(e, null, p.tempo); ton.bild(p, kamera, Math.min(1.1, p.tempo), 0); off.resume(); }); }
  const b = await off.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1), aus = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { aus[i * 2] = l[i] * 32000; aus[i * 2 + 1] = r[i] * 32000; } let s = ''; const u = new Uint8Array(aus.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
};
// Wann zündet die Rakete zum zweiten Mal?
window.clipSuche = s => { sim.seed = s.seed; sim.neustart(); sim.pause = 1e9; sim.angriff('jet', 3); let z = 0, tr = 0, min = 1e9, vz = 0; while (sim.zeit < s.vorbei + 30 && !tr) { sim.schritt(DT); const a = sim.abfang.find(q => q.id === s.id), t = sim.ziele.find(q => q.id === s.ziel); if (a && t && !a.wende) { const d = Math.hypot(a.pos.x - t.pos.x, a.pos.y - t.pos.y, a.pos.z - t.pos.z); if (d < min) { min = d; vz = sim.zeit; } } if (a?.wende && a.brennt && !z) z = sim.zeit; for (const e of sim.ereignisseHolen()) if (e.typ === 'treffer' && e.id === s.id) tr = e.zeit; } return { ...s, vorbei: vz, nah: Math.round(min), zuendung: z || tr - 3, treffer: tr }; };
window.clipBereit = true;
