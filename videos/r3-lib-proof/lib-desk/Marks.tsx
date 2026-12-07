// AccentMark (the narrator's pencil), HookLabel, Tag, Slug (SKILL.md sections 6, 8, 15).
import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { Ch, rnd, theme, typeFace } from "./theme";

// Hand-drawn path through points with a slight wobble (seeded, so every render is the same).
function wobblePath(pts: number[][], seed: number, amp: number, steps = 6) {
  const out: number[][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    for (let k = 0; k < steps; k++) {
      const t = k / steps; const j = (rnd(seed + i * 7 + k) - 0.5) * 2 * amp;
      const nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1;
      out.push([x0 + (x1 - x0) * t + nx / L * j, y0 + (y1 - y0) * t + ny / L * j]);
    }
  }
  out.push(pts[pts.length - 1]);
  return "M " + out.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ");
}
function ringPts(cx: number, cy: number, rx: number, ry: number, rot: number, seed: number) {
  // a pencil ring: slightly more than one turn, start and end overlap, radius drifts a little
  const n = 40, pts: number[][] = [], a0 = -2.2 + rnd(seed) * 0.4;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * Math.PI * 2.18; const k = 1 + (rnd(seed + i) - 0.5) * 0.05 + (i / n) * 0.06;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k; const c = Math.cos(rot), s = Math.sin(rot);
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return "M " + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ");
}

export type MarkProps = {
  kind: "ring" | "underline" | "bracket" | "arrow" | "tick" | "strike" | "x" | "slash";
  pts: number[];        // ring: [cx, cy, rx, ry]; arrow: [x0, y0, x1, y1] (tip at x1, y1); underline/strike: [x0, y, x1]; bracket: [x, y0, y1] (opens right if w>0 side=1);
                        // tick / x: [cx, cy, size]
  draw?: number;        // frames to draw (9); 0 = already drawn at frame 0
  p0?: number;          // progress at frame 0 (0.5 = half drawn on frame 0, the frame-0 tease)
  seed?: number; w?: number; white?: boolean; ch: Ch;
};
export const AccentMark: React.FC<MarkProps> = ({ kind, pts, draw = 9, p0 = 0, seed = 1, w = 14, white, ch }) => {
  const fr = useCurrentFrame();
  const p = draw <= 0 ? 1 : interpolate(fr, [0, draw], [p0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const col = white ? "#F4F1EA" : theme(ch).accent;
  const st = { fill: "none", stroke: col, strokeWidth: w, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: string[] = [];
  if (kind === "ring") paths.push(ringPts(pts[0], pts[1], pts[2], pts[3], -0.14, seed));
  else if (kind === "underline" || kind === "strike") paths.push(wobblePath([[pts[0], pts[1]], [pts[2], pts[1] + (kind === "strike" ? -6 : 4)]], seed, 2.5));
  else if (kind === "arrow") {
    const [x0, y0, x1, y1] = pts; const mx = (x0 + x1) / 2 + (y1 - y0) * 0.18, my = (y0 + y1) / 2 - (x1 - x0) * 0.18;
    const curve: number[][] = []; for (let i = 0; i <= 12; i++) { const t = i / 12; curve.push([(1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1]); }
    paths.push(wobblePath(curve, seed, 1.5, 2));
    const ang = Math.atan2(y1 - curve[10][1], x1 - curve[10][0]), L = 52;
    paths.push(`M ${x1 - L * Math.cos(ang - 0.5)} ${y1 - L * Math.sin(ang - 0.5)} L ${x1} ${y1} L ${x1 - L * Math.cos(ang + 0.5)} ${y1 - L * Math.sin(ang + 0.5)}`);
  } else if (kind === "bracket") {
    const [x, y0, y1] = pts; const d = 34;
    paths.push(wobblePath([[x - d, y0], [x, y0 + 6], [x, (y0 + y1) / 2 - 10], [x + 18, (y0 + y1) / 2], [x, (y0 + y1) / 2 + 10], [x, y1 - 6], [x - d, y1]], seed, 1.5, 3));
  } else if (kind === "tick") { const [cx, cy, s] = pts; paths.push(wobblePath([[cx - s * 0.5, cy], [cx - s * 0.1, cy + s * 0.4], [cx + s * 0.6, cy - s * 0.6]], seed, 1.5, 3)); }
  else if (kind === "slash") paths.push(wobblePath([[pts[0], pts[1]], [pts[2], pts[3]]], seed, 2.5, 8)); // slash: [x0, y0, x1, y1], one stroke through a block (Round Card strike)
  else if (kind === "x") { const [cx, cy, s] = pts; paths.push(wobblePath([[cx - s, cy - s], [cx + s, cy + s]], seed, 2), wobblePath([[cx + s, cy - s], [cx - s, cy + s]], seed + 3, 2)); }
  const n = paths.length;
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ filter: "drop-shadow(0 3px 2px rgba(0,0,0,.5))" }}>
      {paths.map((d, i) => { const q = Math.max(0, Math.min(1, p * n - i)); return <path key={i} d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - q} {...st} />; })}
    </svg>
  </AbsoluteFill>;
};

// Paper tab (used by HookLabel and Slug)
const Tab: React.FC<{ ch: Ch; fs: number; children: React.ReactNode; rot?: number; pad?: string }> = ({ ch, fs, children, rot = -1.2, pad = "14px 30px 10px" }) => {
  const th = theme(ch);
  return <div style={{ display: "inline-block", fontFamily: typeFace(ch), fontSize: fs, color: th.ink, background: th.paper, padding: pad, letterSpacing: "0.05em",
    transform: `rotate(${rot}deg)`, boxShadow: "0 6px 14px rgba(0,0,0,.45)", borderRadius: 3, whiteSpace: "pre", lineHeight: 1.05,
    backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.25), rgba(0,0,0,.06))" }}>{children}</div>;
};

// Frame-1 label: 2 to 6 words on a paper tab, on from frame 0 (no fade-in), inside x 110-970 and y 300-560, gone by the first cut.
export const HookLabel: React.FC<{ ch: Ch; t: string; fs?: number; y?: number; dx?: number; dy?: number }> = ({ ch, t, fs = 76, y = 330, dx = 0, dy = 0 }) =>
  <AbsoluteFill style={{ alignItems: "center", paddingTop: y, pointerEvents: "none" }}>
    <div style={{ transform: `translate(${dx}px, ${dy}px)` }}><Tab ch={ch} fs={fs} pad="20px 38px 14px">{t}</Tab></div>
  </AbsoluteFill>;

// Slug: small typed paper tab on every hedged or stand-in picture (LEGEND, REPORTED, TRAINING, up to 4 words).
export const Slug: React.FC<{ ch: Ch; t: string; pos?: "tl" | "tr" | "bl" }> = ({ ch, t, pos = "tl" }) =>
  <div style={{ position: "absolute", ...(pos === "tl" ? { top: 262, left: 120 } : pos === "tr" ? { top: 262, right: 120 } : { bottom: 640, left: 120 }) }}>
    <Tab ch={ch} fs={38} rot={pos === "tr" ? 1.2 : -1.5}>{t}</Tab>
  </div>;

// Tag: small typed chip, names and dates only, under 30 characters.
export const Tag: React.FC<{ ch: Ch; t: string; pos?: "bl" | "tr" | "tl"; chip?: "ink" | "paper" }> = ({ ch, t, pos = "bl", chip = "ink" }) => {
  const th = theme(ch);
  return <div style={{ position: "absolute", ...(pos === "bl" ? { bottom: 640, left: 120 } : pos === "tr" ? { top: 262, right: 120 } : { top: 262, left: 120 }),
    fontFamily: typeFace(ch), fontSize: 38, letterSpacing: "0.03em", whiteSpace: "pre",
    color: chip === "ink" ? th.paper : th.ink, background: chip === "ink" ? "rgba(12,9,6,.82)" : th.paper, padding: "7px 16px 4px", borderRadius: 4 }}>{t}</div>;
};
