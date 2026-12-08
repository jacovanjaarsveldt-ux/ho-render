// lib-desk: shared "Desk" house style (archive-edit-style SKILL.md, 7 Dec 2026). Reused by every SR and HO Short and long.
// Fonts must sit in the video's public/ folder (prep.py copies lib-desk/public-common/*): Anton.woff2, SpecialElite-Regular.ttf,
// CourierPrime-Regular.ttf (HO; add the file before the first HO build).
import { continueRender, delayRender, staticFile, useVideoConfig } from "remotion";

export const FPS = 30;
export const W = 1080, H = 1920;
export const f = (s: number) => Math.round(s * FPS);

export type Ch = "sr" | "ho";
export const THEMES = {
  sr: { ink: "#15110C", paper: "#EFE6D2", accent: "#DD1118", type: "SpecialElite", typeFile: "SpecialElite-Regular.woff2", typeFallback: "SpecialElite-Regular.ttf", warmth: 0.08, contrast: 1.1 },
  ho: { ink: "#0E1114", paper: "#E6E8E6", accent: "#168AFF", type: "CourierPrime", typeFile: "CourierPrime-Regular.woff2", typeFallback: "CourierPrime-Regular.ttf", warmth: -0.06, contrast: 1.08 },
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
    // woff2 first; the .ttf is a fallback for older video folders whose public/ has no woff2 yet
    new FontFace(t.type, `url(${staticFile(t.typeFile)}) format("woff2"), url(${staticFile(t.typeFallback)}) format("truetype")`).load(),
  ]).then((ffs) => { ffs.forEach((ff) => (document.fonts as any).add(ff)); continueRender(h); });
}

// Tiny deterministic random (weave, wobble, grain choice) so every render is identical.
export function rnd(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// Safe zone for all text (SKILL.md section 6): x 120 to 960, y 250 to 1500.
export const SAFE = { x0: 120, x1: 960, y0: 250, y1: 1500 };

// Long-form (16:9, 1920x1080) safe zone (added 7 Dec for Long.tsx): all text inside x 150 to 1770, y 90 to 990
// (title-safe 8 percent at the sides; the bottom 90 px stays clear for the YouTube progress bar and controls).
export const SAFE_LONG = { x0: 150, x1: 1770, y0: 90, y1: 990 };
export const LONG_W = 1920, LONG_H = 1080;

// Layout of the current composition: every component that places text or draws an SVG over the frame reads this,
// so the same component works in a 9:16 Short and a 16:9 long. Short values are unchanged from the first Short.
export function useBox() {
  const { width: W, height: H } = useVideoConfig();
  const long = W > H;
  const safe = long ? SAFE_LONG : SAFE;
  return { W, H, long, safe,
    // anchors for chips: top-left, top-right, bottom-left (Short: the old fixed numbers)
    tl: long ? { top: 90, left: 150 } : { top: 262, left: 120 },
    tr: long ? { top: 90, right: 150 } : { top: 262, right: 120 },
    bl: long ? { bottom: 250, left: 150 } : { bottom: 640, left: 120 },
  };
}

// Longs and proof reels: load Anton and BOTH typewriter faces (a proof reel shows SR and HO parts; a real long still shows only one).
let loadedAll = false;
export function loadFontsAll() {
  if (loadedAll) return; loadedAll = true;
  const h = delayRender("fonts-all");
  const faces = [new FontFace("Anton", `url(${staticFile("Anton.woff2")}) format("woff2")`),
    ...(["sr", "ho"] as Ch[]).map((c) => { const t = THEMES[c]; return new FontFace(t.type, `url(${staticFile(t.typeFile)}) format("woff2"), url(${staticFile(t.typeFallback)}) format("truetype")`); })];
  Promise.all(faces.map((ff) => ff.load())).then((ffs) => { ffs.forEach((ff) => (document.fonts as any).add(ff)); continueRender(h); });
}
// average advance of the typewriter face, as a fraction of the font size (Courier Prime is monospaced 0.60; Special Elite averages about 0.56)
export const typeAdvance = (ch: Ch) => (ch === "ho" ? 0.6 : 0.56);

// shared easing helpers for the long components
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export function keyed<T extends { at: number }>(keys: T[], t: number, fields: (keyof T)[]): Record<string, number> {
  // piecewise interpolation between keyframes (sine in-out), holding before the first and after the last
  const out: Record<string, number> = {};
  if (!keys.length) return out;
  let i = keys.findIndex((k) => k.at > t);
  if (i === -1) { fields.forEach((fl) => (out[fl as string] = keys[keys.length - 1][fl] as unknown as number)); return out; }
  if (i === 0) { fields.forEach((fl) => (out[fl as string] = keys[0][fl] as unknown as number)); return out; }
  const a = keys[i - 1], b = keys[i]; const u = (t - a.at) / Math.max(1e-6, b.at - a.at); const e = (1 - Math.cos(Math.PI * clamp01(u))) / 2;
  fields.forEach((fl) => { const va = a[fl] as unknown as number, vb = b[fl] as unknown as number; out[fl as string] = va + (vb - va) * e; });
  return out;
}
