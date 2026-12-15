import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, Easing, delayRender, continueRender } from "remotion";

// Newsletter call-to-action for r5 Shorts (15 Dec 2026): "The Morning Replay", free daily email.
// Two variants, switched in timeline.json by "cta": "popup" | "endcard" | "none" (default none) and "ch": "ho" | "sr".
//   NewsletterPopup  : the approved D1 card (Desktop/files/newsletter-overlay/C3-both-channels.jpg + ho/sr-overlay-v3.jpg) in the top zone
//                      (x 130-950, y 250-500) over the last ~2.7 s of the Short. Card springs in, logo settles, lines stagger, a cursor
//                      glides on a curve to "SIGN UP FREE ON OUR PAGE", clicks (press, ripple, accent pill sweep, card tap), leaves, card holds.
//   NewsletterEndCard: 2.0 s appended after the last frame: the frozen last frame blurred and darkened, the same card larger and centred.
// Cursor shape and click grammar: r2-l-war-nucleartests/SubscribeKit.tsx (Cursor, press-scale, ripple). Fonts come from the host (Short.tsx).
// Logo: public/cta/morning-replay-logo.jpg (cta.py copies it into the build). Planning (window, clashes, logging): r5-common/cta.py.

export const POP_FRAMES = 81;   // 2.7 s
export const END_FRAMES = 60;   // 2.0 s
export type Ch = "ho" | "sr";
export const ACCENT: Record<Ch, string> = { ho: "#168AFF", sr: "#E5322D" };
const FPS = 30;
const LOGO = "cta/morning-replay-logo.jpg";
const ANTON = "CtaAnton, Anton, Impact, sans-serif", ARCH = "CtaArchivo, Archivo, 'Arial Black', sans-serif";
// own font faces, loaded before any CTA frame is captured, so the shrink-to-fit and the pill width are measured with the real fonts
let FONTS_OK = false;
const FONTS = typeof document === "undefined" ? Promise.resolve() : Promise.all([
  ["CtaAnton", "Anton.woff2", "400"], ["CtaArchivo", "Archivo-900.woff2", "900"],
].map(([n, file, w]) => new FontFace(n, `url(${staticFile(file)})`, { weight: w }).load().then((ff) => (document.fonts as any).add(ff)))).then(() => { FONTS_OK = true; });
const useCtaFonts = () => {
  const [ok, setOk] = useState(FONTS_OK);
  const [h] = useState(() => (FONTS_OK ? null : delayRender("cta fonts")));
  useEffect(() => { if (!ok) FONTS.then(() => setOk(true)); }, [ok]);
  useEffect(() => { if (ok && h !== null) continueRender(h); }, [ok, h]);
  return ok;
};
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const outCubic = Easing.out(Easing.cubic);
const outQuad = Easing.out(Easing.quad);
const ioQuad = Easing.inOut(Easing.quad);
const glide = Easing.bezier(0.32, 0, 0.12, 1);  // quick start, long soft landing (a hand slowing onto a target)
const TEXT = ["Liked this story?", "Get one every morning in our", "FREE DAILY 5-MIN NEWSLETTER", "SIGN UP FREE ON OUR PAGE"];

const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
const sp = (fr: number, damping: number, stiffness: number, mass = 1) =>
  spring({ frame: fr, fps: FPS, config: { damping, stiffness, mass, overshootClamping: true } });

// shrink-to-fit on one line (never wraps): measured with the loaded fonts
let CV: HTMLCanvasElement | null = null;
const measure = (txt: string, font: string) => {
  if (typeof document === "undefined") return 0;
  CV = CV ?? document.createElement("canvas");
  const c = CV.getContext("2d"); if (!c) return 0;
  c.font = font; return c.measureText(txt).width;
};
const fit = (txt: string, fam: string, wt: number, max: number, avail: number) => {
  const w = measure(txt, `${wt} ${max}px ${fam}`);
  return w > avail ? (max * avail) / w : max;
};

// SubscribeKit cursor (same arrow, same outline), drawn with its tip at (0, 0)
const Arrow: React.FC<{ h: number }> = ({ h }) => (
  <svg width={h * 0.72} height={h} viewBox="0 0 20 28" style={{ display: "block", overflow: "visible", filter: "drop-shadow(0 3px 5px rgba(0,0,0,.45))" }}>
    <path d="M2 1.5 L2 21.5 L7 17 L10.4 25.5 L14 24 L10.6 15.8 L17.5 15.6 Z" fill="#fff" stroke="#0E0C0A" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

type Pt = [number, number];
const bez = (u: number, a: Pt, c: Pt, b: Pt): Pt => [
  (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0],
  (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1],
];
// cursor position at a (fractional) frame: curved eased glide in, rest, click, then a short eased drift off the text
type CurT = { in0: number; in1: number; C: number; off0: number; off1: number; from: Pt; ctrl: Pt; to: Pt; away: Pt };
const curPos = (q: number, T: CurT): Pt => {
  const u = glide(Math.min(1, Math.max(0, (q - T.in0) / (T.in1 - T.in0))));
  const p = bez(u, T.from, T.ctrl, T.to);
  const v = ioQuad(Math.min(1, Math.max(0, (q - T.off0) / (T.off1 - T.off0))));
  return [p[0] + (T.away[0] - T.to[0]) * v, p[1] + (T.away[1] - T.to[1]) * v];
};
const Cursor: React.FC<{ fr: number; T: CurT; h: number }> = ({ fr, T, h }) => {
  const op = interpolate(fr, [T.in0, T.in0 + 5, T.off0 + 2, T.off1], [0, 1, 1, 0], { ...clamp, easing: ioQuad });
  if (op <= 0.001) return null;
  const press = interpolate(fr, [T.C - 2, T.C, T.C + 1, T.C + 7], [1, 0.84, 0.84, 1], { ...clamp, easing: ioQuad });
  const [x, y] = curPos(fr, T);
  // motion-blur feel: a short trail of sub-frame samples, only while the cursor is moving fast
  const [px, py] = curPos(fr - 1, T); const speed = Math.hypot(x - px, y - py);
  const trail = Math.min(1, Math.max(0, (speed - 5) / 25));
  const smp = trail > 0 ? [0.75, 0.5, 0.25].map((d, i) => ({ p: curPos(fr - d, T), a: trail * [0.12, 0.2, 0.3][i] })) : [];
  const at = (p: Pt, a: number, k: string) => (
    <div key={k} style={{ position: "absolute", left: 0, top: 0, opacity: a * op, transform: `translate(${p[0] - h * 0.072}px, ${p[1] - h * 0.054}px) scale(${press})`, transformOrigin: `${h * 0.072}px ${h * 0.054}px` }}>
      <Arrow h={h} />
    </div>
  );
  return <>{smp.map((s, i) => at(s.p, s.a, `t${i}`))}{at([x, y], 1, "c")}</>;
};

const Ripple: React.FC<{ fr: number; C: number; x: number; y: number; r: number }> = ({ fr, C, x, y, r }) => {
  if (fr < C) return null;
  const k = interpolate(fr, [C, C + 16], [0, 1], { ...clamp, easing: outCubic });
  const k2 = interpolate(fr, [C + 1, C + 20], [0, 1], { ...clamp, easing: outCubic });
  return <>
    <div style={{ position: "absolute", left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: 999, background: "#fff", opacity: 0.3 * (1 - k), transform: `scale(${0.15 + 0.85 * k})` }} />
    <div style={{ position: "absolute", left: x - r * 1.5, top: y - r * 1.5, width: 3 * r, height: 3 * r, borderRadius: 999, border: "2px solid rgba(255,255,255,.75)", boxSizing: "border-box", opacity: 0.55 * (1 - k2), transform: `scale(${0.2 + 0.8 * k2})` }} />
  </>;
};

// one card, two layouts. Geometry in 1080x1920 px.
type Geo = {
  x: number; y: number; w: number; h: number; r: number;
  logo: { x: number; y: number; s: number };
  lines: { cx?: number; x?: number; cy: number; fam: string; wt: number; max: number; color: "w" | "g" | "acc" }[];
  avail: number; stack: boolean; pillPad: [number, number]; cursorH: number; rip: number;
};
type Tm = { card: number; logo: number; line0: number; step: number; cur: Omit<CurT, "from" | "ctrl" | "to" | "away">; from: Pt; ctrlK: Pt; awayD: Pt };

const POP_GEO: Geo = {
  x: 130, y: 250, w: 820, h: 250, r: 22,
  logo: { x: 20, y: 25, s: 200 },
  lines: [
    { x: 242, cy: 40, fam: ARCH, wt: 900, max: 40, color: "w" },
    { x: 242, cy: 88, fam: ARCH, wt: 900, max: 28, color: "g" },
    { x: 242, cy: 146, fam: ANTON, wt: 400, max: 52, color: "acc" },
    { x: 242, cy: 198, fam: ANTON, wt: 400, max: 36, color: "w" },
  ],
  avail: 528, stack: false, pillPad: [5, 12], cursorH: 54, rip: 44,
};
const END_GEO: Geo = {
  x: 140, y: 560, w: 800, h: 790, r: 34,
  logo: { x: 250, y: 46, s: 300 },
  lines: [
    { cx: 400, cy: 410, fam: ARCH, wt: 900, max: 66, color: "w" },
    { cx: 400, cy: 478, fam: ARCH, wt: 900, max: 44, color: "g" },
    { cx: 400, cy: 568, fam: ANTON, wt: 400, max: 88, color: "acc" },
    { cx: 400, cy: 688, fam: ANTON, wt: 400, max: 62, color: "w" },
  ],
  avail: 704, stack: true, pillPad: [10, 28], cursorH: 66, rip: 60,
};
const POP_TM: Tm = { card: 0, logo: 4, line0: 7, step: 3, cur: { in0: 24, in1: 47, C: 52, off0: 64, off1: 76 }, from: [1130, 800], ctrlK: [0.42, 0.78], awayD: [46, 40] };
const END_TM: Tm = { card: 3, logo: 7, line0: 10, step: 3, cur: { in0: 18, in1: 34, C: 38, off0: 48, off1: 58 }, from: [1130, 1560], ctrlK: [0.42, 0.78], awayD: [46, 40] };

const Card: React.FC<{ ch: Ch; fr: number; g: Geo; tm: Tm }> = ({ ch, fr, g, tm }) => {
  useCtaFonts();
  const acc = ACCENT[ch];
  const C = tm.cur.C;
  // entrance: near-critically damped spring, no cartoon overshoot
  const e = sp(fr - tm.card, 26, 170);
  const op = interpolate(fr - tm.card, [0, 8], [0, 1], { ...clamp, easing: outQuad });
  const tap = interpolate(fr, [C - 1, C + 2, C + 12], [0, 1, 0], { ...clamp, easing: ioQuad });
  const scale = (0.92 + 0.08 * e) * (1 - 0.016 * tap);
  const ty = 26 * (1 - e);
  const lg = sp(fr - tm.logo, 24, 190);
  const lop = interpolate(fr - tm.logo, [0, 6], [0, 1], { ...clamp, easing: outQuad });
  // line sizes (shrink to fit, one line)
  const fs = g.lines.map((l, i) => fit(TEXT[i], l.fam, l.wt, l.max, g.avail - (i === 3 ? 2 * g.pillPad[1] : 0)));
  const l4w = measure(TEXT[3], `400 ${fs[3]}px ${ANTON}`) || 360;
  const L4 = g.lines[3];
  const pillW = l4w + 2 * g.pillPad[1], pillH = fs[3] * 1.18 + 2 * g.pillPad[0];
  const pillX = g.stack ? (L4.cx as number) - pillW / 2 : (L4.x as number) - g.pillPad[1];
  const pillY = L4.cy - pillH / 2;
  // cursor target: line 4 centre, in screen px
  const to: Pt = [g.x + pillX + pillW * 0.52, g.y + L4.cy + 4];
  const ctrl: Pt = [tm.from[0] + (to[0] - tm.from[0]) * tm.ctrlK[0], tm.from[1] + (to[1] - tm.from[1]) * tm.ctrlK[1] + 40];
  const T: CurT = { ...tm.cur, from: tm.from, ctrl, to, away: [to[0] + tm.awayD[0], to[1] + tm.awayD[1]] };
  const hover = interpolate(fr, [tm.cur.in1 - 3, tm.cur.in1 + 3], [0, 1], { ...clamp, easing: ioQuad });
  const sweep = interpolate(fr, [C, C + 10], [0, 1], { ...clamp, easing: outCubic });
  const glow = interpolate(fr, [C + 2, C + 8, C + 26], [0, 1, 0.35], { ...clamp, easing: ioQuad });
  const col = (c: "w" | "g" | "acc") => (c === "w" ? "#FFFFFF" : c === "g" ? "#C9CDD4" : acc);
  const line = (i: number) => {
    const l = g.lines[i];
    const s = sp(fr - (tm.line0 + i * tm.step), 28, 210);
    const o = interpolate(fr - (tm.line0 + i * tm.step), [0, 7], [0, 1], { ...clamp, easing: outQuad });
    const off = (g.stack ? 16 : 12) * (1 - s);
    const st: React.CSSProperties = {
      position: "absolute", top: l.cy - fs[i] * 0.6, height: fs[i] * 1.2, lineHeight: `${fs[i] * 1.2}px`, fontFamily: l.fam, fontWeight: l.wt,
      fontSize: fs[i], color: col(l.color), whiteSpace: "nowrap", opacity: o,
      transform: g.stack ? `translateY(${off}px)` : `translateX(${off}px)`,
      ...(g.stack ? { left: (l.cx as number) - 600, width: 1200, textAlign: "center" } : { left: l.x }),
    };
    if (i < 3) return <div key={i} style={st}>{TEXT[i]}</div>;
    // line 4 is the click target: hover tint, then an accent pill sweeps in under it on the click
    return <div key={i} style={{ position: "absolute", left: pillX, top: pillY, width: pillW, height: pillH, opacity: o, transform: st.transform }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: pillH * 0.26, background: rgba(acc, 0.2 * hover * (1 - sweep)) }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: pillH * 0.26, background: acc, clipPath: `inset(0 ${(100 * (1 - sweep)).toFixed(3)}% 0 0 round ${pillH * 0.26}px)`,
        boxShadow: `0 0 ${28 * glow}px ${rgba(acc, 0.55 * glow)}` }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: ANTON, fontSize: fs[3], color: "#fff", whiteSpace: "nowrap", lineHeight: 1 }}>{TEXT[3]}</div>
    </div>;
  };
  return <>
    <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, transform: `translateY(${ty}px) scale(${scale})`, transformOrigin: "50% 50%" }}>
      {/* shadow and glass are separate layers so the blur keeps working (no opacity on their parent) */}
      <div style={{ position: "absolute", inset: 0, borderRadius: g.r, opacity: op, boxShadow: "0 22px 60px rgba(0,0,0,.5), 0 4px 14px rgba(0,0,0,.35)" }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: g.r, opacity: op, backdropFilter: "blur(14px) saturate(1.1)", WebkitBackdropFilter: "blur(14px) saturate(1.1)",
        background: "linear-gradient(180deg, rgba(22,22,26,.84) 0%, rgba(10,10,12,.82) 100%)", boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.08), inset 0 1.5px 0 rgba(255,255,255,.07)" }} />
      <div style={{ position: "absolute", left: g.logo.x, top: g.logo.y, width: g.logo.s, height: g.logo.s, opacity: lop, transform: `scale(${0.86 + 0.14 * lg})`, transformOrigin: "50% 50%",
        borderRadius: g.stack ? 14 : 10, overflow: "hidden", boxShadow: "0 0 0 2.5px rgba(255,255,255,.92), 0 6px 18px rgba(0,0,0,.35)" }}>
        <Img src={staticFile(LOGO)} style={{ width: "100%", height: "100%", display: "block" }} />
      </div>
      {[0, 1, 2, 3].map(line)}
    </div>
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <Ripple fr={fr} C={C} x={to[0]} y={to[1]} r={g.rip} />
      <Cursor fr={fr} T={T} h={g.cursorH} />
    </AbsoluteFill>
  </>;
};

// pop-up: lives only in the Short's tail (its own Sequence), so a looped Short starts clean
export const NewsletterPopup: React.FC<{ ch: Ch }> = ({ ch }) => {
  const fr = useCurrentFrame();
  return <AbsoluteFill style={{ pointerEvents: "none" }}><Card ch={ch} fr={fr} g={POP_GEO} tm={POP_TM} /></AbsoluteFill>;
};

// end card: bg = the Short's last frame, frozen (Short.tsx passes <Freeze>); blurred, darkened, a slow push; no voice; hard cut at the end
export const NewsletterEndCard: React.FC<{ ch: Ch; bg: React.ReactNode }> = ({ ch, bg }) => {
  const fr = useCurrentFrame();
  const k = interpolate(fr, [0, 14], [0, 1], { ...clamp, easing: outCubic });
  const push = interpolate(fr, [0, END_FRAMES], [1, 1.05], { ...clamp, easing: Easing.out(Easing.sin) });
  return <AbsoluteFill style={{ background: "#08080a", overflow: "hidden" }}>
    <AbsoluteFill style={{ filter: `blur(${(22 * k).toFixed(3)}px)`, transform: `scale(${push})` }}>{bg}</AbsoluteFill>
    <AbsoluteFill style={{ background: `rgba(6,6,8,${(0.6 * k).toFixed(4)})` }} />
    <AbsoluteFill style={{ opacity: k, background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 40%, rgba(0,0,0,.45) 100%)" }} />
    <Card ch={ch} fr={fr} g={END_GEO} tm={END_TM} />
  </AbsoluteFill>;
};
