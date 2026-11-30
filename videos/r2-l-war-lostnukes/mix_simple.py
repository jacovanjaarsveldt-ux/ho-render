#!/usr/bin/env python3
"""Voice-only long mix (30 Nov 2026, cloud): vo/vo.mp3 -> out/mix.wav at film length (timeline end), gentle 3:1 compression, two-pass loudnorm to -14 LUFS, TP -1.5."""
import json, subprocess, re
TL = json.load(open('timeline.json')); D = TL.get('subkit', {}).get('film_end', TL['end'])
def run(*a): subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', *a], check=True)
run('-i', 'vo/vo.mp3', '-af', f'acompressor=threshold=-28dB:ratio=3:attack=15:release=300:makeup=1,apad=whole_dur={D}', '-t', str(D), '-ar', '48000', '-ac', '1', 'out/v0.wav')
r = subprocess.run(['ffmpeg', '-nostdin', '-i', 'out/v0.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
m = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
run('-i', 'out/v0.wav', '-af', f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true", '-ar', '48000', '-ac', '1', 'out/mix.wav')
print('mix done', D)
