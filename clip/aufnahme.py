"""Nimmt den Clip stumm und unsichtbar auf: python clip/aufnahme.py <ziel.mp4> [seed id ziel vorbei] [--probe]"""
import base64, json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
probe = '--probe' in sys.argv; a = [x for x in sys.argv[1:] if x != '--probe']; ziel = a[0]
s = dict(zip(['seed', 'id', 'ziel', 'vorbei'], map(float, a[1:5]))) if len(a) > 4 else dict(seed=267, id=14, ziel=1, vorbei=88.97)
with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-angle=metal', '--enable-gpu', '--mute-audio', '--ignore-gpu-blocklist']); pg = br.new_page(viewport={'width': 540, 'height': 960}, device_scale_factor=2)
    pg.on('pageerror', lambda e: print('FEHLER', e)); pg.on('console', lambda m: print('!', m.text[:300]) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8860/?test&seed=1'); pg.wait_for_function('window.__spiel', timeout=12000); pg.add_script_tag(url='/clip/aufnahme.js', type='module'); pg.wait_for_function('window.clipBereit', timeout=8000)
    t0 = time.time(); s = pg.evaluate('s=>clipSuche(s)', s); s['kurveTempo'] = max(1, (s['zuendung'] - 0.25 - s['vorbei'] - 0.62) / 3.9); s['jagdTempo'] = max(0.8, (s['treffer'] - 0.95 - s['zuendung'] + 0.25) / 2.3); print(json.dumps(s)); pg.evaluate('s=>clipStart(s)', s)
    if probe:                                              # nur Einzelbilder zum Anschauen
        ordner = ziel; os.makedirs(ordner, exist_ok=True); n = 0
        while True:
            b = pg.evaluate('()=>{const r=clipBilder(24,0.8);return r.length?r[r.length-1]:null}')
            if not b: break
            open(f'{ordner}/{n:03d}.jpg', 'wb').write(base64.b64decode(b)); n += 1
        print(n, 'Bilder', pg.evaluate('clipStand()'), round(time.time() - t0, 1), 's'); br.close(); sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', ziel + '.stumm.mp4'], stdin=subprocess.PIPE)
    while True:
        l = pg.evaluate('()=>clipBilder(20)')
        if not l: break
        for b in l: ff.stdin.write(base64.b64decode(b))
    ff.stdin.close(); ff.wait(); st = pg.evaluate('clipStand()'); print(st, round(time.time() - t0, 1), 's Bild'); open(ziel + '.pcm', 'wb').write(base64.b64decode(pg.evaluate('clipTon()'))); print('Wusch', pg.evaluate('clipWusch')); br.close()
d = st['bild'] / 60
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', ziel + '.stumm.mp4', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', ziel + '.pcm', '-c:v', 'copy', '-af', f'loudnorm=I=-14:TP=-1.2:LRA=11,afade=t=out:st={d-0.35:.2f}:d=0.35', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-t', f'{d:.3f}', '-movflags', '+faststart', ziel], check=True)
os.remove(ziel + '.stumm.mp4'); os.remove(ziel + '.pcm'); print('fertig', ziel, round(d, 1), 's Clip,', round(time.time() - t0, 1), 's Rechenzeit')
