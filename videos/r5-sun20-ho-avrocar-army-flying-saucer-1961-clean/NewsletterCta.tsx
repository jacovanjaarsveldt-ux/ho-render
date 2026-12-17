import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, delayRender, continueRender } from "remotion";

// Newsletter call-to-action for r5 Shorts (15 Dec 2026, owner cut 15 Dec 03:00): "The Morning Replay", free daily email.
// Switch in timeline.json: "cta": "popup" | "endcard" | "none" (default none), "ch": "ho" | "sr". Planning (window, clashes, log): cta.py.
// Two text elements only: "Liked this story?" and the button "SIGN UP FOR OUR FREE / 5-MIN DAILY NEWSLETTER" (white on the channel accent).
//   NewsletterPopup  : compact card in the top zone (y 250-525), 5.5 s, in the slot cta.py picked (ctaSlot mid | late | end). Mid and late fade out
//                      over the last 9 frames of their window and the Short carries on; end holds to the last frame.
//   NewsletterEndCard: 5.0 s appended after the last frame: frozen last frame (picture only) blurred and darkened, the card larger and centred.
// ctaFx (timeline): "envelope" (default, owner 15 Dec) | "cursor" (the earlier click version, kept as a fallback).
// Envelope: the button starts dark with an accent outline; an envelope glides along it, the accent fill wipes in behind it under the white text
// (text readable throughout), the flap snaps shut, a small bounce, it whooshes off up-right with a short trail. "Link in profile" comes in with the button.
// Cursor motion: card springs in (no overshoot), logo animates (sun rises behind the horizon bar, rays pop out one by one, rewind arrows nudge
// left; settled in about 0.8 s), headline and button stagger in, a cursor glides on a curved eased path to the button, hovers (button lifts),
// clicks (cursor press, button press, light sweep, ripple, card tap), drifts off; the card holds to the end.
// Cursor shape and click grammar: r2-l-war-nucleartests/SubscribeKit.tsx. Logo: public/cta/morning-replay-base.jpg (the real logo with the
// sun area cleared: frame and lettering stay the original) + the sun, rays, arrows and bar redrawn as SVG from measured geometry.

export const POP_FRAMES = 165;   // 5.5 s (17 Dec 2026; was 81)
export const END_FRAMES = 150;   // 5.0 s (17 Dec 2026; was 60)
const EXIT_FRAMES = 9;           // mid / late pop-up: fade out, fully gone on the window's last frame
// the planned slot is read from the build's own timeline, so a build with an older Short.tsx also gets the exit (no timeline: no exit)
declare const require: any;
const TLCTX = require.context(".", false, /^\.\/timeline\.json$/);
const TLJ: any = TLCTX.keys().length ? TLCTX(TLCTX.keys()[0]) : {};
const EXITS = (TLJ.ctaSlot === "mid" || TLJ.ctaSlot === "late") && !!TLJ.ctaWin && TLJ.ctaWin[1] < TLJ.end - 0.02;
export type Ch = "ho" | "sr";
export const ACCENT: Record<Ch, string> = { ho: "#168AFF", sr: "#E5322D" };
const FPS = 30;
const LOGO_BASE = "cta/morning-replay-base.jpg";
const ANTON = "CtaAnton, Anton, Impact, sans-serif", ARCH = "CtaArchivo, Archivo, 'Arial Black', sans-serif";
const HEAD = "Liked this story?";
const BTN = ["SIGN UP FOR OUR FREE", "5-MIN DAILY NEWSLETTER"];
const LINK = "Link in profile";   // small grey line under the button, comes in with the button (owner, 15 Dec evening)
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const outCubic = Easing.out(Easing.cubic);
const outQuad = Easing.out(Easing.quad);
const ioQuad = Easing.inOut(Easing.quad);
const glide = Easing.bezier(0.42, 0, 0.14, 1);   // eased start, long soft landing
const rise = Easing.bezier(0.33, 0, 0.18, 1);   // visible rise from behind the bar, soft landing

// own font faces, loaded before any CTA frame is captured, so shrink-to-fit and the button size are measured with the real fonts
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

const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (h: string, a: number) => `rgba(${hex(h).join(",")},${a})`;
const tint = (h: string, k: number) => `rgb(${hex(h).map((v) => Math.round(v + (255 - v) * k)).join(",")})`;
const sp = (fr: number, damping: number, stiffness: number, mass = 1, clampIt = true) =>
  spring({ frame: fr, fps: FPS, config: { damping, stiffness, mass, overshootClamping: clampIt } });

let CV: HTMLCanvasElement | null = null;
const measure = (txt: string, font: string) => {
  if (typeof document === "undefined") return 0;
  CV = CV ?? document.createElement("canvas");
  const c = CV.getContext("2d"); if (!c) return 0;
  c.font = font; return c.measureText(txt).width;
};
const fitSize = (lines: string[], fam: string, wt: number, max: number, avail: number) => {
  const w = Math.max(...lines.map((t) => measure(t, `${wt} ${max}px ${fam}`)));
  return w > avail ? (max * avail) / w : max;
};

// ---------- logo: the real logo (frame + lettering) with the sun, rays, arrows and horizon bar as animated SVG ----------
const INK = "#16171C", SUN = "#E8A33C";
const RAYS: [number, number, number, number][] = [   // inner (x, y) -> outer (x, y), logo px (1200), left to right
  [400, 440, 330, 440], [467, 327, 412, 272], [600, 267, 600, 191], [733, 327, 788, 272], [800, 440, 870, 440],
];
const Logo: React.FC<{ t: number; size: number; k?: number }> = ({ t: t0, size, k = 1 }) => {
  const t = t0 * k;   // k > 1 plays the same motion faster (end card)
  const up = interpolate(t, [1, 15], [0, 1], { ...clamp, easing: rise });
  const sunY = 232 * (1 - up);
  const nudge = interpolate(t, [17, 20, 26], [0, -26, 0], { ...clamp, easing: ioQuad });
  return <div style={{ position: "relative", width: size, height: size }}>
    <Img src={staticFile(LOGO_BASE)} style={{ position: "absolute", inset: 0, width: size, height: size, display: "block" }} />
    <svg viewBox="0 0 1200 1200" width={size} height={size} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <defs><clipPath id="ctaSunClip"><rect x="0" y="0" width="1200" height="600" /></clipPath></defs>
      {RAYS.map(([ix, iy, ox, oy], i) => {
        const s = sp(t - (6 + 2 * i), 11, 210, 0.7, false);   // slight overshoot, settles
        return <g key={i} transform={`translate(${ix} ${iy}) scale(${s.toFixed(4)}) translate(${-ix} ${-iy})`} opacity={Math.min(1, s * 3)}>
          <line x1={ix} y1={iy} x2={ox} y2={oy} stroke={INK} strokeWidth={42} strokeLinecap="round" />
        </g>;
      })}
      <g clipPath="url(#ctaSunClip)">
        <g transform={`translate(0 ${sunY.toFixed(3)})`}>
          <path d="M 384.5 592 L 384.5 579 A 215.5 215.5 0 0 1 815.5 579 L 815.5 592 Z" fill={SUN} />
          <g transform={`translate(${nudge.toFixed(3)} 0)`} fill={INK}>
            <polygon points="500,505 589,447 589,563" /><polygon points="613,505 702,447 702,563" />
          </g>
        </g>
      </g>
      <rect x="309" y="581" width="582" height="48" rx="24" fill={INK} />
    </svg>
  </div>;
};

// ---------- envelope (flat, cream with the logo's ink outline); flap: 0 = open (tip up), 1 = shut ----------
const Envelope: React.FC<{ w: number; flap: number }> = ({ w, flap }) => {
  const tip = -14 + 44 * flap;
  return <svg width={w} height={w * 62 / 68} viewBox="-2 -16 68 62" style={{ display: "block", overflow: "visible", filter: "drop-shadow(0 4px 7px rgba(0,0,0,.4))" }}>
    <rect x="2" y="8" width="60" height="36" rx="4" fill="#FAF6ED" stroke={INK} strokeWidth="3.2" />
    <path d="M3.5 42.5 L26 25 M60.5 42.5 L38 25" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" opacity={0.55} />
    <polygon points={`3,9 32,${tip.toFixed(2)} 61,9`} fill={tip < 9 ? "#ECE3CF" : "#FAF6ED"} stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
  </svg>;
};

// ---------- cursor (SubscribeKit arrow), tip at (0, 0) ----------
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
type CurT = { in0: number; in1: number; C: number; off0: number; off1: number; from: Pt; ctrl: Pt; to: Pt; away: Pt };
const curPos = (q: number, T: CurT): Pt => {
  const u = glide(Math.min(1, Math.max(0, (q - T.in0) / (T.in1 - T.in0))));
  const p = bez(u, T.from, T.ctrl, T.to);
  const v = Easing.in(Easing.cubic)(Math.min(1, Math.max(0, (q - T.off0) / (T.off1 - T.off0))));
  return [p[0] + (T.away[0] - T.to[0]) * v, p[1] + (T.away[1] - T.to[1]) * v];
};
const Cursor: React.FC<{ fr: number; T: CurT; h: number }> = ({ fr, T, h }) => {
  const op = interpolate(fr, [T.in0, T.in0 + 4, T.off0 + 3, T.off1], [0, 1, 1, 0], { ...clamp, easing: ioQuad });
  if (op <= 0.001) return null;
  const press = interpolate(fr, [T.C - 2, T.C, T.C + 1, T.C + 7], [1, 0.84, 0.84, 1], { ...clamp, easing: ioQuad });
  const [x, y] = curPos(fr, T);
  const at = (p: Pt, a: number, k: string) => (
    <div key={k} style={{ position: "absolute", left: 0, top: 0, opacity: a * op, transform: `translate(${p[0] - h * 0.072}px, ${p[1] - h * 0.054}px) scale(${press})`, transformOrigin: `${h * 0.072}px ${h * 0.054}px` }}>
      <Arrow h={h} />
    </div>
  );
  return at([x, y], 1, "c");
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

// ---------- the card, two layouts (1080x1920 px) ----------
type Geo = {
  x: number; y: number; w: number; h: number; r: number; stack: boolean;
  logo: { x: number; y: number; s: number };
  head: { x: number; cy: number; max: number; avail: number };     // stack: x = centre
  btn: { x: number; top: number; max: number; avail: number; padX: number; padY: number; lh: number; r: number };
  link: { gap: number; k: number; padB: number };   // gap under the button, size = k x button text, card padding below it
  cursorH: number; rip: number;
};
type Env = { a: number; s1: number; f: number; b: number; o0: number; o1: number };   // enter, sweep end, flap shut, bounce, whoosh off
type Tm = { env: Env; card: number; logo: number; logoK: number; head: number; btn: number; cur: Omit<CurT, "from" | "ctrl" | "to" | "away">; from: Pt };

// pop-up: compact, centred; headline and button share the left edge of the text column
const POP_GEO: Geo = {
  x: 190, y: 250, w: 700, h: 240, r: 24, stack: false,
  logo: { x: 22, y: 22, s: 196 },
  head: { x: 236, cy: 50, max: 48, avail: 436 },
  btn: { x: 240, top: 94, max: 42, avail: 436, padX: 24, padY: 16, lh: 1.08, r: 16 },
  link: { gap: 10, k: 0.45, padB: 24 },
  cursorH: 54, rip: 46,
};
const END_GEO: Geo = {
  x: 170, y: 600, w: 740, h: 720, r: 34, stack: true,
  logo: { x: 220, y: 50, s: 300 },
  head: { x: 370, cy: 418, max: 70, avail: 640 },
  btn: { x: 370, top: 480, max: 62, avail: 600, padX: 40, padY: 28, lh: 1.08, r: 24 },
  link: { gap: 16, k: 0.45, padB: 58 },
  cursorH: 66, rip: 60,
};
const POP_TM: Tm = { env: { a: 28, s1: 47, f: 47, b: 50, o0: 55, o1: 64 }, card: 0, logo: 4, logoK: 1, head: 8, btn: 12, cur: { in0: 27, in1: 46, C: 50, off0: 58, off1: 68 }, from: [1150, 900] };
const END_TM: Tm = { env: { a: 15, s1: 29, f: 29, b: 32, o0: 36, o1: 44 }, card: 1, logo: 3, logoK: 1.3, head: 6, btn: 9, cur: { in0: 15, in1: 30, C: 33, off0: 40, off1: 49 }, from: [1150, 1640] };

export type Fx = "envelope" | "cursor";
const Card: React.FC<{ ch: Ch; fr: number; g: Geo; tm: Tm; fx: Fx; matte?: boolean; vis?: number }> = ({ ch, fr, g, tm, fx, matte, vis = 1 }) => {   // vis = exit fade, applied per layer (an opacity on the parent would break the glass blur)
  useCtaFonts();
  const acc = ACCENT[ch];
  const ENV = fx !== "cursor";
  const E_ = tm.env;
  const C = ENV ? E_.f : tm.cur.C;   // the 'action' frame: click (cursor) or flap shut (envelope)
  const e = sp(fr - tm.card, 26, 170);                       // near-critical: no cartoon overshoot
  const op = vis * interpolate(fr - tm.card, [0, g.stack ? 5 : 8], [0, 1], { ...clamp, easing: outQuad });
  const tap = interpolate(fr, [C - 1, C + 2, C + 12], [0, 1, 0], { ...clamp, easing: ioQuad });
  const scale = (0.92 + 0.08 * e) * (1 - 0.014 * tap);
  const ty = 26 * (1 - e);
  const lg = sp(fr - tm.logo, 24, 190);
  const lop = vis * interpolate(fr - tm.logo, [0, 6], [0, 1], { ...clamp, easing: outQuad });
  // sizes
  const hs = fitSize([HEAD], ARCH, 900, g.head.max, g.head.avail);
  const bs = fitSize(BTN, ANTON, 400, g.btn.max, g.btn.avail - 2 * g.btn.padX);
  const tw = Math.max(...BTN.map((t) => measure(t, `400 ${bs}px ${ANTON}`))) || 380;
  const bw = tw + 2 * g.btn.padX, bh = 2 * bs * g.btn.lh + 2 * g.btn.padY;
  const bx = g.stack ? g.btn.x - bw / 2 : g.btn.x, by = g.btn.top;
  const ls = bs * g.link.k, ly = by + bh + g.link.gap;           // "Link in profile" line
  const ch_ = ly + ls * 1.25 + g.link.padB;                       // card grows to fit
  const cy_ = g.stack ? g.y + (g.h - ch_) / 2 : g.y;              // end card stays centred; pop-up grows down from y 250
  const logoY = g.stack ? g.logo.y : (ch_ - g.logo.s) / 2;        // pop-up: logo square vertically centred
  // entrances
  const ent = (at: number) => {
    const s = sp(fr - at, 28, 210); const o = vis * interpolate(fr - at, [0, 7], [0, 1], { ...clamp, easing: outQuad });
    const off = (g.stack ? 16 : 12) * (1 - s);
    return { opacity: o, transform: g.stack ? `translateY(${off}px)` : `translateX(${off}px)` };
  };
  // cursor: lands on the button centre
  const to: Pt = [g.x + bx + bw - 14, cy_ + by + bh - 10];   // the button's lower right corner, off the words
  const ctrl: Pt = [tm.from[0] + (to[0] - tm.from[0]) * 0.42, tm.from[1] + (to[1] - tm.from[1]) * 0.78 + 40];
  const T: CurT = { ...tm.cur, from: tm.from, ctrl, to, away: [to[0] + 46, to[1] + 40] };
  // envelope: glides along the button (eased), the accent wipes in behind it under the text, flap snaps shut, small bounce, whooshes off up-right
  const eh = bh * 0.5, ew = eh * 68 / 62;
  const u = interpolate(fr, [E_.a, E_.s1], [0, 1], { ...clamp, easing: Easing.bezier(0.45, 0, 0.2, 1) });
  const ex0 = bx - ew * 0.25, ex1 = bx + bw - ew * 0.6;
  const ecx = ex0 + (ex1 - ex0) * u, ecy = by + bh / 2 - 8 * Math.sin(Math.PI * u);
  const wipe = Math.max(Math.min(1, Math.max(0, (ecx - bx) / bw)), interpolate(fr, [E_.s1, E_.f + 4], [Math.max(0, (ex1 - bx) / bw), 1], { ...clamp, easing: outCubic }) * (fr >= E_.s1 ? 1 : 0));
  const flapK = interpolate(fr, [E_.f, E_.f + 3], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const bounce = interpolate(fr, [E_.b, E_.b + 2, E_.b + 4, E_.b + 6], [1, 0.9, 1.05, 1], { ...clamp, easing: ioQuad });
  const wq = (q: number) => Easing.in(Easing.cubic)(Math.min(1, Math.max(0, (q - E_.o0) / (E_.o1 - E_.o0))));
  const whoosh = (q: number): Pt => { const w = wq(q); return [ecx + 420 * w, ecy - 300 * w - 50 * Math.sin(Math.PI * w)]; };
  const w = wq(fr), [wx, wy] = whoosh(fr), [px0, py0] = whoosh(fr - 2.5);
  const eOp = interpolate(fr, [E_.a, E_.a + 4], [0, 1], { ...clamp, easing: outQuad }) * (1 - interpolate(w, [0.55, 1], [0, 1], clamp));
  const eSc = interpolate(fr, [E_.a, E_.a + 5], [0.7, 1], { ...clamp, easing: outCubic }) * bounce * (1 - 0.45 * w);
  const trailL = Math.hypot(wx - px0, wy - py0), trailA = Math.atan2(wy - py0, wx - px0);
  const envelope = ENV && fr >= E_.a && eOp > 0.002 && <>
    {trailL > 4 && <div style={{ position: "absolute", left: wx - trailL, top: wy - eh * 0.22, width: trailL, height: eh * 0.44, borderRadius: 999, opacity: eOp * 0.8,
      transformOrigin: "100% 50%", transform: `rotate(${trailA}rad)`, background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.55) 100%)", filter: "blur(2px)" }} />}
    <div style={{ position: "absolute", left: wx - ew / 2, top: wy - eh / 2, width: ew, height: eh, opacity: eOp, transform: `rotate(${-16 * w}deg) scale(${eSc})`, transformOrigin: "50% 50%" }}>
      <Envelope w={ew} flap={flapK} />
    </div>
  </>;
  // button states: hover lift, press, light sweep, glow (cursor version)
  const hover = ENV ? 0 : interpolate(fr, [tm.cur.in1 - 4, tm.cur.in1 + 2], [0, 1], { ...clamp, easing: ioQuad }) * interpolate(fr, [tm.cur.off0, tm.cur.off0 + 6], [1, 0], { ...clamp, easing: ioQuad });
  const press = ENV ? 0 : interpolate(fr, [C - 1, C + 1, C + 9], [0, 1, 0], { ...clamp, easing: ioQuad });
  const sweep = interpolate(fr, [C + 1, C + 10], [-0.3, 1.3], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const rip = interpolate(fr, [C, C + 12], [0, 1], { ...clamp, easing: outCubic });
  const glow = interpolate(fr, [C + 1, C + 6, C + 16], [0, 1, 0], { ...clamp, easing: ioQuad });
  const lift = 3 * hover * (1 - press);
  const bScale = 1 + 0.012 * hover - 0.025 * press;
  const btn = <div key="btn" style={{ position: "absolute", left: bx, top: by, width: bw, height: bh, ...ent(tm.btn) }}>
    <div style={{ position: "absolute", inset: 0, transform: `translateY(${-lift}px) scale(${bScale})`, transformOrigin: "50% 50%" }}>
      {ENV && <div style={{ position: "absolute", inset: 0, borderRadius: g.btn.r, background: "rgba(30,30,35,.96)", boxShadow: `inset 0 0 0 2.5px ${acc}, 0 4px 12px rgba(0,0,0,.3)` }} />}
      <div style={{ position: "absolute", inset: 0, borderRadius: g.btn.r, overflow: "hidden",
        ...(ENV ? { clipPath: `inset(0 ${(100 * (1 - wipe)).toFixed(3)}% 0 0)` } : {}),
        background: `linear-gradient(180deg, ${tint(acc, 0.12)} 0%, ${acc} 55%, ${acc} 100%)`,
        boxShadow: `inset 0 1.5px 0 rgba(255,255,255,.28), 0 ${4 + 6 * hover}px ${12 + 10 * hover}px rgba(0,0,0,.35), 0 0 ${30 * glow}px ${rgba(acc, 0.6 * glow)}` }}>
        <div style={{ position: "absolute", inset: 0, background: `rgba(255,255,255,${(0.05 * hover).toFixed(4)})` }} />
        <div style={{ position: "absolute", inset: 0, background: `rgba(0,0,0,${(0.1 * press).toFixed(4)})` }} />
        {!ENV && fr >= C && <div style={{ position: "absolute", left: to[0] - g.x - bx - bw * 0.6, top: to[1] - cy_ - by - bw * 0.6, width: bw * 1.2, height: bw * 1.2, borderRadius: 9999,
          background: "rgba(255,255,255,.28)", opacity: 1 - rip, transform: `scale(${0.05 + 0.95 * rip})` }} />}
        <div style={{ position: "absolute", top: -20, bottom: -20, width: bw * 0.45, left: bw * sweep - bw * 0.225, transform: "skewX(-18deg)",
          background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.45) 50%, rgba(255,255,255,0) 100%)", opacity: !ENV && fr >= C + 1 && fr <= C + 11 ? 1 : 0 }} />
      </div>
      <div style={{ position: "absolute", left: g.btn.padX, right: g.btn.padX, top: g.btn.padY, fontFamily: ANTON, fontSize: bs, lineHeight: `${bs * g.btn.lh}px`,
        color: "#fff", whiteSpace: "nowrap", textAlign: g.stack ? "center" : "left", textShadow: "0 1px 0 rgba(0,0,0,.18)" }}>
        {BTN.map((t, i) => <div key={i}>{t}</div>)}
      </div>
    </div>
  </div>;
  const head = <div key="head" style={{ position: "absolute", top: g.head.cy - hs * 0.6, height: hs * 1.2, lineHeight: `${hs * 1.2}px`, fontFamily: ARCH, fontWeight: 900,
    fontSize: hs, color: "#fff", whiteSpace: "nowrap", ...(g.stack ? { left: g.head.x - 600, width: 1200, textAlign: "center" as const } : { left: g.head.x }), ...ent(tm.head) }}>{HEAD}</div>;
  // matte = only the card's glass shape in white (used once to composite the CTA onto finished MP4s: where to blur the picture behind the card)
  if (matte) return <div style={{ position: "absolute", left: g.x, top: cy_, width: g.w, height: ch_, transform: `translateY(${ty}px) scale(${scale})`, transformOrigin: "50% 50%", borderRadius: g.r, background: "#fff", opacity: op }} />;
  return <>
    <div style={{ position: "absolute", left: g.x, top: cy_, width: g.w, height: ch_, transform: `translateY(${ty}px) scale(${scale})`, transformOrigin: "50% 50%" }}>
      {/* shadow and glass are separate layers so the backdrop blur keeps working (no opacity on their parent) */}
      <div style={{ position: "absolute", inset: 0, borderRadius: g.r, opacity: op, boxShadow: "0 22px 60px rgba(0,0,0,.5), 0 4px 14px rgba(0,0,0,.35)" }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: g.r, opacity: op, backdropFilter: "blur(14px) saturate(1.1)", WebkitBackdropFilter: "blur(14px) saturate(1.1)",
        background: "linear-gradient(180deg, rgba(22,22,26,.84) 0%, rgba(10,10,12,.82) 100%)", boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.08), inset 0 1.5px 0 rgba(255,255,255,.07)" }} />
      <div style={{ position: "absolute", left: g.logo.x, top: logoY, width: g.logo.s, height: g.logo.s, opacity: lop, transform: `scale(${0.88 + 0.12 * lg})`, transformOrigin: "50% 50%",
        borderRadius: g.stack ? 14 : 10, overflow: "hidden", boxShadow: "0 0 0 2.5px rgba(255,255,255,.92), 0 6px 18px rgba(0,0,0,.35)" }}>
        <Logo t={fr - tm.logo} size={g.logo.s} k={tm.logoK} />
      </div>
      {head}
      {btn}
      {envelope}
      <div style={{ position: "absolute", top: ly, height: ls * 1.25, lineHeight: `${ls * 1.25}px`, fontFamily: ARCH, fontWeight: 900, fontSize: ls, color: "#C8C8C8", whiteSpace: "nowrap",
        ...(g.stack ? { left: g.btn.x - 600, width: 1200, textAlign: "center" as const } : { left: bx }),
        ...ent(tm.btn) }}>{LINK}</div>
    </div>
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {!ENV && <Cursor fr={fr} T={T} h={g.cursorH} />}
    </AbsoluteFill>
  </>;
};

// pop-up: lives only in its planned window (its own Sequence, never the first 8 s), so a looped Short starts clean
export const NewsletterPopup: React.FC<{ ch: Ch; fx?: Fx }> = ({ ch, fx = "envelope" }) => {
  const fr = useCurrentFrame(); const { durationInFrames: D } = useVideoConfig();   // inside its Sequence: the window's own length
  const vis = EXITS ? interpolate(fr, [D - 1 - EXIT_FRAMES, D - 1], [1, 0], { ...clamp, easing: ioQuad }) : 1;
  return <AbsoluteFill style={{ pointerEvents: "none" }}><Card ch={ch} fr={fr} g={POP_GEO} tm={POP_TM} fx={fx} vis={vis} /></AbsoluteFill>;
};

// end card: bg = the Short's last frame, frozen, picture only (Short.tsx passes <Freeze><Reel bare/></Freeze>); blurred, darkened, slow push
export const NewsletterEndCard: React.FC<{ ch: Ch; bg: React.ReactNode; fx?: Fx }> = ({ ch, bg, fx = "envelope" }) => {
  const fr = useCurrentFrame();
  const k = interpolate(fr, [0, 10], [0, 1], { ...clamp, easing: outCubic });
  const push = interpolate(fr, [0, END_FRAMES], [1, 1.05], { ...clamp, easing: Easing.out(Easing.sin) });
  return <AbsoluteFill style={{ background: "#08080a", overflow: "hidden" }}>
    <AbsoluteFill style={{ filter: `blur(${(24 * k).toFixed(3)}px) saturate(${(1 - 0.85 * k).toFixed(3)})`, transform: `scale(${push})` }}>{bg}</AbsoluteFill>
    <AbsoluteFill style={{ background: `rgba(6,6,8,${(0.62 * k).toFixed(4)})` }} />
    <AbsoluteFill style={{ opacity: k, background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 40%, rgba(0,0,0,.45) 100%)" }} />
    <Card ch={ch} fr={fr} g={END_GEO} tm={END_TM} fx={fx} />
  </AbsoluteFill>;
};

// transparent layers for compositing onto finished MP4s (no background): which = "popup" | "popupmatte" | "endcard"
export const CtaLayer: React.FC<{ ch: Ch; which: string }> = ({ ch, which }) => {
  const fr = useCurrentFrame(); const end = which === "endcard";
  return <AbsoluteFill><Card ch={ch} fr={fr} g={end ? END_GEO : POP_GEO} tm={end ? END_TM : POP_TM} fx="envelope" matte={which === "popupmatte"} /></AbsoluteFill>;
};
