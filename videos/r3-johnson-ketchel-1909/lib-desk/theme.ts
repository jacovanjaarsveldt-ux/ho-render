// lib-desk: shared "Desk" house style (archive-edit-style SKILL.md, 7 Dec 2026). Reused by every SR and HO Short and long.
// Fonts must sit in the video's public/ folder (prep.py copies lib-desk/public-common/*): Anton.woff2, SpecialElite-Regular.ttf,
// CourierPrime-Regular.ttf (HO; add the file before the first HO build).
import { continueRender, delayRender, staticFile } from "remotion";

export const FPS = 30;
export const W = 1080, H = 1920;
export const f = (s: number) => Math.round(s * FPS);

export type Ch = "sr" | "ho";
export const THEMES = {
  sr: { ink: "#15110C", paper: "#EFE6D2", accent: "#DD1118", type: "SpecialElite", typeFile: "SpecialElite-Regular.ttf", warmth: 0.08, contrast: 1.1 },
  ho: { ink: "#0E1114", paper: "#E6E8E6", accent: "#168AFF", type: "CourierPrime", typeFile: "CourierPrime-Regular.ttf", warmth: -0.06, contrast: 1.08 },
} as const;
export const theme = (ch: Ch) => THEMES[ch];
export const ANTON = "Anton, Impact, sans-serif";
export const typeFace = (ch: Ch) => `${THEMES[ch].type}, 'Courier New', monospace`;

let loaded = false;
// Call once at module level of the entry (Short.tsx): blocks the render until both faces are loaded.
export function loadFonts(ch: Ch) {
  if (loaded) return; loaded = true;
  const h = delayRender("fonts");
  const t = THEMES[ch];
  Promise.all([
    new FontFace("Anton", `url(${staticFile("Anton.woff2")}) format("woff2")`).load(),
    new FontFace(t.type, `url(${staticFile(t.typeFile)})`).load(),
  ]).then((ffs) => { ffs.forEach((ff) => (document.fonts as any).add(ff)); continueRender(h); });
}

// Tiny deterministic random (weave, wobble, grain choice) so every render is identical.
export function rnd(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// Safe zone for all text (SKILL.md section 6): x 120 to 960, y 250 to 1500.
export const SAFE = { x0: 120, x1: 960, y0: 250, y1: 1500 };
