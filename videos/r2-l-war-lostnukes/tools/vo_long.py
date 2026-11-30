#!/usr/bin/env python3
"""vo_long.py <script.md> <outdir>  -- SportsRoom long voice: ElevenLabs John (voice B, eleven_v4, stability 0.6), natural speed 1.0x (coordinator 26 Nov, Jaco 14 Oct rule), one take per line.
Based on scripts/vo-round2.py (same voice, model, settings, cache by text). Differences for the long:
 - SPEED env (default 1.0, as vo-round2 does for longs); one-sentence-per-line takes; raw takes kept so speed can change at no cost
 - reads the spoken part after the first '---' up to '## Production map' / '## Sources' / '## Notes'
 - '## Chapter N: <name>' (or '### <name>') headings are recorded as chapter markers in vo.json
 - '[SUBSCRIBE]' / '[SUBSCRIBE n]' lines are spoken without the marker; other [..] lines ([CODED: ...]) are not spoken
 - CHGAP env (default 0.9 s): extra silence before each chapter after the first (a breath at the countdown card)
Cached takes (h<hash>.wav) are reused, so re-running with another CHGAP costs nothing."""
import hashlib, json, os, re, subprocess, sys, urllib.request
from pathlib import Path
VOICE, MODEL, STAB, GAP = "zLHd0iRkfjUxp3fHjKNk", "eleven_v4", 0.6, 0.35
SPEED = float(os.environ.get("SPEED", "1.0"))  # 1.0 = natural speed (vo-round2.py default for longs)
CHGAP = float(os.environ.get("CHGAP", "0.9"))
src, out = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
key = os.environ.get("XI_KEY") or next((l.split("=", 1)[1].strip().strip('"') for l in open(Path.home() / "Projects/history-outscaled/.env") if l.startswith(("ELEVENLABS_API_KEY", "XI_API_KEY"))), None) if (Path.home() / "Projects/history-outscaled/.env").exists() else None
items, on = [], False
for line in src.read_text().splitlines():
    t = line.strip()
    if not on:
        if t == "---": on = True
        continue
    if re.match(r"##\s*(production map|sources|notes|self-score|revision|editor|checks|judges)", t, re.I): break
    if re.match(r"##\s*script\s*$", t, re.I): continue
    m = re.match(r"#{2,3}\s*(?:Chapter\s*\d+\s*:\s*)?(.+)", t)
    if m: items.append(("chapter", re.sub(r"^\[CHAPTER:\s*|\]$", "", m.group(1).strip()))); continue
    if not t or t.startswith(("#", "|", "-", "**", ">", "---")): continue
    m = re.match(r"\[SUBSCRIBE(?: \d)?\]\s*(.*)", t)
    if m:
        t = m.group(1)
        if not t: continue
        items.append(("say", t, True)); continue
    if t.startswith("["): continue
    t = re.sub(r"\s*\[[^\]]*\]\s*", " ", t).strip()
    if t: items.append(("say", t, False))
def tts(text, path):
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128",
        data=json.dumps({"text": text, "model_id": MODEL, "voice_settings": {"stability": STAB, "similarity_boost": 0.75}}).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json"})
    for k in range(3):
        try: path.write_bytes(urllib.request.urlopen(req, timeout=180).read()); return
        except Exception as e: print("retry", k, e, flush=True)
    raise SystemExit("tts failed: " + text)
dur = lambda p: float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)]))
hk = lambda text: hashlib.md5(text.encode()).hexdigest()[:10]
parts, manifest, chapters, t0, n, nch = [], [], [], 0.0, 0, 0
TTSONLY = os.environ.get("TTSONLY") == "1"
if TTSONLY:
    import concurrent.futures as cf
    todo = [it[1] for it in items if it[0] == "say" and not (out / f"h{hk(it[1])}-raw.mp3").exists()]
    with cf.ThreadPoolExecutor(4) as ex: list(ex.map(lambda t: tts(t, out / f"h{hk(t)}-raw.mp3"), todo))
    print("tts done", len(todo)); sys.exit(0)
sil = out / "chgap.wav"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", str(CHGAP), str(sil)], check=True)
for it in items:
    if it[0] == "chapter":
        if nch and CHGAP > 0: parts.append(sil); t0 += CHGAP
        chapters.append({"name": it[1], "at": round(t0, 2)}); nch += 1; continue
    _, text, sub = it; n += 1
    raw, legacy, fast = out / f"h{hk(text)}-raw.mp3", out / f"h{hk(text)}.wav", out / f"h{hk(text)}-s{SPEED}.wav"
    if not fast.exists():
        if raw.exists(): srcf, tempo, trim = raw, SPEED, ""
        elif legacy.exists(): srcf, tempo, trim = legacy, SPEED / 1.08, f"atrim=end={dur(legacy) - GAP},"   # first takes were saved at 1.08x without the raw file
        else: tts(text, raw); srcf, tempo, trim = raw, SPEED, ""
        tf = f"atempo={tempo}," if abs(tempo - 1) > 1e-3 else ""
        subprocess.run(["nice", "-n", "19", "ffmpeg", "-loglevel", "error", "-y", "-i", str(srcf), "-filter:a", f"{trim}{tf}apad=pad_dur={GAP}", "-ar", "44100", "-ac", "1", str(fast)], check=True)
    d = dur(fast)
    manifest.append({"n": n, "text": text, "start": round(t0, 2), "end": round(t0 + d - GAP, 2), "chapter": chapters[-1]["name"] if chapters else "", "sub": sub})
    parts.append(fast); t0 += d
    print(f"{n:3d} {d:5.1f}s {text[:70]}", flush=True)
(out / "list.txt").write_text("".join(f"file '{p.name}'\n" for p in parts))
subprocess.run(["nice", "-n", "19", "ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(out / "list.txt"), "-c:a", "libmp3lame", "-b:a", "192k", str(out / "vo.mp3")], check=True)
(out / "vo.json").write_text(json.dumps({"source": str(src), "voice": VOICE, "model": MODEL, "stability": STAB, "speed": SPEED, "chgap": CHGAP, "duration": round(t0, 2), "chapters": chapters, "paragraphs": manifest}, indent=1))
print(f"vo.mp3 {t0:.1f} s = {int(t0 // 60)}:{t0 % 60:04.1f}, {n} lines, {len(chapters)} chapters")
