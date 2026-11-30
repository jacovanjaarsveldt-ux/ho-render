#!/usr/bin/env python3
"""subkit.py: subscribe pop-ups + 5 s end card for every long (History Outscaled and SportsRoom), 27 Nov 2026.

  python3 ../lib/subkit/subkit.py plan  <long folder> [--dry]   after cuts.py / build_tl.py (they rewrite timeline.json), before the mix
  python3 ../lib/subkit/subkit.py audio <long folder>           after the mix (out/mix.wav), before staging
  python3 ../lib/subkit/subkit.py wire  <long folder>           once per new long: copies SubscribeKit.tsx in, wraps the Film in Long.tsx / LongSR.tsx

plan: picks pop-up times from the timeline (rule below), writes timeline.json "subkit" {channel, film_end, pops, P, B, old_subs}, sets
  "subs" to [] (the old pop-ups are replaced) and "end" to film_end + 5 (the end card). Re-running is safe (it reads film_end back).
audio: out/mix.wav (film mix, any length >= film_end) -> out/mix-film.wav (kept), then writes out/mix.wav = film mix + whoosh/click/bell at
  each pop-up + the 5 s end card (whoosh, the channel's voice line, click, bell). Re-running is safe (rebuilds from out/mix-film.wav when
  out/mix.wav is its own earlier output). Uses ../when_free.sh-friendly plain ffmpeg; run it through when_free.sh.

Timing rule (design spec, Fable 27 Nov): target T1 = 165 s, each next target = previous pop-up + 300 s. Candidates every 0.5 s within T +/- 30 s
(then +/- 60 s). Hard rejects (0.5 s padding): overlap with a chapter card, full-screen text card, countdown, explainer/map shot, a label in the
same corner, a shot tagged "peak"; start < 120 s; end > film_end - 30 s; < 240 s after the previous pop-up. Score: +3 click (s + 1.4) in a
narration gap >= 0.35 s; +2 no cut inside the pop-up, else +1 no cut in s+1.0..s+3.2; +1 still photo; -1 within 3 s after a chapter;
-|s - T|/30. Best score wins (ties: nearest T). Films under 6 min get one pop-up."""
import json, os, re, shutil, subprocess, sys, hashlib
KIT = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(KIT, 'assets')
POP, END_LEN, FPS = 4.2, 5.0, 30
BLOCK_KINDS = {'card', 'count', 'expl', 'map', 'tl', 'tent', 'chapter'}

def channel(folder):
    n = os.path.basename(os.path.abspath(folder))
    return 'sr' if n.startswith('r2-z') else 'ho'

def load_words(folder, tl):
    if tl.get('words'): return tl['words']
    for f in ('words_cap.json', 'words.json'):
        p = os.path.join(folder, f)
        if os.path.exists(p): return json.load(open(p))
    return []

def plan(folder, dry=False):
    tp = os.path.join(folder, 'timeline.json'); tl = json.load(open(tp)); ch = channel(folder)
    fe = tl['subkit']['film_end'] if tl.get('subkit') else tl['end']
    old = tl['subkit'].get('old_subs', []) if tl.get('subkit') else tl.get('subs', [])
    shots = tl['shots']; W = load_words(folder, tl)
    blocks = [(c['a'], c['b']) for c in tl.get('chapters', [])]
    blocks += [(s['a'], s['b']) for s in shots if s.get('kind') in BLOCK_KINDS or s.get('peak')]
    if ch == 'sr': blocks += [(s['a'], s['b']) for s in shots if s.get('rnd')]          # SR pop-up is top-right, the round tracker too
    else: blocks += [(s['a'], s['b']) for s in shots if s.get('label') and s.get('corner') == 'tl']
    chap_ends = [c['b'] for c in tl.get('chapters', [])] + [s['b'] for s in shots if s.get('kind') in ('count', 'chapter')]
    cuts = sorted(s['a'] for s in shots if s['a'] > 0)
    gaps = [(W[i]['e'], W[i + 1]['s']) for i in range(len(W) - 1) if W[i + 1]['s'] - W[i]['e'] >= 0.35]
    def shot_at(t): return next((s for s in shots if s['a'] <= t < s['b']), None)
    def ok(s, prev):
        if s < 120 or s + POP > fe - 30: return False
        if prev is not None and s - prev < 240: return False
        return not any(s - 0.5 < b and s + POP + 0.5 > a for a, b in blocks)
    def score(s, T):
        c = s + 1.4; v = 0.0
        if any(a <= c <= b for a, b in gaps): v += 3
        if not any(s < x < s + POP for x in cuts): v += 2
        elif not any(s + 1.0 < x < s + 3.2 for x in cuts): v += 1
        sh = shot_at(s + 2)
        if sh and sh.get('kind') in ('img', 'comp'): v += 1
        if any(0 <= s - e < 3 for e in chap_ends): v -= 1
        return v - abs(s - T) / 30
    pops, T, prev = [], 165.0, None
    limit = 1 if fe < 360 else 99
    while T + POP < fe - 30 and len(pops) < limit:
        best = None
        for win in (30, 60):
            for k in range(int(-win * 2), int(win * 2) + 1):
                s = round(T + k * 0.5, 2)
                if not ok(s, prev): continue
                sc = score(s, T)
                if best is None or sc > best[0] + 1e-9 or (abs(sc - best[0]) < 1e-9 and abs(s - T) < abs(best[1] - T)): best = (sc, s)
            if best: break
        if best: pops.append(best[1]); prev = best[1]; T = best[1] + 300; print(f'  pop-up at {best[1]:7.2f} s ({int(best[1] // 60)}:{best[1] % 60:04.1f}) score {best[0]:.2f}')
        else: print(f'  no slot near {T:.0f} s, skipped'); T += 300
    V = json.load(open(os.path.join(A, f'endcard_{ch}.json'))); vs = 10   # voice starts at card frame 10
    ws = V['words']; si = next(i for i, w in enumerate(ws) if w['w'].lower().startswith('subscrib'))
    it = next((i for i in range(si + 1, len(ws)) if ws[i]['w'].lower().strip('.,') == 'it'), None)
    P = min(76, max(50, vs + round(ws[si]['s'] * FPS) + 6))
    B = vs + round(ws[it - 1]['e'] * FPS) + 1 if it else P + 22
    B = max(P + 22, min(B, 110))
    sk = dict(channel=ch, film_end=round(fe, 2), pops=pops, P=P, B=B, old_subs=old, voice=V['text'])
    print(f'{os.path.basename(os.path.abspath(folder))}: channel {ch}, film {fe:.2f} s, {len(pops)} pop-ups {pops}, end card P {P} B {B}, total {fe + END_LEN:.2f} s')
    if dry: return sk
    tl['subkit'] = sk; tl['subs'] = []; tl['end'] = round(fe + END_LEN, 2)
    json.dump(tl, open(tp, 'w'), indent=0)
    return sk

def run(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
def peak(p):
    r = subprocess.run(['ffmpeg', '-i', p, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'max_volume: (-?[\d.]+) dB', r)[0])
def md5(p): return hashlib.md5(open(p, 'rb').read()).hexdigest()

def audio(folder):
    tl = json.load(open(os.path.join(folder, 'timeline.json'))); sk = tl.get('subkit')
    if not sk: raise SystemExit('no "subkit" in timeline.json: run plan first')
    out = os.path.join(folder, 'out'); mix, film, stamp = f'{out}/mix.wav', f'{out}/mix-film.wav', f'{out}/subkit-audio.json'
    own = os.path.exists(stamp) and os.path.exists(mix) and json.load(open(stamp)).get('md5') == md5(mix)
    if not own:
        if os.path.exists(film): os.makedirs(os.path.join(folder, '_trash'), exist_ok=True); shutil.move(film, os.path.join(folder, '_trash', f'mix-film-{int(os.path.getmtime(film))}.wav'))
        shutil.copy2(mix, film)
    fe = sk['film_end']; ch = sk['channel']
    events = []   # (file, at seconds, peak dBFS)
    for s in sk['pops']: events += [('whoosh.wav', s, -30), ('click.wav', s + 42 / FPS, -24), (f'bell_{ch}.wav', s + 68 / FPS, -22)]
    events += [('whoosh.wav', fe, -30), ('click.wav', fe + sk['P'] / FPS, -24), (f'bell_{ch}.wav', fe + sk['B'] / FPS, -22)]
    ins, filt, lab = ['-i', film], [f'[0:a]atrim=0:{fe},aresample=48000,aformat=channel_layouts=mono,apad=whole_dur={fe + END_LEN}[f]'], ['[f]']
    for i, (f, at, pk) in enumerate(events, 1):
        p = os.path.join(A, f); ins += ['-i', p]
        filt.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=mono,volume={pk - peak(p)}dB,adelay={int(at * 1000)}:all=1[e{i}]'); lab.append(f'[e{i}]')
    n = len(events) + 1; ins += ['-i', os.path.join(A, f'endcard_{ch}.wav')]   # voice line, already at -14.5 LUFS
    filt.append(f'[{n}:a]aresample=48000,aformat=channel_layouts=mono,adelay={int((fe + 10 / FPS) * 1000)}:all=1[v]'); lab.append('[v]')
    tmp = f'{out}/mix-subkit-tmp.wav'
    run(*ins, '-filter_complex', ';'.join(filt) + ';' + ''.join(lab) + f'amix=inputs={len(lab)}:normalize=0:duration=first,alimiter=limit=0.89:level=disabled[m]',
        '-map', '[m]', '-t', str(fe + END_LEN), '-ar', '48000', '-c:a', 'pcm_s16le', tmp)
    os.replace(tmp, mix)
    json.dump(dict(md5=md5(mix), film_end=fe, pops=sk['pops'], P=sk['P'], B=sk['B']), open(stamp, 'w'))
    print(f'out/mix.wav {dur(mix):.2f} s (film {fe} + end card {END_LEN}); {len(sk["pops"])} pop-up sounds; film mix kept as out/mix-film.wav')

def wire(folder):
    """copy SubscribeKit.tsx into the folder and wrap the Film. HO folders without their own Long.tsx get a copy of the template first."""
    folder = os.path.abspath(folder); ch = channel(folder)
    shutil.copy2(os.path.join(KIT, 'SubscribeKit.tsx'), os.path.join(folder, 'SubscribeKit.tsx'))
    f = os.path.join(folder, 'LongSR.tsx' if ch == 'sr' else 'Long.tsx')
    if not os.path.exists(f):
        tpl = os.path.join(KIT, '..', '..', 'r2-l-space-nasawarnings', 'Long.tsx'); shutil.copy2(tpl, f)
        shutil.copy2(os.path.join(KIT, '..', '..', 'r2-l-space-nasawarnings', 'EndCard.tsx'), os.path.join(folder, 'EndCard.tsx'))
    src = open(f).read()
    if 'withSubkit' in src: print('already wired:', f); return
    src = src.replace('import TL from "./timeline.json";', 'import TL from "./timeline.json";\nimport { withSubkit } from "./SubscribeKit";', 1)
    # every use of the Film component as a composition or inside a part goes through the wrapper
    src = src.replace('component={Film}', 'component={FilmSK}').replace('<Film />', '<FilmSK />')
    src = src.replace('registerRoot(', 'const FilmSK = withSubkit(Film, TL);\nregisterRoot(', 1) if 'const Part' not in src else \
        src.replace('const Part', 'const FilmSK = withSubkit(Film, TL);\nconst Part', 1)
    assert 'FilmSK' in src and 'withSubkit' in src
    open(f, 'w').write(src)
    # the stage script must ship SubscribeKit.tsx too
    st = os.path.join(folder, 'tools', 'stage_long.sh')
    if os.path.exists(st):
        s = open(st).read()
        if 'SubscribeKit.tsx' not in s:
            s = s.replace('cp "$D"/{LongSR.tsx,', 'cp "$D"/{LongSR.tsx,SubscribeKit.tsx,', 1); open(st, 'w').write(s)
            print('stage_long.sh now copies SubscribeKit.tsx' if 'SubscribeKit.tsx' in s else 'WARN: add SubscribeKit.tsx to the cp line in ' + st)
    print('wired', f)

if __name__ == '__main__':
    cmd, folder = sys.argv[1], sys.argv[2]
    {'plan': lambda: plan(folder, '--dry' in sys.argv), 'audio': lambda: audio(folder), 'wire': lambda: wire(folder)}[cmd]()
