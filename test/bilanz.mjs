// Trefferquote je Angreifer und wie weit man in den Wellen kommt.
// Ohne Angabe laufen alle Teile gleichzeitig in höchstens 4 eigenen Prozessen.
import { Simulation } from '../js/simulation.js';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const DT = 1 / 60, teil = process.argv[2], m = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
if (!teil) {
  const teile = ['wellen:1', 'wellen:2', 'wellen:3', 'wellen:4', 'wellen:5', 'wellen:6', 'jet', 'marsch', 'ballist', 'drohne'], aus = {};
  const einer = async () => { for (let t; (t = teile.shift());) aus[t] = await new Promise(r => execFile(process.execPath, [fileURLToPath(import.meta.url), t], (f, o, e) => r(o + e))); };
  await Promise.all([einer(), einer(), einer(), einer()]);
  for (const t of Object.keys(aus).sort()) process.stdout.write(aus[t]);
} else if (teil.startsWith('wellen')) {
  const ab = (+teil.split(':')[1] - 1) * 2, wellen = [];
  for (let seed = ab + 1; seed <= ab + 2; seed++) { const sim = new Simulation({ seed: seed * 31 }); while (!sim.vorbei && sim.zeit < 2400) { sim.schritt(DT); sim.ereignisseHolen(); } wellen.push(`Welle ${sim.welle} nach ${Math.round(sim.zeit / 60)} min${sim.vorbei ? '' : ' (steht noch)'}`); }
  console.log('Wellen  ', wellen.join(', '));
} else {
  let start = 0, treffer = 0, weg = 0, durch = 0, n = 0, kanone = 0, um = 0, zweit = 0; const weit = [];
  for (let seed = 1; seed <= 25; seed++) {
    const sim = new Simulation({ seed: seed * 77 }); sim.pause = 1e9; sim.angriff(teil, teil === 'drohne' ? 6 : 2);
    for (let i = 0; i < 200 / DT; i++) { sim.schritt(DT); for (const e of sim.ereignisseHolen()) {
      if (e.typ === 'auftauchen' && e.art === teil) n++;
      if (e.typ === 'start') start++;
      if (e.typ === 'treffer') { if (e.womit === 'rakete') { treffer++; weit.push(Math.hypot(e.pos.x, e.pos.z)); } else kanone++; if (e.art === teil) weg++; }
      if (e.typ === 'einschlag') durch++; } }
    um += sim.zahlen.wenden; zweit += sim.zahlen.zweiterAnlauf;
  }
  console.log(teil.padEnd(8), `${n} Ziele, ${weg} abgeschossen, ${durch} Einschläge | ${start} Starts, ${treffer} Treffer (${Math.round(100 * treffer / start)} %), Kanone ${kanone}, umgedreht ${um}, davon getroffen ${zweit} | Ø Treffer in ${(m(weit) / 1000).toFixed(1)} km`);
}
