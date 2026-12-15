#!/bin/bash
# branch cta-week only: composites the newsletter CTA onto finished Shorts (videos/<v>/jobs.json). Output in out/strips.
set -e
J="$(dirname "$(dirname "$1")")/jobs.json"; mkdir -p out/strips
sudo apt-get install -y -qq fonts-dejavu-core >/dev/null
python3 -m venv /tmp/v && /tmp/v/bin/pip install -q numpy opencv-python-headless
/tmp/v/bin/python scripts/ctaweek.py "$J" out/strips
