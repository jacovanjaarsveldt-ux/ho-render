"""stt.py <dir> <outdir>: speech to text with word timestamps (faster-whisper, CPU int8) for every mp3 in <dir>.
Called by clipstrips.sh when public/clips/stt/ exists (QA of narration lines v_*, locating mission audio m_*). Runs on the Actions machine."""
import glob, json, os, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
D, O = sys.argv[1], sys.argv[2]; os.makedirs(O, exist_ok=True)
VM, MM = os.environ.get("STT_VOICE", "small.en"), os.environ.get("STT_MISSION", "medium.en")
models = {}
def m(name):
    if name not in models: models[name] = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=os.cpu_count())
    return models[name]
for f in sorted(glob.glob(D + "/*.mp3")):
    b = os.path.basename(f)[:-4]
    pcm = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", f, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768  # decoded by ffmpeg: no PyAV file handling
    segs, info = m(VM if b.startswith("v_") else MM).transcribe(audio, language="en", word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    out = [{"s": round(s.start, 2), "e": round(s.end, 2), "t": s.text.strip(),
            "words": [{"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2), "p": round(w.probability, 2)} for w in (s.words or [])]} for s in segs]
    json.dump(out, open(f"{O}/{b}.json", "w"))
    print(b, " | ".join(x["t"] for x in out)[:300], flush=True)
