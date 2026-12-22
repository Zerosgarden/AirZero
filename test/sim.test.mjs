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
  const t = lauf(sim, 90).map(e => e.typ); const i = n => t.indexOf(n);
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
