# Airzero

Airzero is a 3D air defense game that runs in your browser. The radar finds jets, cruise missiles, ballistic missiles and drones, tracks them, decides which one is the biggest threat and launches interceptors. If an interceptor misses, it turns around and tries again when it still has enough speed.

It is only a game: all ranges, speeds and hit chances are made up, and nothing here controls real hardware.

## Play

You need Python 3 and a browser.

```
python3 server.py
```

Then open http://127.0.0.1:8860/. On a Mac you can also double-click `Start Airzero.command`.

## Controls

- `1` to `4` send attacks
- `W` `A` `S` `D` fly, `Q` down, `E` up, `Shift` faster, `R` back to the overview
- Drag to look around, `Space` stops time, `M` toggles sound
- Turn off Autofire to pick targets and launch yourself

## Tests

```
node --test test/sim.test.mjs test/klang.test.mjs
```

The 3D part uses [three.js](https://threejs.org) (MIT license, included in `vendor/three`). All sounds are calculated in the browser, there are no audio files. Code comments are in German.
