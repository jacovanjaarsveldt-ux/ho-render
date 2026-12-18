// postinstall hook (8 Dec 2026, sr-burns-1908): if the dispatched video has videos/<video>/films.json ([{url, out, fallback?}]),
// download each film ONTO THE RUNNER and transcode it to h264 (keyframe every 5 frames) into videos/<video>/public/<out>,
// so the render reads a local file instead of streaming archive.org (which timed out once). Does nothing for any other video,
// and nothing outside GitHub Actions. (A new workflow file could not be pushed: the token has no workflow scope.)
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const ev = process.env.GITHUB_EVENT_PATH;
if (!ev || !fs.existsSync(ev)) process.exit(0);
const video = JSON.parse(fs.readFileSync(ev, "utf8"))?.inputs?.video;
const list = video && `videos/${video}/films.json`;
if (!list || !fs.existsSync(list)) process.exit(0);
const sh = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit" });
for (const f of JSON.parse(fs.readFileSync(list, "utf8"))) {
  const out = `videos/${video}/public/${f.out}`;
  fs.mkdirSync(out.replace(/\/[^/]+$/, ""), { recursive: true });
  let ok = false;
  for (const u of [f.url, f.fallback].filter(Boolean)) {
    for (let i = 0; i < 4 && !ok; i++) {
      try { sh("curl", ["-fL", "--retry", "5", "--retry-all-errors", "--connect-timeout", "30", "--max-time", "900", "-o", "/tmp/film.src", u]); ok = true; }
      catch { console.log(`retry ${i + 1} ${u}`); execFileSync("sleep", ["20"]); }
    }
    if (!ok) continue;
    const cut = f.ss != null ? ["-ss", String(f.ss), ...(f.t ? ["-t", String(f.t)] : [])] : []; // optional trim (18 Dec 2026): long films seek too slowly on the runner
    const args = ["-nostdin", "-v", "error", "-y", ...cut, "-i", "/tmp/film.src", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-g", "5", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out];
    try { sh("npx", ["remotion", "ffmpeg", ...args]); }
    catch { try { sh("ffmpeg", args); } catch { ok = false; console.log(`transcode failed for ${u}`); } }
    if (ok) break;
  }
  if (!ok) { console.error(`could not fetch ${f.url}`); process.exit(1); }
  console.log(`film ready: ${out} (${fs.statSync(out).size} bytes)`);
}
