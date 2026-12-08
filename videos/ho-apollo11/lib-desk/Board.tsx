// Board (SKILL.md 7): relationships and routes. Real cuttings and prints pinned to the desk in date order, joined by ONE accent
// string drawn on as the narrator names each link; the camera travels the string. At most 5 items. Optional period map print under
// the pins. Everything in BOARD px (default 3200 x 1800); the camera keys say what part of the board fills the frame.
// ChannelTag: the chosen channel labels (designer 7 Dec): torn cloth tape for place/year/name tags, rubber stamp only for hedges.
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Cam, land, PageMarks, PaperMark } from "./Paper";
import { Ch, clamp01, FPS, keyed, theme, useBox } from "./theme";

export type BoardItem = { src: string; w: number; h: number; x: number; y: number; rot?: number; at?: number; kind?: "cutting" | "print"; pin?: number[] }; // x, y = centre
export type BoardLink = { a: number; b: number; at: number; draw?: number };

// a push pin: brass-and-red head with a highlight and a cast shadow (drawn, no icon)
const Pin: React.FC<{ x: number; y: number; ch: Ch }> = ({ x, y, ch }) => <>
  <div style={{ position: "absolute", left: x - 6, top: y + 6, width: 26, height: 12, borderRadius: "50%", background: "rgba(0,0,0,.45)", filter: "blur(4px)" }} />
  <div style={{ position: "absolute", left: x - 13, top: y - 13, width: 26, height: 26, borderRadius: "50%",
    background: ch === "sr" ? "radial-gradient(circle at 35% 30%, #f2d6a0 0 12%, #b08a46 30%, #6b4f22 75%)" : "radial-gradient(circle at 35% 30%, #e8e8e8 0 12%, #9aa0a6 35%, #4a5056 80%)",
    boxShadow: "0 2px 3px rgba(0,0,0,.6)" }} />
</>;

function pinOf(it: BoardItem): number[] { return it.pin ?? [it.x, it.y - it.h / 2 + 34]; }

// the string: a slightly sagging line between two pins, drawn on from a to b, twisted fibre look (two strokes, one dashed)
const StringLine: React.FC<{ p: number[]; q: number[]; prog: number; col: string; seed: number }> = ({ p, q, prog, col, seed }) => {
  if (prog <= 0) return null;
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const sag = Math.min(60, L * 0.06) * (0.8 + 0.4 * ((seed * 0.37) % 1));
  const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2 + sag;
  const d = `M ${p[0]} ${p[1]} Q ${mx} ${my} ${q[0]} ${q[1]}`;
  return <g>
    <path d={d} fill="none" stroke="rgba(0,0,0,.45)" strokeWidth={6} transform="translate(4 8)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - prog} style={{ filter: "blur(3px)" }} />
    <path d={d} fill="none" stroke={col} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - prog} />
    <path d={d} fill="none" stroke="rgba(0,0,0,.28)" strokeWidth={5} strokeDasharray="3 7" style={{ opacity: prog >= 1 ? 1 : 0 }} />
  </g>;
};

export const Board: React.FC<{ ch: Ch; items: BoardItem[]; links?: BoardLink[]; cam: Cam[]; surface?: string; bw?: number; bh?: number;
  map?: { src: string; w: number; h: number; x: number; y: number; rot?: number }; marks?: PaperMark[] }> =
  ({ ch, items, links = [], cam, surface = "wood", bw = 3200, bh = 1800, map, marks = [] }) => {
    const fr = useCurrentFrame(); const t = fr / FPS; const { W, H, long } = useBox();
    const c = keyed(cam, t, ["cx", "cy", "z"]) as { cx: number; cy: number; z: number };
    const col = theme(ch).accent;
    return <AbsoluteFill style={{ overflow: "hidden", background: "#120e0a" }}>
      <div style={{ position: "absolute", left: W / 2 - c.cx * c.z, top: H / 2 - c.cy * c.z, width: bw, height: bh, transform: `scale(${c.z})`, transformOrigin: "0 0" }}>
        <Img src={staticFile(`desk/${surface}-0${long ? "-l" : ""}.jpg`)} style={{ position: "absolute", left: 0, top: 0, width: bw, height: bh, objectFit: "cover" }} />
        {map && <Img src={staticFile(map.src)} style={{ position: "absolute", left: map.x - map.w / 2, top: map.y - map.h / 2, width: map.w, height: map.h,
          transform: `rotate(${map.rot ?? -1.5}deg)`, boxShadow: "0 14px 30px rgba(0,0,0,.5)", opacity: 0.92 }} />}
        {items.map((it, i) => {
          const a = land(Math.max(0, fr - Math.round((it.at ?? 0) * FPS)), true);
          if (t < (it.at ?? 0)) return null;
          return <div key={i} style={{ position: "absolute", left: it.x - it.w / 2, top: it.y - it.h / 2 + a.dy, width: it.w, height: it.h, opacity: a.o,
            transform: `rotate(${it.rot ?? 0}deg) scale(${a.s})`, filter: `${a.b > 0.2 ? `blur(${a.b}px) ` : ""}drop-shadow(0 10px 12px rgba(0,0,0,.5))` }}>
            <Img src={staticFile(it.src)} style={{ width: it.w, height: it.h, display: "block", ...(it.kind === "print" ? { border: "16px solid #EFE9DC", boxSizing: "border-box" } : {}) }} />
          </div>;
        })}
        <svg width={bw} height={bh} viewBox={`0 0 ${bw} ${bh}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {links.map((l, i) => <StringLine key={i} p={pinOf(items[l.a])} q={pinOf(items[l.b])} seed={i + 1} col={col}
            prog={interpolate(t, [l.at, l.at + (l.draw ?? 18) / FPS], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) })} />)}
        </svg>
        {items.map((it, i) => t >= (it.at ?? 0) + 0.15 ? <Pin key={`p${i}`} x={pinOf(it)[0]} y={pinOf(it)[1]} ch={ch} /> : null)}
        <PageMarks ch={ch} marks={marks} w={bw} h={bh} t={t} z={c.z} />
      </div>
    </AbsoluteFill>;
  };

// ChannelTag: a PNG made by paper.py (tape or stamp, in the channel colour with the SR/HO mark). pos: tl, tr, bl, hook (top centre) or [x, y].
// Tape is pressed on (3 frames, settles from 1.05); a stamp hits (2 frames, a little ink bloom). scale: 0.8 on longs by default.
export const ChannelTag: React.FC<{ src: string; w: number; h: number; pos?: "tl" | "tr" | "bl" | "hook" | number[]; kind?: "tape" | "stamp"; scale?: number }> =
  ({ src, w, h, pos = "tl", kind = "tape", scale }) => {
    const fr = useCurrentFrame(); const bx = useBox();
    const k = scale ?? (bx.long ? 0.8 : 1);
    const s = kind === "stamp" ? interpolate(fr, [0, 2], [1.1, 1], { extrapolateRight: "clamp" }) : interpolate(fr, [0, 3], [1.05, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.quad) });
    const o = kind === "stamp" ? clamp01(fr / 2) : clamp01(fr / 1.5 + 0.3);
    const place: React.CSSProperties = Array.isArray(pos) ? { left: pos[0], top: pos[1] }
      : pos === "hook" ? { left: (bx.W - w * k) / 2, top: bx.long ? 110 : 324 }
      : pos === "tl" ? { left: (bx.tl as any).left - 14, top: (bx.tl as any).top - 10 }
      : pos === "tr" ? { right: (bx.tr as any).right - 14, top: (bx.tr as any).top - 10 }
      : { left: (bx.bl as any).left - 14, bottom: (bx.bl as any).bottom };
    return <div style={{ position: "absolute", ...place, width: w * k, height: h * k, transform: `scale(${s})`, opacity: o, transformOrigin: "30% 50%",
      filter: kind === "tape" ? "drop-shadow(0 5px 6px rgba(0,0,0,.5))" : undefined }}>
      <Img src={staticFile(src)} style={{ width: w * k, height: h * k, display: "block" }} />
    </div>;
  };
