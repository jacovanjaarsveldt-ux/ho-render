// GradeLayer, Grain, Desk: the look under and over everything (SKILL.md section 2).
import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { Ch, theme, useBox } from "./theme";

// One grade over all archive (film and prints), never over marks or type. mode "mono" (default) or "faded" (HO slides, sat up to 0.3).
export const GradeLayer: React.FC<{ ch: Ch; mode?: "mono" | "faded"; sat?: number; contrast?: number; warmth?: number; children: React.ReactNode }> =
  ({ ch, mode = "mono", sat = 0.25, contrast, warmth, children }) => {
    const t = theme(ch);
    const c = contrast ?? t.contrast, wm = warmth ?? t.warmth;
    const filter = mode === "faded"
      ? `saturate(${sat}) contrast(${c})`
      : `grayscale(1) ${wm > 0 ? `sepia(${wm})` : ""} contrast(${c}) ${wm < 0 ? `hue-rotate(0deg) brightness(1.0)` : ""}`;
    return <AbsoluteFill style={{ filter }}>
      {children}
      {wm < 0 && <AbsoluteFill style={{ background: "rgba(40,70,110,1)", mixBlendMode: "color", opacity: -wm }} />}
    </AbsoluteFill>;
  };

// Grain and dust over everything. Loops 8 PIL-made tiles in public/grain/g0..g7.png (prep.py), each held fpsHold frames. Soft vignette.
export const Grain: React.FC<{ opacity?: number; fpsHold?: number; vignette?: number }> = ({ opacity = 0.1, fpsHold = 2, vignette = 0.3 }) => {
  const fr = useCurrentFrame(); const { long } = useBox();
  const i = Math.floor(fr / fpsHold) % 8;
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    <Img src={staticFile(`grain/${long ? "l" : "g"}${i}.png`)} style={{ width: "100%", height: "100%", opacity, mixBlendMode: "overlay" }} />
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 55%, rgba(6,4,2,${vignette}) 100%)` }} />
  </AbsoluteFill>;
};

// The desk surface under prints, cards and boards. public/desk/<surface>-<seed>.jpg made by prep.py (canvas, baize, wood, leader, steel, blotter, manila, slate).
// Long (16:9) reads desk/<surface>-<seed>-l.jpg (1920x1080, prep.py --long).
export const Desk: React.FC<{ surface: string; seed?: number; vignette?: number; children?: React.ReactNode }> = ({ surface, seed = 0, vignette = 0.35, children }) => {
  const { long } = useBox();
  return <AbsoluteFill style={{ background: "#111" }}>
    <Img src={staticFile(`desk/${surface}-${seed}${long ? "-l" : ""}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 40%, rgba(0,0,0,${vignette}) 100%)` }} />
    {children}
  </AbsoluteFill>;
};
