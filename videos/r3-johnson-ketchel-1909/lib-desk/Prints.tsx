// PhotoArrive, EvidenceCard, Pair, RoundCard (SKILL.md sections 4, 7, 12, 15).
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { AccentMark } from "./Marks";
import { Ch, f, theme, typeFace } from "./theme";

// landing curve: 7 frames from 40 px low and blurred, steep ease-out, blur clears as it lands. hard = cut on (serious beats).
function arrive(fr: number, land: number, blur: number, hard?: boolean) {
  if (hard) return { dy: 0, b: 0, o: 1, s: 1 };
  const t = interpolate(fr, [0, land], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return { dy: (1 - t) * 40, b: (1 - t) * blur, o: Math.min(1, fr / 2 + 0.35), s: 1.03 - 0.03 * t };
}

// PhotoArrive: a print lands, then holds or makes ONE push to a named detail.
// frame "bleed": src is a 1350x2400 PIL-prepared image shown full frame. frame "print": paper border, 10 px radius, soft shadow, box = [cx, cy, w] in output px.
// push = [z0, z1, ox, oy, fromS]: scale z0 -> z1 around output point (ox, oy), starting fromS seconds into the shot, ending at dur.
export const PhotoArrive: React.FC<{ src: string; dur: number; frame?: "bleed" | "print"; box?: number[]; land?: number; blur?: number; rot?: number;
  push?: number[] | null; hard?: boolean; children?: React.ReactNode }> =
  ({ src, dur, frame = "bleed", box = [540, 860, 760], land = 7, blur = 24, rot = 0, push = null, hard, children }) => {
    const fr = useCurrentFrame();
    const a = arrive(fr, land, blur, hard);
    let z = 1, ox = 540, oy = 960;
    if (push) {
      const t = interpolate(fr, [f(push[4] ?? 0), f(dur)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
      z = push[0] + (push[1] - push[0]) * t; ox = push[2]; oy = push[3];
    }
    const inner = frame === "bleed"
      ? <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      : <div style={{ position: "absolute", left: box[0] - box[2] / 2, top: box[1], width: box[2], transform: `translate(0, -50%) rotate(${rot}deg)`,
          background: "#F3EEE2", padding: 16, borderRadius: 10, boxShadow: "0 18px 40px rgba(0,0,0,.55), 0 3px 6px rgba(0,0,0,.4)" }}>
          <Img src={staticFile(src)} style={{ width: "100%", display: "block", borderRadius: 3 }} />
        </div>;
    return <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transformOrigin: `${ox}px ${oy}px`, transform: `scale(${z})` }}>
        <AbsoluteFill style={{ transform: `translateY(${a.dy}px) scale(${a.s})`, filter: a.b > 0.2 ? `blur(${a.b}px)` : undefined, opacity: a.o }}>{inner}</AbsoluteFill>
        {children}
      </AbsoluteFill>
    </AbsoluteFill>;
  };

export type CardProps = { src: string; name: string; role: string; date?: string; cx: number; cy: number; w: number; rot?: number; at?: number };
// EvidenceCard: the print on the desk, name in typewriter caps beside it, role under the name in lower case, date set vertically up the print's edge.
// (cx, cy) = print centre, w = print width (the image keeps its own aspect: pass the PIL-cropped print). at = landing time in s within the parent.
export const EvidenceCard: React.FC<CardProps & { ch: Ch; imgH: number }> = ({ src, name, role, date, cx, cy, w, rot = 0, at = 0, ch, imgH }) => {
  const fr = useCurrentFrame() - f(at);
  if (fr < 0) return null;
  const a = arrive(fr, 7, 24);
  const th = theme(ch); const h = imgH + 32;
  return <AbsoluteFill style={{ transform: `translateY(${a.dy}px)`, opacity: a.o }}>
    <div style={{ position: "absolute", left: cx - w / 2 - 16, top: cy - h / 2, width: w + 32, transform: `rotate(${rot}deg) scale(${a.s})`, filter: a.b > 0.2 ? `blur(${a.b}px)` : undefined }}>
      <div style={{ background: "#F3EEE2", padding: 16, borderRadius: 10, boxShadow: "0 18px 40px rgba(0,0,0,.55), 0 3px 6px rgba(0,0,0,.4)", position: "relative" }}>
        <Img src={staticFile(src)} style={{ width: w, height: imgH, display: "block", borderRadius: 3, objectFit: "cover" }} />
        {date && <div style={{ position: "absolute", right: -2, bottom: 24, transformOrigin: "100% 100%", transform: "rotate(-90deg) translate(100%, 0)", fontFamily: typeFace(ch), fontSize: 26, color: th.ink, opacity: 0.85, whiteSpace: "nowrap" }}>{date}</div>}
      </div>
      <div style={{ marginTop: 18, textAlign: "center", fontFamily: typeFace(ch), color: th.paper, textShadow: "0 2px 4px rgba(0,0,0,.9)" }}>
        <div style={{ fontSize: 40, letterSpacing: "0.04em", textTransform: "uppercase", whiteSpace: "nowrap" }}>{name}</div>
        <div style={{ fontSize: 30, opacity: 0.9, whiteSpace: "nowrap" }}>{role}</div>
      </div>
    </div>
  </AbsoluteFill>;
};

// Pair: two EvidenceCards and one accent bracket with a typed note between them. The difference is shown by print size.
// bracket = [x, y0, y1] in output px; gapAt = when the bracket draws (s); gap = typed note (e.g. "30+ LB"), placed at (gx, gy).
export const Pair: React.FC<{ ch: Ch; a: CardProps & { imgH: number }; b: CardProps & { imgH: number }; gap?: string; bracket?: number[]; gapAt?: number; gx?: number; gy?: number }> =
  ({ ch, a, b, gap, bracket, gapAt = 1, gx, gy }) => <AbsoluteFill>
    <EvidenceCard ch={ch} {...a} />
    <EvidenceCard ch={ch} {...b} />
    {bracket && <Sequence from={f(gapAt)} layout="none"><AccentMark ch={ch} kind="bracket" pts={bracket} seed={4} /></Sequence>}
    {gap && <Sequence from={f(gapAt) + 6} layout="none">
      <div style={{ position: "absolute", left: gx ?? 540, top: gy ?? 900, transform: "translateX(-50%)", whiteSpace: "nowrap", textAlign: "center", fontFamily: typeFace(ch), fontSize: 40, color: "#fff",
        background: theme(ch).accent, padding: "6px 16px 3px", borderRadius: 4, boxShadow: "0 3px 8px rgba(0,0,0,.45)" }}>{gap}</div>
    </Sequence>}
  </AbsoluteFill>;

// RoundCard (SR signature). Full mode: the ringside card on the desk, one row per round. rows = total; entries = notes per round;
// ring = round number ringed at ringAt s; struck = [from, to] rounds that never happened, one accent strike at strikeAt s.
// (Tab mode is the Counter in Film.tsx.)
export const RoundCard: React.FC<{ ch: Ch; title: string; sub?: string; rows: number; entries: Record<number, string>; ring?: number; ringAt?: number;
  struck?: number[]; strikeAt?: number; y0?: number; rowH?: number }> =
  ({ ch, title, sub, rows, entries, ring, ringAt = 0.5, struck, strikeAt = 2, y0 = 300, rowH = 46 }) => {
    const fr = useCurrentFrame();
    const th = theme(ch);
    const a = arrive(fr, 7, 20);
    const x0 = 170, wd = 740, top = y0 + 150;
    const rowY = (n: number) => top + (n - 1) * rowH;
    return <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateY(${a.dy}px) rotate(-0.8deg)`, opacity: a.o, filter: a.b > 0.2 ? `blur(${a.b}px)` : undefined }}>
        <div style={{ position: "absolute", left: x0 - 40, top: y0 - 30, width: wd + 80, height: 150 + rows * rowH + 50, background: th.paper, borderRadius: 6,
          boxShadow: "0 22px 50px rgba(0,0,0,.6)", backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.2), rgba(0,0,0,.07))" }} />
        <div style={{ position: "absolute", left: x0, top: y0, width: wd, fontFamily: typeFace(ch), color: th.ink, textAlign: "center" }}>
          <div style={{ fontSize: 44, letterSpacing: "0.05em" }}>{title}</div>
          {sub && <div style={{ fontSize: 30, marginTop: 6, opacity: 0.85 }}>{sub}</div>}
        </div>
        <div style={{ position: "absolute", left: x0, top: top - 12, width: wd, borderTop: `3px solid ${th.ink}`, opacity: 0.7 }} />
        {Array.from({ length: rows }, (_, i) => i + 1).map((n) => <div key={n} style={{ position: "absolute", left: x0, top: rowY(n), width: wd, height: rowH,
          borderBottom: `1.5px solid rgba(21,17,12,.28)`, fontFamily: typeFace(ch), fontSize: 36, color: th.ink, display: "flex", alignItems: "center" }}>
          <span style={{ width: 150, paddingLeft: 10 }}>RD {String(n).padStart(2, " ")}</span><span>{entries[n] ?? ""}</span>
        </div>)}
      </AbsoluteFill>
      {ring && <Sequence from={f(ringAt)} layout="none"><AccentMark ch={ch} kind="ring" pts={[x0 + 200, rowY(ring) + rowH / 2, 210, 38]} seed={12} /></Sequence>}
      {struck && <Sequence from={f(strikeAt)} layout="none"><AccentMark ch={ch} kind="slash" pts={[x0 + 30, rowY(struck[0]) + 8, x0 + wd - 30, rowY(struck[1]) + rowH - 8]} seed={21} w={16} draw={6} /></Sequence>}
    </AbsoluteFill>;
  };
