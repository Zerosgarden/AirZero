// Berechnet alle Geräusche als Zahlenreihen (keine Dateien, keine fremden Aufnahmen).
// Reine Rechnung ohne Browser, damit man sie stumm testen kann.
export const RATE = 44100;
const TAU = Math.PI * 2;
const zufall = seed => () => { let t = (seed += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; };
const tief = (hz) => 1 - Math.exp(-TAU * Math.min(hz, RATE * 0.45) / RATE);
const neu = sek => new Float32Array(Math.round(sek * RATE));

// Gleichanteil entfernen, auf Zielspitze bringen, Anfang und Ende weich
function fertig(a, spitze = 0.9, aus = 0.05) {
  let m = 0; for (const x of a) m += x; m /= a.length; let p = 1e-9; for (let i = 0; i < a.length; i++) { a[i] -= m; p = Math.max(p, Math.abs(a[i])); }
  const e = Math.round(aus * RATE), v = Math.round(0.001 * RATE); for (let i = 0; i < a.length; i++) a[i] *= (spitze / p) * Math.min(1, i / v) * Math.min(1, (a.length - 1 - i) / e); return a;
}
// Nahtlose Schleife: das Ende wird in den Anfang geblendet
function schleife(a, spitze = 0.8, blende = 0.35) {
  const b = Math.round(blende * RATE), n = a.length - b, r = new Float32Array(n); r.set(a.subarray(0, n)); for (let i = 0; i < b; i++) { const t = i / b; r[i] = a[i] * Math.sqrt(t) + a[n + i] * Math.sqrt(1 - t); }
  let m = 0, p = 1e-9; for (const x of r) m += x; m /= n; for (let i = 0; i < n; i++) { r[i] -= m; p = Math.max(p, Math.abs(r[i])); } for (let i = 0; i < n; i++) r[i] *= spitze / p; return r;
}

// Explosion: Knall, Druckwelle aus tiefem Ton, grollender Nachhall, Prasseln
export function explosion(seed, { dauer = 3.6, tiefe = 62, knall = 1, prasseln = 0.5, grollen = 1 } = {}) {
  const z = zufall(seed), a = neu(dauer); let l1 = 0, l2 = 0, g = 0, ph = 0, k = 0, kl = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / RATE, n = z();
    const c = tief(90 + 5200 * Math.exp(-t * 9) + 700 * Math.exp(-t * 1.9)); l1 += c * (n - l1); l2 += c * (l1 - l2);
    g += tief(75) * (z() - g); ph += TAU * (tiefe * 0.5 + tiefe * 1.5 * Math.exp(-t * 13)) / RATE;
    if (z() > 0.9986) k = 0.4 + Math.abs(z()); k *= 0.988; kl += 0.35 * (z() * k - kl);
    const s = l2 * 2.6 * Math.exp(-t * 1.75) + g * 9 * grollen * (0.6 + 0.4 * Math.sin(t * 17 + seed)) * Math.exp(-t * 1.15) * Math.min(1, t * 9) + Math.sin(ph) * 1.25 * Math.exp(-t * 3.6) + n * knall * 1.5 * Math.exp(-t * 95) + kl * prasseln * Math.exp(-t * 1.5) * Math.min(1, t * 5);
    a[i] = Math.tanh(s * 1.5);
  }
  return fertig(a, 0.92, 0.5);
}
// Raketenstart: Zündschlag, dann reißendes Brüllen, das sich entfernt
export function start(seed) {
  const z = zufall(seed), a = neu(4.2); let l = 0, h = 0, g = 0, r = 0.5, rz = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / RATE; if (--rz <= 0) { rz = 20 + Math.abs(z()) * 190; r = Math.pow(Math.abs(z()), 1.7); }
    l += tief(450 + 3300 * Math.exp(-t * 0.95)) * (z() - l); h += tief(140) * (l - h); g += tief(85) * (z() - g);
    a[i] = Math.tanh(((l - h) * (0.85 + 1.5 * r) * 2.1 + g * 6.5 * Math.exp(-t * 1.2)) * Math.min(1, t / 0.035) * (0.45 + 1.1 * Math.exp(-t * 3.2)) * Math.exp(-t * 0.5) + z() * 1.3 * Math.exp(-t * 60));
  }
  return fertig(a, 0.88, 1.2);
}
export function triebwerk() { const z = zufall(5), a = neu(3.4); let l = 0, h = 0, r = 0.5, rz = 0, g = 0; for (let i = 0; i < a.length; i++) { if (--rz <= 0) { rz = 16 + Math.abs(z()) * 170; r = Math.pow(Math.abs(z()), 1.6); } l += tief(2300) * (z() - l); h += tief(110) * (l - h); g += tief(95) * (z() - g); a[i] = Math.tanh((l - h) * (0.8 + 1.7 * r) * 1.5 + g * 3.6); } return schleife(a); }
// Jet: breites Rauschen plus zwei hohe Pfeiftöne der Turbine
export function jet() { const z = zufall(9), n = 4 * RATE, a = new Float32Array(n + Math.round(0.35 * RATE)); let l = 0, h = 0, g = 0; for (let i = 0; i < a.length; i++) { const t = i / RATE; l += tief(1500) * (z() - l); h += tief(170) * (l - h); g += tief(120) * (z() - g); a[i] = (l - h) * 1.5 + g * 3.4 + (Math.sin(TAU * 2140 * t) * 0.035 + Math.sin(TAU * 3205 * t) * 0.018) * (1 + 0.4 * Math.sin(TAU * 1.5 * t)); } return schleife(a); }
// Drohne: knatternder kleiner Kolbenmotor
export function drohne() { const z = zufall(13), a = neu(2.35); let l = 0, ph = 0, st = 1; for (let i = 0; i < a.length; i++) { const t = i / RATE, f = 92 + 1.6 * Math.sin(TAU * 1.5 * t); ph += f / RATE; if (ph >= 1) { ph -= 1; st = 0.8 + 0.2 * z(); } const s = (Math.exp(-ph * 7) - 0.14) * st + 0.45 * (Math.exp(-((ph * 2) % 1) * 9) - 0.1) + z() * 0.12 * Math.exp(-ph * 5); l += tief(2100) * (s - l); a[i] = l; } return schleife(a, 0.7); }
// Schnellfeuerkanone: 70 Schuss pro Sekunde verschmelzen zu einem Brrrt
export function kanone() { const z = zufall(17), a = neu(1.35), takt = RATE / 70; let l = 0, d = 0; for (let i = 0; i < a.length; i++) { const p = (i % takt) / RATE; l += tief(4200) * (z() * Math.exp(-p * 210) - l); d = Math.sin(TAU * 105 * p) * Math.exp(-p * 130); a[i] = Math.tanh(l * 3.2 + d * 0.9); } return schleife(a, 0.85, 0.35); }
export function wind() { const z = zufall(21), a = neu(6.4); let l = 0, h = 0; for (let i = 0; i < a.length; i++) { const t = i / RATE; l += tief(520 + 260 * Math.sin(TAU * t / 3.0) + 120 * Math.sin(TAU * t / 1.3)) * (z() - l); h += tief(70) * (l - h); a[i] = (l - h) * (0.8 + 0.2 * Math.sin(TAU * t / 2.1)); } return schleife(a, 0.7, 0.4); }
// Luftalarm: schwillt an, hält, fällt ab, zweimal
export function sirene() { const a = neu(11.5); let p1 = 0, p2 = 0, l = 0; for (let i = 0; i < a.length; i++) { const t = i / RATE, q = (t % 5.6) / 5.6, f = 165 + 270 * Math.min(1, Math.max(0, q < 0.42 ? 1 - Math.exp(-q * 9) : Math.exp(-(q - 0.42) * 4.4))); p1 += f / RATE; p2 += f * 1.196 / RATE; const s = x => Math.sin(TAU * x) + 0.42 * Math.sin(TAU * 2 * x) + 0.26 * Math.sin(TAU * 3 * x) + 0.1 * Math.sin(TAU * 5 * x); l += tief(1700) * (s(p1) + 0.75 * s(p2) - l); a[i] = l * (0.35 + 0.65 * Math.min(1, (f - 165) / 200)); } return fertig(a, 0.7, 1.8); }
export function zischen(seed) { const z = zufall(seed), a = neu(1.5); let l = 0; for (let i = 0; i < a.length; i++) { const t = i / RATE; l += 0.3 * (z() - l); a[i] = (z() - l) * (0.25 + 0.75 * Math.exp(-t * 16)) * Math.exp(-t * 2.6); } return fertig(a, 0.5, 0.3); }
// Wusch: etwas sehr Schnelles rast vorbei, Tonhöhe fällt dabei
export function vorbei(seed) { const z = zufall(seed), a = neu(1.9); let l = 0, h = 0, ph = 0; for (let i = 0; i < a.length; i++) { const t = i / RATE, x = (t - 0.42) / 0.16, nah = 1 / (1 + x * x), f = 650 + 3600 * nah * (t < 0.42 ? 1 : 0.6); l += tief(f) * (z() - l); h += tief(f * 0.18) * (l - h); ph += TAU * (t < 0.42 ? 310 : 310 - 150 * Math.min(1, (t - 0.42) * 6)) / RATE; a[i] = Math.tanh(((l - h) * 3 + Math.sin(ph) * 0.12) * (nah + 0.10 * Math.exp(-t * 1.2))); } return fertig(a, 0.85, 0.5); }
// Töne der Leitstelle: [Beginn, Tonhöhe, Länge, Stärke]
function toene(liste, dauer, weich = 0.012) { const a = neu(dauer); for (const [ab, f, l, s] of liste) for (let i = 0, o = Math.round(ab * RATE); i < l * RATE && o + i < a.length; i++) { const t = i / RATE; a[o + i] += (Math.sin(TAU * f * t) + 0.18 * Math.sin(TAU * f * 2 * t)) * s * Math.min(1, t / weich) * Math.exp(-t * 4.2 / l); } return fertig(a, 0.6, 0.03); }
export const ping = () => toene([[0, 1180, 0.32, 1]], 0.36, 0.004);
export const erkannt = () => toene([[0, 780, 0.12, 1], [0.1, 1040, 0.26, 1]], 0.4, 0.004);
export const zivil = () => toene([[0, 660, 0.3, 0.8], [0.13, 880, 0.42, 0.8]], 0.6);
export const warnung = () => toene([[0, 940, 0.13, 1], [0.17, 700, 0.13, 1], [0.34, 940, 0.13, 1], [0.51, 700, 0.2, 1]], 0.75, 0.006);
export const geschafft = () => toene([[0, 392, 0.9, 0.8], [0.14, 494, 0.9, 0.7], [0.28, 587, 1.3, 0.8]], 1.7);
export const verloren = () => toene([[0, 294, 1.0, 0.9], [0.34, 233, 1.2, 0.9], [0.74, 147, 2.2, 1]], 3.0, 0.03);
export const klick = () => toene([[0, 520, 0.05, 1]], 0.06, 0.002);
export function hall() { const z = zufall(31), n = Math.round(2.8 * RATE), k = [new Float32Array(n), new Float32Array(n)]; for (const a of k) { let l = 0; for (let i = 0; i < n; i++) { const t = i / RATE; l += tief(300 + 3000 * Math.exp(-t * 2.4)) * (z() - l); a[i] = l * Math.exp(-t * 2.1) * Math.min(1, t * 40); } } return k; }
