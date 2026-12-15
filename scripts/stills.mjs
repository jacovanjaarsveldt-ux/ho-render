// branch cta-week only: renders the newsletter CTA as transparent PNG frames (one folder per composition) into out/stills
import fs from "node:fs"; import { execFileSync } from "node:child_process";
const [dir, entry] = process.argv.slice(2);
for (const id of JSON.parse(fs.readFileSync(`${dir}/layers.json`, "utf8")).layers) {
  execFileSync("npx", ["remotion", "render", `${dir}/${entry}`, id, `out/stills/${id}`, `--public-dir=${dir}/public`, "--sequence", "--image-format=png", "--image-sequence-pattern=[frame].[ext]", "--concurrency=4", "--log=warn"], { stdio: "inherit" });
  const n = fs.readdirSync(`out/stills/${id}`).length; console.log(id, n, "frames"); if (n < 60) process.exit(1);
}
