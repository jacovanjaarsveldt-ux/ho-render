#!/bin/bash
# QA strips for AI clips: every clip at 2 fps, tiled, plus a clip info line. Run on the Actions machine, not the laptop.
# Frame logs (added 7 Dec, longs): if $D/framelog.txt exists, each line "name url [step_s] [cols]x[rows] [width]" is downloaded on the
# runner and turned into contact sheets of one frame every step_s seconds (default 2), each frame stamped with its source time (h:mm:ss).
D="$1"; mkdir -p out/strips; touch out/strips/info.txt
FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
for f in "$D"/*.mp4; do
  [ -e "$f" ] || continue
  b=$(basename "$f" .mp4)
  ffprobe -v error -show_entries stream=width,height,r_frame_rate,duration -of csv=p=0 "$f" | head -1 | sed "s/^/$b: /" >> out/strips/info.txt
  ffmpeg -v error -y -i "$f" -vf "fps=2,scale=320:-2,tile=8x2" -frames:v 1 -q:v 3 "out/strips/$b.jpg"
done
if [ -f "$D/framelog.txt" ]; then
  mkdir -p dl
  while read -r name url step grid width; do
    [ -z "$name" ] && continue; case "$name" in \#*) continue;; esac
    step=${step:-2}; grid=${grid:-5x8}; width=${width:-384}
    echo "== $name  $url  every ${step}s  grid $grid  width $width"
    curl -sSL --retry 4 </dev/null -o "dl/$name.src" "$url" || { echo "download failed: $name"; continue; }
    ffprobe </dev/null -v error -show_entries format=duration:stream=width,height,r_frame_rate -of compact "dl/$name.src" | sed "s/^/$name: /" >> out/strips/info.txt
    mkdir -p "out/strips/$name"
    ffmpeg -nostdin -v error -y -i "dl/$name.src" -an -vf "select='isnan(prev_selected_t)+gte(t-prev_selected_t\,${step}-0.001)',scale=${width}:-2,drawtext=fontfile=${FONT}:text='%{pts\:hms}':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.6:boxborderw=4,tile=${grid}:padding=4:color=white" -fps_mode vfr -q:v 3 "out/strips/$name/sheet_%03d.jpg"
    ls "out/strips/$name" | wc -l | sed "s/^/$name sheets: /"
  done < "$D/framelog.txt"
fi
if [ -d "$D/stt" ]; then   # speech to text (added 8 Dec): narration QA and mission-audio search, JSON per mp3 into out/strips/stt
  python3 -m venv /tmp/sttv && /tmp/sttv/bin/pip install -q "faster-whisper>=1.1.1" && /tmp/sttv/bin/python scripts/stt.py "$D/stt" out/strips/stt
fi
cat out/strips/info.txt
