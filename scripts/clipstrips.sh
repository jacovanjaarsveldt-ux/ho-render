#!/bin/bash
# branch cta-week-long: videos/<v>/jobs.json mode "layers" renders the transparent CTA layers (videos/ctalayers) into out/strips/cta-layers-long.zip;
# any other mode composites the newsletter CTA onto finished Shorts (scripts/ctaweek.py). Output in out/strips.
set -e
J="$(dirname "$(dirname "$1")")/jobs.json"; mkdir -p out/strips
if grep -qE '"mode": ?"publish"' "$J"; then
  # videos/<v>/jobs.json {"mode":"publish","runs":[ids]}: copies every mp4 / jpg / json of those runs' artifacts into release cta-week-long
  for id in $(python3 -c "import json,sys;print(' '.join(str(x) for x in json.load(open(sys.argv[1]))['runs']))" "$J"); do
    mkdir -p pub/$id && gh run download $id -R jacovanjaarsveldt-ux/ho-render -D pub/$id
    find pub/$id \( -name '*.mp4' -o -name '*.jpg' -o -name '*.json' \) -print0 | xargs -0 -n 20 gh release upload cta-week-long -R jacovanjaarsveldt-ux/ho-render --clobber
  done
  exit 0
fi
if grep -q '"mode": "layers"' "$J"; then
  npx remotion browser ensure
  V=videos/ctalayers; mkdir -p out/layers
  for c in ho-popup sr-popup ho-popupx sr-popupx ho-popupmatte ho-popupmattex ho-endcard sr-endcard; do
    npx remotion render $V/index.tsx $c out/layers/$c --sequence --image-format=png --public-dir=$V/public --concurrency=$(nproc) --log=error
    echo "$c $(ls out/layers/$c | wc -l)"
  done
  (cd out/layers && zip -qr ../strips/cta-layers-long.zip .)
  exit 0
fi
sudo apt-get install -y -qq fonts-dejavu-core >/dev/null
python3 -m venv /tmp/v && /tmp/v/bin/pip install -q numpy opencv-python-headless
/tmp/v/bin/python scripts/ctaweek.py "$J" out/strips
