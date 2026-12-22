// Erfundene Küste mit Stadt, Hügeln und Bergen. Alles in Metern: x = Osten, y = oben, z = Süden.
// Simulation und Bild benutzen dieselbe Höhenfunktion – ein Berg, den man sieht, verdeckt auch wirklich das Radar.

export const STADT = { x: 0, z: 0, radius: 2600 };
export const STELLUNG = { x: 1500, z: 6200 };      // Hügel mit Radar und Werfern
export const KANTE = 34000;                        // halbe Kantenlänge der Welt

const hash = (ix, iz) => {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
export const weich = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function rauschen(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function wellen(x, z, oktaven) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oktaven; i++) { s += amp * rauschen(x * f + i * 17.3, z * f - i * 9.1); amp *= 0.5; f *= 2.03; }
  return s;
}

// Abstand zur Küste: positiv = Land, negativ = Meer
export function landTiefe(x, z) {
  const kueste = -2900 + 1500 * Math.sin(x / 6200 + 0.6) + (wellen(x / 3400, z / 3400, 3) - 0.44) * 3600;
  const sued = z - kueste;
  const ost = (x - 9500) * 0.75 + (wellen(x / 5200 + 40, z / 5200, 3) - 0.44) * 7000;
  const west = (-x - 17500) * 0.8 + (wellen(x / 5200 - 30, z / 5200, 3) - 0.44) * 7000;
  return Math.max(sued, ost, west);
}

export function hoehe(x, z) {
  const d = landTiefe(x, z);
  if (d <= 0) return Math.max(-80, d * 0.05);
  const rStadt = Math.hypot(x - STADT.x, z - STADT.z);
  const ufer = weich(0, 2600, d);
  const n = wellen(x / 4300, z / 4300, 5);
  const grat = 1 - Math.abs(2 * wellen(x / 6800 + 9, z / 6800 - 4, 4) - 0.94);
  const bergig = weich(6500, 19000, rStadt);
  let h = 14 + ufer * (n * 260 + bergig * (n * 700 + Math.pow(Math.max(0, grat), 3) * 1150));
  h = h * weich(2600, 5600, rStadt) + (12 + 10 * n) * (1 - weich(2600, 5600, rStadt));   // Stadt liegt flach
  const rS = Math.hypot(x - STELLUNG.x, z - STELLUNG.z);
  const huegel = 1 - weich(420, 2100, rS);
  return h * (1 - huegel) + 235 * huegel;
}

// Freie Sicht vom Radar zum Ziel? Berge und (leicht) die Erdkrümmung verdecken tiefe Flieger.
export function freieSicht(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const weit = Math.hypot(dx, dz);
  const n = Math.max(6, Math.min(60, Math.ceil(weit / 450)));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const woelbung = (t * weit) * ((1 - t) * weit) / (2 * 8.5e6);
    if (hoehe(a.x + dx * t, a.z + dz * t) + woelbung > a.y + dy * t) return false;
  }
  return true;
}
