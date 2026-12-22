// Töne werden berechnet, nicht geladen. Standard: aus.
export class Ton {
  constructor() { this.an = false; }
  schalte(an) { this.an = an; if (an && !this.c) { const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.aus = c.createDynamicsCompressor(); const g = this.laut = c.createGain(); g.gain.value = 0.55; this.aus.connect(g).connect(c.destination); const n = c.sampleRate * 3, b = this.r = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * 0.93 + (Math.random() * 2 - 1) * 0.25; d[i] = l; } } if (this.c) an ? this.c.resume() : this.c.suspend(); }
  _rauschen(warten, laut, dauer, von, bis, einblenden = 0.01) { const c = this.c, t = c.currentTime + warten, q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); q.buffer = this.r; q.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(bis, t + dauer); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, laut), t + einblenden); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer); q.connect(f).connect(g).connect(this.aus); q.start(t, Math.random() * 2); q.stop(t + dauer + 0.05); }
  // weit in Bildeinheiten; der Schall kommt später an, für das Spiel stark verkürzt
  ereignis(e, weit) { if (!this.an || !this.c) return; const l = 1 / (1 + weit * 0.028), w = Math.min(1.6, weit * 0.006);
    if (e.typ === 'start') this._rauschen(w, 0.9 * l, 3.4, 2600, 180, 0.06);
    else if (e.typ === 'treffer' || e.typ === 'einschlag') { this._rauschen(w, 1.9 * l, 2.8, 1500, 60); this._rauschen(w, 1.2 * l, 0.25, 6000, 900); }
    else if (e.typ === 'selbstzerstoerung' || e.typ === 'verfehlt') this._rauschen(w, 0.6 * l, 1.3, 1200, 100); }
  kanone(weit) { if (this.an && this.c) this._rauschen(0, 0.55 / (1 + weit * 0.03), 0.09, 3400, 700, 0.004); }
}
