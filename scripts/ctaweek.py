# branch cta-week-long (15 Dec 2026 evening): 165-frame pop-up in a mid / late / end slot, 150-frame end card, layers from cta-layers-long.zip.
# branch cta-week only. jobs.json = {"mode": "look"|"build", "jobs": [{slug, ch, arm, src}]}
# look:  info.json + a sheet of the last 2.7 s of each source, with the pop-up card's area outlined.
# build: pop-up over the last 81 frames, or a 60-frame end card after the last frame; one x264 encode of the whole file; QA json + sheets.
import sys, json, os, subprocess as sp, zipfile, urllib.request, re
import numpy as np, cv2
REL = "https://github.com/jacovanjaarsveldt-ux/ho-render/releases/download/cta-week-long/cta-layers-long.zip"
W, H, POP, END, XF = 1080, 1920, 165, 150, 9
jf, out = sys.argv[1:3]; J = json.load(open(jf)); os.makedirs("dl", exist_ok=True)
sh = lambda *a, **k: sp.run([str(x) for x in a], check=True, capture_output=True, **k)

def probe(p):
    d = json.loads(sh("ffprobe", "-v", "error", "-count_packets", "-show_streams", "-show_format", "-of", "json", p).stdout)
    v = [s for s in d["streams"] if s["codec_type"] == "video"][0]; a = [s for s in d["streams"] if s["codec_type"] == "audio"]
    a = a[0] if a else {}
    return dict(w=v["width"], h=v["height"], fps=v["r_frame_rate"], n=int(v["nb_read_packets"]), pix=v["pix_fmt"], range=v.get("color_range"), space=v.get("color_space"),
        prim=v.get("color_primaries"), trc=v.get("color_transfer"), vs=float(v.get("start_time", 0)), vd=float(v.get("duration", 0)), vbr=int(v.get("bit_rate", 0)),
        ac=a.get("codec_name"), ar=a.get("sample_rate"), ach=a.get("channels"), abr=a.get("bit_rate"), as_=float(a.get("start_time", 0)), ad=float(a.get("duration", 0)), size=int(d["format"]["size"]))

def cs(i):
    m = "bt601" if i["space"] in ("smpte170m", "bt470bg") else "bt709"
    return m, ("full" if i["range"] == "pc" or i["pix"].startswith("yuvj") else "limited")

FL = "flags=lanczos+accurate_rnd+full_chroma_int+full_chroma_inp"
def frames(p, i, a, b):
    m, r = cs(i)
    raw = sh("ffmpeg", "-nostdin", "-v", "error", "-i", p, "-an", "-vf", f"trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS,scale=in_color_matrix={m}:in_range={r}:out_range=full:{FL},format=rgb24", "-fps_mode", "passthrough", "-f", "rawvideo", "-").stdout
    f = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3); assert len(f) == b - a, (len(f), a, b); return f

def sheet(fr, labels, path, cols, w=360, box=False):
    h = w * 16 // 9; t = []
    for f, l in zip(fr, labels):
        s = cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA)
        if box: k = w / W; cv2.rectangle(s, (int(190*k), int(250*k)), (int(890*k), int(525*k)), (255, 220, 0), 2)
        cv2.rectangle(s, (0, 0), (w, 20), (0, 0, 0), -1); cv2.putText(s, l, (4, 15), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 0), 1, cv2.LINE_AA); t.append(s)
    while len(t) % cols: t.append(np.zeros_like(t[0]))
    cv2.imwrite(path, cv2.cvtColor(np.vstack([np.hstack(t[i:i+cols]) for i in range(0, len(t), cols)]), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 86])

def layers():
    if not os.path.isdir("layers"): urllib.request.urlretrieve(REL, "l.zip"); zipfile.ZipFile("l.zip").extractall("layers")
def seq(name, n):
    fs = sorted(os.listdir(f"layers/{name}"), key=lambda x: int(re.findall(r"\d+", x)[-1])); assert len(fs) == n, (name, len(fs))
    return [f"layers/{name}/{f}" for f in fs]
def rd(p): return cv2.imread(p, cv2.IMREAD_UNCHANGED)
def over(bg, png):   # straight-alpha RGBA (BGRA from cv2) over float rgb
    a = png[:, :, 3:4].astype(np.float32) / 255; return bg * (1 - a) + png[:, :, 2::-1].astype(np.float32) * a

def popup(p, i, s0, n_cta, ch, tail):
    # frames s0 .. s0+n_cta of the source get the pop-up. mid/late: the card fades out over the last XF frames (the layer set with x); end: plain layers, no exit.
    x = "" if tail else "x"; LP, MP = seq(f"{ch}-popup{x}", POP), seq(f"ho-popupmatte{x}", POP)
    idx = list(range(n_cta)) if tail else list(range(n_cta - XF)) + list(range(POP - XF, POP))
    for c0 in range(0, n_cta, 30):
        c1 = min(n_cta, c0 + 30); S = frames(p, i, s0 + c0, s0 + c1)
        for f, k in zip(S, idx[c0:c1]): yield popup1(f, rd(LP[k]), rd(MP[k]))
def popup1(f, l, m):
    if True:
        a = m[:, :, 3:4].astype(np.float32) / 255; F = f.astype(np.float32)
        if a.max() > 0:
            y0, y1 = 150, 650; b = F.copy(); b[y0:y1] = cv2.GaussianBlur(F[y0-100:y1+100], (0, 0), 14)[100:-100]; F = F * (1 - a) + b * a
        return np.clip(over(F, l) + 0.5, 0, 255).astype(np.uint8)

def endcard(last, ch):
    L = seq(f"{ch}-endcard", END); F = last.astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); d = np.sqrt(((xx - W/2) / (W/2 * 2**.5))**2 + ((yy - H/2) / (H/2 * 2**.5))**2)
    vig = (np.clip((d - .4) / .6, 0, 1) * .45)[:, :, None]
    for t, lp in enumerate(L):
        l = rd(lp); u = min(1, t / 10); k = 1 - (1 - u)**3; p = 1 + .05 * np.sin(np.pi / 2 * t / END)
        b = cv2.GaussianBlur(F, (0, 0), J.get("blur", 24) * k) if k > 0 else F
        g = (b @ np.array([.2126, .7152, .0722], np.float32))[:, :, None]; b = g + (b - g) * (1 - .85 * k)
        b = cv2.warpAffine(b, np.float32([[p, 0, W/2*(1-p)], [0, p, H/2*(1-p)]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        o = .62 * k; b = b * (1 - o) + np.array([6, 6, 8], np.float32) * o; b = b * (1 - vig * k)
        yield np.clip(over(b, l) + 0.5, 0, 255).astype(np.uint8)

def build(j, p, i):
    m, r = cs(i); n = i["n"]; pop = j["arm"] == "popup"
    if pop:
        tail = j["slot"] == "end"; L = j["len"]; s0 = n - L if tail else int(round(j["start"] * 30)); assert s0 + L <= n and s0 >= 240, (s0, L, n)
        new = popup(p, i, s0, L, j["ch"], tail); aft = n - s0 - L
    else:
        s0, L, aft = n, END, 0; new = endcard(frames(p, i, n - 1, n)[0], j["ch"])
    dst = f"{out}/{j.get('out') or os.path.basename(j['src'])[:-4]}-cta.mp4"
    pre = f"[0:v]trim=end_frame={s0},setpts=N/30/TB,format={i['pix']},setsar=1[a];" if s0 < n else f"[0:v]trim=end_frame={n},setpts=N/30/TB,format={i['pix']},setsar=1[a];"
    fc = pre + f"[1:v]scale=in_range=full:out_color_matrix={m}:out_range={r}:{FL},format={i['pix']},setpts=N/30/TB,setsar=1[b];"
    if pop and s0 + L < n:
        fc += f"[0:v]trim=start_frame={s0+L},setpts=N/30/TB,format={i['pix']},setsar=1[c];[a][b][c]concat=n=3:v=1:a=0[v]"
    elif pop:
        fc += "[a][b]concat=n=2:v=1:a=0[v]"
    else:
        fc += "[a][b]concat=n=2:v=1:a=0[v]"
    if pop: fc = fc.replace(pre, f"[0:v]trim=end_frame={s0},setpts=N/30/TB,format={i['pix']},setsar=1[a];")
    aud = ["-map", "0:a", "-c:a", "copy"]
    if not pop:
        T = n / 30; fc += f";[0:a]atrim=end={T:.5f},afade=t=out:st={T-0.25:.4f}:d=0.25,apad=whole_dur={T+END/30:.4f}[au]"; aud = ["-map", "[au]", "-c:a", "aac", "-b:a", "192k", "-ar", i["ar"], "-ac", str(i["ach"])]
    tags = sum([[f, v] for f, v in (("-colorspace", i["space"]), ("-color_primaries", i["prim"]), ("-color_trc", i["trc"]), ("-color_range", i["range"])) if v and v != "unknown"], [])
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", p, "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-filter_complex", fc, "-map", "[v]", *aud,
           "-r", "30", "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-maxrate", "16000k", "-bufsize", "32000k", "-pix_fmt", i["pix"], *tags, "-movflags", "+faststart", dst]
    q = sp.Popen(cmd, stdin=sp.PIPE, stderr=sp.PIPE)
    try:
        for f in new: q.stdin.write(f.tobytes())
        q.stdin.close()
    except BrokenPipeError: pass
    e = q.stderr.read(); q.wait(); assert q.returncode == 0, e.decode()[-900:]
    return dst, s0, L

def qa(j, p, i, dst, s0, L):
    o = probe(dst); pop = j["arm"] == "popup"; want = i["n"] + (0 if pop else END); f = []
    if o["n"] != want: f.append(f"frames {o['n']} want {want}")
    if abs(o["ad"] - o["vd"]) > .12 and abs((o["ad"] - o["vd"]) - (i["ad"] - i["vd"])) > .05: f.append(f"audio {o['ad']} video {o['vd']}")
    if (o["ar"], o["ach"], o["fps"], o["w"], o["h"], o["pix"]) != (i["ar"], i["ach"], i["fps"], i["w"], i["h"], i["pix"]): f.append("spec changed")
    bl = lambda q: len(re.findall("black_start", sp.run(["ffmpeg", "-nostdin", "-i", q, "-an", "-vf", "blackdetect=d=0.03:pix_th=0.08:pic_th=0.98", "-f", "null", "-"], capture_output=True, text=True).stderr))
    b0, b1 = bl(p), bl(dst)
    if b1 > b0: f.append(f"black runs {b1} source {b0}")
    pcm = lambda q: np.frombuffer(sh("ffmpeg", "-nostdin", "-v", "error", "-i", q, "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "-").stdout, np.int16).astype(np.float64)
    a, b = pcm(p), pcm(dst); n = min(len(a), len(b), 8000 * 60); x = np.fft.rfft(a[:n], 2*n); y = np.fft.rfft(b[:n], 2*n); c = np.fft.irfft(y * np.conj(x)); lag = int(np.argmax(c)); lag = lag - 2*n if lag > n else lag
    ms = lag / 8; rms = float(np.sqrt((b**2).mean()))
    if abs(ms) > 25: f.append(f"audio shift {ms} ms")
    if rms < 100: f.append("audio near silent")
    # untouched picture: 5 frames outside the CTA window must equal the source
    ok = [k for k in np.linspace(10, i["n"] - 5, 40).astype(int) if not (s0 - 2 <= k < s0 + L + 2) and k < i["n"]][:5]; df = []
    for k in ok: df.append(float(np.abs(frames(p, i, k, k+1)[0].astype(int) - frames(dst, o, k, k+1)[0].astype(int)).mean()))
    if df and max(df) > 6: f.append(f"picture differs {df}")
    # sheet 1: the CTA window, a frame every 15 (plus the first and last); sheet 2: the last 7 s of the output, 1 frame a second
    ix = sorted(set(list(range(0, L, 15)) + [L - 1])); fr = [frames(dst, o, s0 + k, s0 + k + 1)[0] for k in ix]
    sheet(fr, [f"cta f{k}" for k in ix], f"{out}/{j['slug']}-sheet.jpg", 8, 270)
    e = o["n"]; tx = list(range(max(0, e - 210), e, 30)) + [e - 1]; tf = [frames(dst, o, k, k+1)[0] for k in tx]
    sheet(tf, [f"{(k-e)/30:+.1f}s" for k in tx], f"{out}/{j['slug']}-tail.jpg", 8, 270)
    mid = s0 + (L - XF - 1 if pop else 90)
    cv2.imwrite(f"{out}/{j['slug']}-full.jpg", cv2.cvtColor(np.hstack([frames(dst, o, s0 + 12, s0 + 13)[0], frames(dst, o, min(mid, e - 1), min(mid, e - 1) + 1)[0]]), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 88])
    return dict(ok=not f, fails=f, frames=o["n"], dur=round(o["vd"], 2), audio=round(o["ad"], 2), shift_ms=ms, rms=round(rms), black=[b0, b1], diff=[round(q, 2) for q in df], mb=round(o["size"] / 1e6, 1), mbps=round(o["vbr"] / 1e6, 1), start=s0, len=L)

res = {}
if J["mode"] == "build": layers()
for j in J["jobs"]:
    try:
        p = f"dl/{j['slug']}.mp4"; sh("curl", "-fsSL", "--retry", "5", "--retry-all-errors", "-o", p, j["src"]); i = probe(p); assert (i["w"], i["h"], i["fps"]) == (W, H, "30/1"), i
        if J["mode"] == "look":
            n = i["n"]; T = frames(p, i, n - 81, n); ix = [0, 13, 27, 40, 54, 67, 80]
            sheet([T[k] for k in ix], [f"{j['slug']} {(k-81)/30:.1f}s" for k in ix], f"{out}/{j['slug']}.jpg", 7, 300, True); res[j["slug"]] = i
        else:
            d = build(j, p, i); res[j["slug"]] = dict(qa(j, p, i, *d), arm=j["arm"], file=os.path.basename(d[0]))
    except Exception as e:
        res[j["slug"]] = dict(ok=False, fails=[repr(e)[-600:] + (e.stderr.decode()[-400:] if getattr(e, "stderr", None) else "")])
    print(j["slug"], json.dumps(res[j["slug"]]), flush=True)
json.dump(res, open(f"{out}/{'info' if J['mode']=='look' else 'qa'}-{J['jobs'][0]['slug']}.json", "w"), indent=1)
