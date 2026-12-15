#!/bin/bash
# branch cta-week-long: videos/<v>/jobs.json mode "layers" renders the transparent CTA layers (videos/ctalayers) into out/strips/cta-layers-long.zip;
# any other mode composites the newsletter CTA onto finished Shorts (scripts/ctaweek.py). Output in out/strips.
set -e
J="$(dirname "$(dirname "$1")")/jobs.json"; mkdir -p out/strips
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
