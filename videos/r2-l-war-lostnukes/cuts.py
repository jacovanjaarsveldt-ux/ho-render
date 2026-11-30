#!/usr/bin/env python3
"""cuts.py [folder]  -- History Outscaled long form (16:9) from real archive stills and film (26 Nov 2026).

Reads (in the folder):
  shots.json   the shot list (format below)
  words.json   voice word timings from ../lib/stt.py  [{"w","s","e"}]; words_cap.json (script spelling, build_long.py) wins if present
Writes:
  public/img/i_<hash>.jpg     stills pre-composed to 16:9 at 2240x1260 (headroom for the slow move), blur-fill when not 16:9
  public/clips/c_<hash>.mp4   film pre-cut to exactly its slot, 1920x1080 30 fps, crf 20, no audio, blur-fill when not 16:9
  public/grain.png, public/*.woff2 (fonts), timeline.json (what Long.tsx plays)
Cuts are cached by content hash: re-running only cuts what changed; unused old cuts move to _trash/.
Every ffmpeg runs through ../lib/when_free.sh (laptop gate + shared lock).

shots.json:
{
  "tail": 4.0,              seconds of picture after the last word (default 4)
  "grain": true,            light film grain (default true), "grainOpacity": 0.07
  "parts": 3,               how many LongP<k> slices Long.tsx registers (for parallel renders)
  "subs": [ {"word": "subscribe", "after": 90} ],   Subscribe pop-up moments (optional)
  "shots": [                in order; each starts at "at" (seconds) or at the word "word" (first match at or after "after" s)
    {"at": 0, "kind": "img", "src": "dl/nasa/S85-25624.jpg", "move": "push|pull|pan|hold", "o": "50% 40%", "fit": "auto|cover|blur"},
    {"word": "launch", "after": 20, "kind": "clip", "src": "pool/film/launch.mp4", "in": 12.5, "fit": "auto|cover|blur", "speed": 1.0},
    {"word": "seventy", "kind": "card", "style": "number|quote|doc", "t": "73 SECONDS", "sub": "from liftoff to breakup"},
    {"word": "Chapter", "kind": "chapter", "n": "Chapter 2", "t": "The Warning", "len": 4.0, "src": "dl/nasa/x.jpg", "in": 0, "move": "push"}
  ]
}
A chapter is a title card over its picture (src img or clip); it also starts a new shot. A card is full screen text, captions hide under it.
Each shot ends where the next starts; the last ends at last word + tail.
"""
import json, os, re, sys, hashlib, subprocess, shutil, time
from pathlib import Path

D = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve(); os.chdir(D)
LIB = Path(os.environ['LONGLIB']) if os.environ.get('LONGLIB') else Path(__file__).resolve().parent.parent / 'lib'
WF = str(LIB / 'when_free.sh')
TRASH = D / '_trash'
P = json.load(open('shots.json'))
W = json.load(open('words_cap.json' if os.path.exists('words_cap.json') else 'words.json'))
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower().replace('’', "'"))
IMG_W, IMG_H = 2240, 1260


def at(x):
    if 'at' in x: return float(x['at'])
    ws = [norm(t) for t in x['word'].split() if norm(t)]; after = float(x.get('after', 0))
    for i in range(len(W) - len(ws) + 1):
        if W[i]['s'] >= after - 0.01 and all(norm(W[i + k]['w']) == ws[k] for k in range(len(ws))):
            return round(max(0.0, W[i]['s'] - 0.08), 2)
    raise SystemExit(f"word not found: {x['word']!r} after {after}")


def probe(src):
    o = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,sample_aspect_ratio:format=duration', '-of', 'json', src]))
    s = o['streams'][0]; sar = s.get('sample_aspect_ratio', '1:1')
    sar = (lambda a, b: a / b if b else 1.0)(*[int(v) for v in sar.split(':')]) if sar and sar not in ('0:1', 'N/A') else 1.0
    return s['width'], s['height'], s['width'] * sar / s['height'], _dur(o)


def _dur(o):
    try: return float(o['format'].get('duration', 0))
    except (TypeError, ValueError): return 1e9


def hsh(*a): return hashlib.sha1(json.dumps(a, sort_keys=True).encode()).hexdigest()[:10]


def ff(args):
    pre = ['nice', '-n', '19'] if os.environ.get('CUTS_NOLOCK') == '1' else [WF]   # CUTS_NOLOCK=1: the whole cuts.py already runs inside one when_free.sh
    subprocess.run(pre + ['ffmpeg', '-nostdin', '-v', 'error', '-y'] + args, check=True)


def still(x):
    """16:9 still at 2240x1260. auto: crop to fill if the aspect is 1.45-2.1 (3:2 and 16:9 photos), else blur-fill (portraits, 4:3, scans)."""
    from PIL import Image, ImageFilter, ImageEnhance
    src = x['src']; fit = x.get('fit', 'auto')
    out = f"img/i_{hsh(src, os.path.getmtime(src), fit, x.get('o'), 2)}.jpg"
    if not os.path.exists('public/' + out):
        im = Image.open(src); im.load(); im = im.convert('RGB'); ar = im.width / im.height
        cover = fit == 'cover' or (fit == 'auto' and 1.45 <= ar <= 2.1)
        def coverfit(img, ox=0.5, oy=0.5):
            s = max(IMG_W / img.width, IMG_H / img.height); r = img.resize((max(IMG_W, round(img.width * s)), max(IMG_H, round(img.height * s))), Image.LANCZOS)
            l = int((r.width - IMG_W) * ox); t = int((r.height - IMG_H) * oy); return r.crop((l, t, l + IMG_W, t + IMG_H))
        if cover:
            ox, oy = [float(v.strip('%')) / 100 for v in x.get('o', '50% 50%').split()]
            canvas = coverfit(im, ox, oy)
        else:
            bg = coverfit(im).resize((IMG_W // 8, IMG_H // 8), Image.BILINEAR).filter(ImageFilter.GaussianBlur(6)).resize((IMG_W, IMG_H), Image.BILINEAR)
            canvas = ImageEnhance.Brightness(bg).enhance(0.55)
            s = min(IMG_W / im.width, IMG_H / im.height); fg = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
            canvas.paste(fg, ((IMG_W - fg.width) // 2, (IMG_H - fg.height) // 2))
        canvas.save('public/' + out, quality=88, optimize=True)
    return out


def clip(x, dur):
    """Film pre-cut to exactly dur s, 1920x1080 30 fps. auto: crop to fill if aspect 1.6-2.0, else blur-fill (4:3 newsreel etc.). Never stretched.
    If the source runs out, the last frame holds (WARN printed)."""
    src = x['src']; fs = float(x.get('in', 0)); sp = float(x.get('speed', 1.0)); fit = x.get('fit', 'auto')
    w, h, ar, sdur = probe(src)
    out = f"clips/c_{hsh(src, os.path.getmtime(src), fs, sp, fit, round(dur, 2), 2)}.mp4"
    if os.path.exists('public/' + out): return out
    if fs + dur * sp > sdur + 0.05: print(f"WARN {src}: in {fs} + {dur * sp:.2f}s runs past the end ({sdur:.2f}s): last frame holds")
    cover = fit == 'cover' or (fit == 'auto' and 1.6 <= ar <= 2.0)
    pre = f"scale=trunc(iw*sar/2)*2:ih,setsar=1,setpts=(PTS-STARTPTS)/{sp}"  # 27 Nov: honour SAR (NARA 720p telecines are 4:3 stretched to 16:9; remuxed with SAR 3:4)
    if cover:
        vf = f"[0:v]{pre},scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080[v]"
    else:
        vf = (f"[0:v]{pre},split[a][b];[a]scale=480:270:force_original_aspect_ratio=increase,crop=480:270,boxblur=12:2,scale=1920:1080,eq=brightness=-0.18[bg];"
              f"[b]scale=1920:1080:force_original_aspect_ratio=decrease:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2[v]")
    vf += f";[v]fps=30,tpad=stop_mode=clone:stop_duration={dur + 1},trim=duration={dur},format=yuv420p[o]"
    ff(['-ss', str(fs), '-t', str(round(dur * sp + 0.5, 2)), '-i', src, '-filter_complex', vf, '-map', '[o]', '-an',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-g', '60', '-movflags', '+faststart', 'public/' + out])
    return out


def caps(words):
    """Documentary captions: whole phrases, max 2 lines of 42 chars, break on sentence ends, long pauses, commas once 30+ chars."""
    out, cur = [], []
    def flush():
        if cur: out.append(cur[:]); cur.clear()
    for i, w in enumerate(words):
        txt = ' '.join(x['w'] for x in cur + [w])
        if cur and (len(txt) > 84 or w['s'] - cur[-1]['e'] > 0.7): flush()
        cur.append(w); txt = ' '.join(x['w'] for x in cur)
        if re.search(r'[.!?…]["”]?$', w['w']) or (re.search(r'[,;:—]$', w['w']) and len(txt) >= 30): flush()
    flush()
    res = []
    for k, g in enumerate(out):
        t = ' '.join(x['w'] for x in g)
        if len(t) > 42:   # balanced two lines
            ws = t.split(); best = None
            for j in range(1, len(ws)):
                l1, l2 = ' '.join(ws[:j]), ' '.join(ws[j:])
                sc = abs(len(l1) - len(l2)) + (0 if len(l1) <= 46 and len(l2) <= 46 else 1000)
                if best is None or sc < best[0]: best = (sc, l1 + '\n' + l2)
            t = best[1] if best else t
        a = round(max(0, g[0]['s'] - 0.05), 2); nxt = out[k + 1][0]['s'] - 0.05 if k + 1 < len(out) else 1e9
        b = round(min(max(g[-1]['e'] + 0.6, a + 1.0), nxt), 2)
        res.append(dict(a=a, b=b, t=t))
    return res


def grain():
    if os.path.exists('public/grain.png'): return
    from PIL import Image
    import random
    random.seed(7); im = Image.new('L', (512, 512)); im.putdata([max(0, min(255, int(random.gauss(128, 34)))) for _ in range(512 * 512)]); im.save('public/grain.png')


def main():
    t0 = time.time()
    for p in ('public/img', 'public/clips'): os.makedirs(p, exist_ok=True)
    for fnt in (LIB / 'fonts').glob('*.woff2'):
        if not (D / 'public' / fnt.name).exists(): shutil.copy(fnt, D / 'public' / fnt.name)
    grain()
    VO_END = W[-1]['e']; END = round(VO_END + float(P.get('tail', 4.0)), 2)
    S = P['shots']; starts = [at(x) for x in S]; starts[0] = 0.0
    for i in range(1, len(starts)):
        assert starts[i] > starts[i - 1], f"shot {i} ({S[i].get('src') or S[i].get('t')}) starts at {starts[i]} before/at shot {i - 1} ({starts[i - 1]})"
    shots, chapters, used, ORIG = [], [], set(), ['50% 50%', '45% 40%', '55% 55%', '40% 50%', '60% 45%']
    for i, x in enumerate(S):
        a = starts[i]; b = starts[i + 1] if i + 1 < len(S) else END; dur = round(b - a, 2)
        assert dur >= 0.5, f'shot {i} only {dur}s'
        k = x['kind']
        if k == 'chapter':
            chapters.append(dict(a=a, b=round(min(b, a + float(x.get('len', 4.0))), 2), n=x.get('n'), t=x['t']))
            if not x.get('src'): shots.append(dict(a=a, b=b, kind='card', card=dict(t='', style='quote'))); continue
            k = 'clip' if x['src'].lower().endswith(('.mp4', '.mov', '.mkv', '.webm', '.mpg', '.m4v')) else 'img'
        if k == 'img':
            out = still(x); mv = x.get('move') or ['push', 'pan', 'pull', 'push', 'hold', 'pan'][i % 6]
            shots.append(dict(a=a, b=b, kind='img', src=out, mv=mv, o=x.get('origin', ORIG[i % len(ORIG)]), dir=1 if i % 2 else -1))
        elif k == 'clip':
            out = clip(x, round(dur + 0.1, 2)); shots.append(dict(a=a, b=b, kind='clip', src=out))
        elif k == 'card':
            shots.append(dict(a=a, b=b, kind='card', card=dict(t=x['t'], sub=x.get('sub'), style=x.get('style', 'quote'))))
        else: raise SystemExit('unknown kind ' + k)
        if shots[-1].get('src'): used.add(shots[-1]['src'])
        if dur > 12 and k == 'img': print(f'WARN long hold: shot {i} {x.get("src")} {dur}s on a still')
        print(f'  {a:7.2f} {dur:6.2f} {k:5} {shots[-1].get("src") or x.get("t")}', flush=True)
    subs = [at(x) for x in P.get('subs', [])]
    # stale cuts to _trash (never rm)
    for sub in ('img', 'clips'):
        for fp in (D / 'public' / sub).glob('*'):
            if f'{sub}/{fp.name}' not in used:
                TRASH.mkdir(exist_ok=True); shutil.move(str(fp), str(TRASH / f'{int(time.time())}-{fp.name}'))
    tl = dict(end=END, vo_end=VO_END, fps=30, shots=shots, chapters=chapters, caps=caps(W), subs=subs, grain=P.get('grain', True),
              grainOpacity=P.get('grainOpacity', 0.07), parts=int(P.get('parts', 3)),
              tags=[dict(a=round(at(x) + float(x.get('delay', 0.3)), 2), t=x['t']) for x in P.get('tags', [])],
              names=[dict(a=round(at(x), 2), t=x['t'], sub=x.get('sub', '')) for x in P.get('names', [])])
    json.dump(tl, open('timeline.json', 'w'), indent=0)
    size = sum(f.stat().st_size for f in (D / 'public').rglob('*') if f.is_file()) / 1e9
    print(f"END {END}s ({END / 60:.2f} min), shots {len(shots)} (clips {sum(s['kind'] == 'clip' for s in shots)}, img {sum(s['kind'] == 'img' for s in shots)}, cards {sum(s['kind'] == 'card' for s in shots)}), chapters {len(chapters)}, captions {len(tl['caps'])}")
    print(f"public/ {size:.2f} GB  ({'OK' if size < 1.5 else 'TOO BIG: over 1.5 GB, shorten clips or lower res'})  in {time.time() - t0:.0f}s")
    if size >= 1.5: sys.exit(2)


main()
