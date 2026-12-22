# Luftabwehr
3D-Simulation im Browser: Radar entdeckt, verfolgt und erkennt Angreifer, die Leitstelle entscheidet, Abfangraketen und Kanonen verteidigen die Stadt.
Nur ein Spiel: alle Leistungswerte sind erfunden, nichts davon steuert echte Geräte.

- Starten: Doppelklick auf `Luftabwehr starten.command` oder `python3 server.py` und http://127.0.0.1:8860/
- `js/simulation.js` Logik ohne Bild, `js/gelaende.js` Landschaft, `js/ansicht.js` 3D, `js/anzeige.js` Radarschirm und Liste
- Tests: `node --test test/sim.test.mjs`, Schwierigkeit messen: `node test/bilanz.mjs`
