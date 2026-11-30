#!/bin/bash
# downloads every film in film_sources.json to pool/film/ (archive.org), 4 at a time, retries
mkdir -p pool/film
python3 -c "import json;[print(k+'|'+v) for k,v in json.load(open('film_sources.json')).items()]" | xargs -P 4 -I{} bash -c 'f="${1%%|*}"; u="${1#*|}"; for t in 1 2 3 4; do curl -sSL --retry 3 -o "pool/film/$f" "$u" && [ $(stat -c%s "pool/film/$f") -gt 100000 ] && break; sleep 10; done; ls -la "pool/film/$f"' _ {}
gh release download lostnukes-src -R jacovanjaarsveldt-ux/ho-render -D pool/film --clobber || true
ls -la pool/film
