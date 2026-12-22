import { Simulation } from './simulation.js';
import { Ansicht } from './ansicht.js';
import { Anzeige } from './anzeige.js';
import { Ton } from './ton.js';

const $ = id => document.getElementById(id), frage = new URLSearchParams(location.search), DT = 1 / 60;
const sim = new Simulation({ seed: Number(frage.get('seed')) || (Date.now() % 1e6) }), ansicht = new Ansicht($('bild')), anzeige = new Anzeige(sim, ansicht), ton = new Ton();
const stand = { tempo: 1, zeitlupe: false, kino: true, halt: false, regie: null, letztesKino: 0, rest: 0 };

// ---------- Kino-Kamera: springt kurz vor dem Treffer hinter die Rakete ----------
function regie(dt, liste) {
  const r = stand.regie; stand.letztesKino += dt;
  if (r) {
    r.zeit += dt; const a = sim.abfang.find(q => q.id === r.id); if (a?.wende) r.wende = true; r.eile = a?.phase === 'wende' || a?.restzeit > (a?.wende ? 1.6 : 2.1);
    if (!r.fertig && (!a || liste.some(e => e.id === r.id && ['treffer', 'verfehlt', 'selbstzerstoerung'].includes(e.typ)))) { r.fertig = true; r.nach = 1.9; const e = liste.find(q => q.id === r.id && q.pos && q.typ !== 'vorbei'); if (e?.pos) ansicht.kam.explosion = ansicht.kamera.position.clone().set(e.pos.x * 0.01, e.pos.y * 0.01, e.pos.z * 0.01); }
    if (r.fertig ? (r.nach -= dt) <= 0 : r.zeit > (r.wende ? 26 : 15)) { stand.regie = null; stand.letztesKino = 0; document.body.classList.remove('kino'); ansicht.frei(); }
    return;
  }
  if (!stand.kino || stand.letztesKino < 16 || ansicht.kam.ruhe < 5 || ansicht.kam.art !== 'frei' || sim.vorbei || !$('wissen').hidden) return;
  const a = sim.abfang.find(q => q.phase === 'endanflug' && !q.getaeuscht && q.restzeit > 0.9 && q.restzeit < 1.9 && sim.ziele.some(t => t.id === q.zielId && t.art !== 'drohne'));
  if (a) { stand.regie = { id: a.id, zeit: 0 }; document.body.classList.add('kino'); ansicht.folge(a.id, a.zielId); }
}

let vorher = performance.now(), mittel = 16, uhr = 0;
function bild(jetzt) {
  requestAnimationFrame(bild); const dt = Math.min(0.1, (jetzt - vorher) / 1000); vorher = jetzt; schrittBild(dt);
  // Wird es zu langsam, sinkt zuerst nur die Auflösung
  mittel += (dt * 1000 - mittel) * 0.04; if ((uhr += dt) > 2.5) { uhr = 0; const max = Math.min(devicePixelRatio || 1, 1.75); if (mittel > 21 && ansicht.dichte > 0.8) { ansicht.dichte = Math.max(0.8, ansicht.dichte * 0.86); ansicht.groesse(); } else if (mittel < 12 && ansicht.dichte < max) { ansicht.dichte = Math.min(max, ansicht.dichte * 1.08); ansicht.groesse(); } }
}
function schrittBild(dt) {
  const soll = stand.halt ? 0 : stand.regie ? (stand.regie.fertig ? 0.4 : stand.regie.eile ? 1.15 : 0.32) : stand.zeitlupe ? 0.25 : 1; stand.tempo = soll === 0 ? 0 : stand.tempo + (soll - stand.tempo) * Math.min(1, dt * 7);
  const spiel = dt * stand.tempo; stand.rest += spiel; const liste = []; while (stand.rest >= DT) { sim.schritt(DT); liste.push(...sim.ereignisseHolen()); stand.rest -= DT; }
  regie(dt, liste); ansicht.ereignisse(liste); anzeige.ereignisse(liste);
  for (const e of liste) ton.ereignis(e, sim, stand.tempo);
  ansicht.bild(sim, stand.rest, spiel, dt); ton.bild(sim, ansicht.kamera, stand.tempo, ansicht.kam.art === 'flug' ? ansicht.kameraTempo : 0); anzeige.marke(); anzeige.radarschirm(); anzeige.tick(dt);
}

// ---------- Bedienung ----------
const um = (id, fn) => { const k = $(id); k.onclick = () => { const an = k.getAttribute('aria-pressed') !== 'true'; k.setAttribute('aria-pressed', an); fn(an); }; };
um('automatik', an => { sim.automatik = an; anzeige.funk(an ? 'Autofire on' : 'Manual: click a target, then launch', 5, 3.2); });
um('zeitlupe', an => { stand.zeitlupe = an; }); um('kino', an => { stand.kino = an; }); um('ton', an => ton.schalte(an));
for (const k of document.querySelectorAll('#angriff button')) k.onclick = () => { sim.angriff(k.dataset.art, +k.dataset.n); if (!sim.vorbei) anzeige.funk('Attack inbound', 2, 1.8); };
const wissen = auf => { $('wissen').hidden = !auf; $('erklaer').setAttribute('aria-expanded', auf); if (auf) $('zu').focus(); };
$('erklaer').onclick = () => wissen($('wissen').hidden); $('zu').onclick = () => wissen(false);
$('nochmal').onclick = () => { const auto = sim.automatik; sim.seed = Date.now() % 1e6; sim.neustart(); sim.automatik = auto; ansicht.leeren(); fliegen(false); $('fliegen').setAttribute('aria-pressed', false); stand.regie = null; document.body.classList.remove('kino', 'vorbei'); $('ende').hidden = true; anzeige.gewaehlt = null; };
anzeige.beiWahl = () => {};
const b = $('bild'), finger = new Map(); let zug = 0, abstandAlt = 0;
b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); zug = 0; });
b.addEventListener('pointermove', e => { const f = finger.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; zug += Math.abs(dx) + Math.abs(dy);
  if (finger.size === 2) { const [p, q] = [...finger.values()], w = Math.hypot(p.x - q.x, p.y - q.y); if (abstandAlt) ansicht.zoome(abstandAlt / w); abstandAlt = w; } else if (zug > 4 && !stand.regie) { if (ansicht.kam.art === 'folgen') ansicht.frei(); ansicht.ziehe(dx, dy); } });
const los = e => { if (finger.delete(e.pointerId) && zug <= 6 && e.type === 'pointerup') { const id = anzeige.naechste(e.clientX, e.clientY); if (id) anzeige.waehle(id); else anzeige.gewaehlt = null; } if (finger.size < 2) abstandAlt = 0; };
b.addEventListener('pointerup', los); b.addEventListener('pointercancel', los);
b.addEventListener('wheel', e => { e.preventDefault(); ansicht.zoome(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
$('schirm').onclick = e => { const id = anzeige.aufSchirm(e.offsetX, e.offsetY); if (id) anzeige.waehle(id); };
// ---------- Selbst fliegen: WASD, Q runter, E hoch, Umschalt schneller, R zurück ----------
const TASTEN = { KeyW: ['vor', 1], KeyS: ['vor', -1], KeyD: ['rechts', 1], KeyA: ['rechts', -1], KeyE: ['hoch', 1], KeyQ: ['hoch', -1] }, unten = new Set();
const lenke = () => { const t = ansicht.tasten; t.vor = t.rechts = t.hoch = 0; for (const c of unten) t[TASTEN[c][0]] += TASTEN[c][1]; };
const fliegen = an => { if (an) { if (ansicht.kam.art === 'flug') return; if (stand.regie) { stand.regie = null; stand.letztesKino = 0; document.body.classList.remove('kino'); } ansicht.fliege(); } else if (ansicht.kam.art === 'flug') ansicht.heim(); const da = ansicht.kam.art === 'flug'; $('fliegen').setAttribute('aria-pressed', da); $('hinweis').textContent = da ? 'W A S D to fly, Q down, E up, Shift faster, drag to look around, R to go back' : 'Use W A S D, Q and E to fly around'; };
$('fliegen').onclick = () => { fliegen(ansicht.kam.art !== 'flug'); $('fliegen').blur(); };
const loslassen = () => { unten.clear(); ansicht.tasten.schnell = false; lenke(); };
addEventListener('keyup', e => { if (e.key === 'Meta') loslassen(); if (unten.delete(e.code)) lenke(); if (e.key === 'Shift') ansicht.tasten.schnell = false; });
addEventListener('blur', loslassen); b.addEventListener('contextmenu', e => e.preventDefault());
// Ton: erst nach der ersten Eingabe erlaubt, und still, wenn der Tab weg ist
for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => ton.wecken(), { capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) loslassen(); ton.ruhe(document.hidden); });
document.addEventListener('click', e => { if (e.target.closest('button')) ton.spiele('klick', { laut: 0.14, streu: 0 }); });
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return loslassen(); ansicht.tasten.schnell = e.shiftKey;
  if (TASTEN[e.code]) { if (sim.vorbei && !$('ende').hidden) return; e.preventDefault(); fliegen(true); unten.add(e.code); lenke(); return; }
  if (e.code === 'KeyR' && !e.repeat) return fliegen(false); if (e.code === 'KeyM' && !e.repeat) return $('ton').click();
  const n = '1234'.indexOf(e.key); if (n >= 0) document.querySelectorAll('#angriff button')[n].click(); else if (e.key === 'Escape') wissen(false); else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); stand.halt = !stand.halt; } });
addEventListener('resize', () => { ansicht.groesse(); anzeige.groesse(); });

window.__spiel = { sim, ansicht, anzeige, stand, ton, schrittBild };
if (frage.has('test')) schrittBild(1 / 60); else requestAnimationFrame(t => { vorher = t; bild(t); });
