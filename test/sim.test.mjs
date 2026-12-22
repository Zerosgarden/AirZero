import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../js/simulation.js';
import { hoehe, freieSicht, STADT, STELLUNG } from '../js/gelaende.js';
const DT = 1 / 60;
const lauf = (sim, sek, je) => { const alle = []; for (let i = 0; i < sek / DT; i++) { sim.schritt(DT); const e = sim.ereignisseHolen(); alle.push(...e); je?.(sim, e); } return alle; };

test('Stadt und Stellung liegen an Land, Norden ist Meer', () => {
  assert.ok(hoehe(STADT.x, STADT.z) > 5); assert.ok(hoehe(STELLUNG.x, STELLUNG.z) > 200); assert.ok(hoehe(0, -14000) < 0);
});
test('Berge verdecken das Radar', () => {
  let zu = 0, offen = 0; const r = { x: STELLUNG.x, y: hoehe(STELLUNG.x, STELLUNG.z) + 32, z: STELLUNG.z };
  for (let w = -1.2; w < 1.2; w += 0.05) { const x = Math.sin(w) * 24000, z = -Math.cos(w) * 24000, y = Math.max(0, hoehe(x, z)); freieSicht(r, { x, y: y + 85, z }) ? offen++ : zu++; assert.ok(freieSicht(r, { x, y: 9000, z })); }
  assert.ok(zu > 3 && offen > 3, `verdeckt ${zu}, offen ${offen}`);
});
test('Zivilflugzeuge werden nie beschossen, auch nicht von Hand', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const sim = new Simulation({ seed }); sim.pause = 1e9; sim.angriff('zivil', 2); let gesehen = false;
    const e = lauf(sim, 120, s => { for (const q of s.spuren) if (q.freund) { gesehen = true; assert.equal(s.freigeben(q.id), false); } });
    assert.ok(gesehen); assert.ok(!e.some(x => x.typ === 'start' || x.typ === 'treffer'));
  }
});
test('Erst entdeckt, dann erkannt, dann Start, dann Treffer', () => {
  const sim = new Simulation({ seed: 3 }); sim.pause = 1e9; sim.angriff('jet', 1);
  const t = lauf(sim, 150).map(e => e.typ); const i = n => t.indexOf(n);
  assert.ok(i('entdeckt') < i('erkannt') && i('erkannt') < i('start') && i('start') < i('treffer'), t.join(' '));
});
test('Automatik aus = kein Schuss', () => {
  const sim = new Simulation({ seed: 5 }); sim.pause = 1e9; sim.automatik = false; sim.angriff('marsch', 3);
  assert.ok(!lauf(sim, 170).some(e => e.typ === 'start' || e.typ === 'treffer'));
});
test('Keine kaputten Zahlen in 10 Minuten', () => {
  const sim = new Simulation({ seed: 9 });
  lauf(sim, 600, s => { for (const o of [...s.ziele, ...s.abfang, ...s.spuren]) assert.ok(Number.isFinite(o.pos.x + o.pos.y + o.pos.z + o.vel.x + o.vel.y + o.vel.z)); });
});
test('Marschflugkörper fliegen über Berge statt dagegen', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const sim = new Simulation({ seed: seed * 77 }); sim.pause = 1e9; sim.automatik = false; sim.angriff('marsch', 3);
    for (const e of lauf(sim, 170)) if (e.typ === 'einschlag') assert.ok(Math.hypot(e.pos.x, e.pos.z) < 3200, `Aufprall ${Math.hypot(e.pos.x, e.pos.z).toFixed(0)} m vor der Stadt, Startwert ${seed}`);
  }
});

// Rakete, die gerade am Ziel vorbeigeflogen ist
const daneben = (art, tempo, zielVel) => { const sim = new Simulation({ seed: 2 }); sim.pause = 1e9; const a = { pos: { x: 0, y: 3000, z: -12300 }, vel: { x: 0, y: 0, z: -tempo }, alter: 14, zweit: 3.2 }; return sim.schafftEs(a, { art, pos: { x: 0, y: 3000, z: -12000 }, vel: zielVel }); };
test('Umkehren nur, wenn der Schwung reicht', () => {
  assert.ok(daneben('drohne', 850, { x: 0, y: 0, z: 105 }) > 0, 'schnelle Rakete, langsame Drohne: geht');
  assert.equal(daneben('jet', 300, { x: 0, y: 0, z: 270 }), 0, 'Rakete fast stehen geblieben: geht nicht');
  assert.equal(daneben('ballist', 850, { x: 0, y: -600, z: 800 }), 0, 'ballistische Rakete ist längst weg');
});
test('Umkehrende Raketen holen sich ihr Ziel wirklich und werden dabei langsamer', () => {
  let wenden = 0, geholt = 0;
  for (let seed = 1; seed <= 14; seed++) { const sim = new Simulation({ seed: seed * 53 }); sim.pause = 1e9; sim.angriff('jet', 4); sim.angriff('drohne', 6); const start = new Map();
    lauf(sim, 130, (s, e) => { for (const x of e) if (x.typ === 'vorbei') { const a = s.abfang.find(q => q.id === x.id); start.set(x.id, Math.hypot(a.vel.x, a.vel.y, a.vel.z)); } for (const a of s.abfang) if (start.has(a.id) && a.phase === 'wende') assert.ok(Math.hypot(a.vel.x, a.vel.y, a.vel.z) <= start.get(a.id) + 780); });
    wenden += sim.zahlen.wenden; geholt += sim.zahlen.zweiterAnlauf; }
  assert.ok(wenden >= 3 && geholt >= 1, `${wenden} umgedreht, ${geholt} im zweiten Anlauf getroffen`);
});

test('Raketen zischen auch mal knapp am Jet vorbei', () => {
  let knapp = 0; const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  for (let seed = 1; seed <= 8; seed++) { const sim = new Simulation({ seed }); sim.pause = 1e9; sim.angriff('jet', 3); const nah = new Map();
    lauf(sim, 110, (s, e) => { for (const a of s.abfang) { const t = s.ziele.find(q => q.id === a.zielId); if (t) nah.set(a.id, Math.min(nah.get(a.id) ?? 1e9, d(a.pos, t.pos))); } for (const x of e) if ((x.typ === 'vorbei' || x.typ === 'verfehlt') && nah.get(x.id) < 150) knapp++; }); }
  assert.ok(knapp >= 3, `nur ${knapp} knappe Vorbeiflüge`);
});

test('Neustart ergibt exakt dasselbe Spiel wie ein frisches', () => {
  const alt = new Simulation({ seed: 4 }); lauf(alt, 47.3); alt.neustart(); const frisch = new Simulation({ seed: 4 });
  const kurz = e => e.map(x => x.typ + x.zeit.toFixed(3)).join(); assert.equal(kurz(lauf(alt, 90)), kurz(lauf(frisch, 90)));
});
