// Captions v2 (SKILL.md section 6): Anton caps, white, 3 px black stroke, one size (66), one position (low band; "up" logs one use of the upper band).
// Groups are hand-set in build.py (word.br = starts a new group), at most 3 words (4 if short). At most ONE word per group in the accent, only
// where build.py sets word.key. No word-by-word colour chase, no bounce, no pops. hideDuring = [[a, b], ...] s (TypeCards, the no-caption punchline).
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ANTON, Ch, FPS, theme, useBox } from "./theme";

export type Wd = { w: string; s: number; e: number; br?: boolean; key?: boolean; up?: boolean };
// Long (16:9): one size 62 px, bottom of the group at y 960 (inside SAFE_LONG), upper band at y 110, max width 1400.
export const Captions: React.FC<{ ch: Ch; words: Wd[]; end: number; hideDuring?: number[][]; fs?: number }> = ({ ch, words, end, hideDuring = [], fs }) => {
  const t = useCurrentFrame() / FPS; const bx = useBox();
  fs = fs ?? (bx.long ? 62 : 66);
  if (t >= end) return null;
  if (hideDuring.some(([a, b]) => t >= a && t < b)) return null;
  const groups: Wd[][] = []; let cur: Wd[] = [];
  for (const w of words) { if (w.br && cur.length) { groups.push(cur); cur = []; } cur.push(w); }
  if (cur.length) groups.push(cur);
  const live = groups.filter((g) => !hideDuring.some(([a, b]) => g[0].s >= a - 0.01 && g[0].s < b));
  const g = live.find((gr, i) => t >= gr[0].s - 0.05 && t < Math.min(live[i + 1] ? live[i + 1][0].s - 0.05 : 1e9, gr[gr.length - 1].e + 0.5));
  if (!g) return null;
  const up = g.some((w) => w.up);
  return <AbsoluteFill style={{ justifyContent: up ? "flex-start" : "flex-end", alignItems: "center", paddingBottom: up ? 0 : (bx.long ? 120 : 430), paddingTop: up ? (bx.long ? 110 : 300) : 0, pointerEvents: "none" }}>
    <div style={{ fontFamily: ANTON, textTransform: "uppercase", letterSpacing: "0.01em", fontSize: fs, textAlign: "center", maxWidth: bx.long ? 1400 : 840, WebkitTextStroke: "3px #000",
      paintOrder: "stroke fill", lineHeight: 1.1 }}>
      {g.map((w, i) => <span key={i} style={{ color: w.key ? theme(ch).accent : "#fff", textShadow: "0 4px 0 #000, 0 0 14px rgba(0,0,0,.8)", marginRight: 16, whiteSpace: "nowrap",
        display: "inline-block" }}>{w.w.replace(/[.,]$/, "")}</span>)}
    </div>
  </AbsoluteFill>;
};
