import React from "react";
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, spring,
  Easing, continueRender, delayRender, registerRoot, Composition,
} from "remotion";
import TL from "./timeline.json";

// History Outscaled Short, new rules (30 Nov 2026): frame-1 paper label + hand-drawn arrow + ring from 0.0 s, small captions from the first word,
// heavy 1-3 word labels about every 6-8 s, tiny typewriter date/name tags, no end card, no pop-up, ends 0.3 s after the last word.
// Overlay kit (HookArrow, Boil, DateTag) inlined from experiments/toolkit-tests/src/kit (29 Nov toolkit test).
const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const INK = "#15110C", BLUE = "#168AFF";
const ANTON = "Anton, Impact, sans-serif", TYPE = "'Special Elite', 'Courier New', monospace";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const hf = delayRender("fonts");
Promise.all([
  ["Anton", "Anton.woff2", "400"], ["Special Elite", "SpecialElite-Regular.ttf", "400"], ["Archivo", "Archivo-900.woff2", "900"],
].map(([n, file, w]) => new FontFace(n, `url(${staticFile(file)})`, { weight: w }).load().then((ff) => (document.fonts as any).add(ff)))).then(() => continueRender(hf));

const rnd = (seed: number) => { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
const raggedRect = (w: number, h: number, seed: number, amp = 2.5, step = 6, low = 0) => {
  const r = rnd(seed); const pts: string[] = []; const ph = r() * 6.28;
  const j = (i: number) => r() * amp + (low ? low * (0.5 + 0.5 * Math.sin(i * 0.05 + ph)) : 0);
  for (let x = 0; x <= w; x += step) pts.push(`${x.toFixed(1)}px ${j(x).toFixed(1)}px`);
  for (let y = 0; y <= h; y += step) pts.push(`${(w - j(y + 99)).toFixed(1)}px ${y.toFixed(1)}px`);
  for (let x = w; x >= 0; x -= step) pts.push(`${x.toFixed(1)}px ${(h - j(x + 333)).toFixed(1)}px`);
  for (let y = h; y >= 0; y -= step) pts.push(`${j(y + 777).toFixed(1)}px ${y.toFixed(1)}px`);
  return `polygon(${pts.join(",")})`;
};
let bn = 0;
const Boil: React.FC<{ children: React.ReactNode; strength?: number }> = ({ children, strength = 1.6 }) => {
  const fr = useCurrentFrame(); const id = React.useMemo(() => `boil${bn++}`, []);
  const seed = Math.floor(fr / 3) % 9;
  return <div style={{ position: "absolute", inset: 0 }}>
    <svg width="0" height="0" style={{ position: "absolute" }}><filter id={id} x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={seed} />
      <feDisplacementMap in="SourceGraphic" scale={strength * 2} xChannelSelector="R" yChannelSelector="G" />
    </filter></svg>
    <div style={{ position: "absolute", inset: 0, filter: `url(#${id})` }}>{children}</div>
  </div>;
};

type Shot = { a: number; b: number; kind: string; src: string; mv?: string };
type Wd = { w: string; s: number; e: number };
const tl = TL as any;
const words = tl.words as Wd[];
const END = tl.end as number;

const Still: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame();
  const t = interpolate(fr, [0, f(s.b - s.a)], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  // every still moves (critic rule 30 Nov: no static hold): push / pull / pan, about 9% over the shot
  const mv = s.mv || "push"; const z = 0.09;
  let scl = 1 + z * t, tx = 0, ty = 0;
  if (mv === "pull") scl = 1 + z * (1 - t);
  if (mv === "left" || mv === "right" || mv === "up" || mv === "down") { scl = 1.1; const d = (t - 0.5) * 0.07 * 1080;
    if (mv === "left") tx = -d; if (mv === "right") tx = d; if (mv === "up") ty = -d; if (mv === "down") ty = d; }
  let rot = 0; if (mv === "spin") { scl = 1.32; rot = interpolate(t, [0, 1], [-14, 16]); }
  if (mv === "tilt") { scl = 1.32; rot = interpolate(t, [0, 1], [0, -22]); ty = interpolate(t, [0, 1], [-30, 70]); }
  const ox = (s as any).ox ?? 50, oy = (s as any).oy ?? 47;
  return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
    <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", objectFit: "cover", transformOrigin: `${ox}% ${oy}%`, transform: `translate(${tx}px, ${ty}px) scale(${scl}) rotate(${rot}deg)` }} />
  </AbsoluteFill>;
};
const Clip: React.FC<{ s: Shot }> = ({ s }) => <AbsoluteFill style={{ background: INK }}>
  <OffthreadVideo src={staticFile(s.src)} muted style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.05)" }} />
</AbsoluteFill>;

// film straight from a stream-copied source segment: band >= 60% of frame height (zoom on 4:3 film), blurred fill behind, slow drift
const Film: React.FC<{ s: any }> = ({ s }) => {
  const fr = useCurrentFrame(); const dur = f(s.b - s.a);
  const ar = s.ar ?? 0.75; const zm = Math.max(1.9, s.zoom ?? 1.9); const fw = 1080 * zm; const fh = fw * ar;
  const bh = Math.min(1920, fh); const drift = interpolate(fr, [0, dur], [0, s.drift ?? 0.04], clamp);
  const sc = 1 + drift; const cx = s.cx ?? 0.5; const cy = s.cy ?? 0.5;
  const left = Math.max(1080 - fw * sc, Math.min(0, 540 - cx * fw * sc)); const top = Math.max(bh - fh * sc, Math.min(0, bh / 2 - cy * fh * sc));
  const v = { src: staticFile(s.src), startFrom: Math.round((s.from ?? 0) * FPS), playbackRate: s.rate ?? 1, muted: true } as any;
  return <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
    <OffthreadVideo {...v} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(36px) brightness(0.5)", transform: "scale(1.2)" }} />
    <div style={{ position: "absolute", left: 0, top: (1920 - bh) / 2 - (bh < 1920 ? 60 : 0), width: 1080, height: bh, overflow: "hidden" }}>
      <OffthreadVideo {...v} style={{ position: "absolute", left, top, width: fw * sc, height: fh * sc, filter: `contrast(${s.contrast ?? 1.08}) brightness(${s.bright ?? 1})` }} />
    </div>
  </AbsoluteFill>;
};


// frame-1 split (4 Dec, Opening F): the real 1924 photo of the ship cut in two along the break line; the front piece floats up,
// the back piece drops away. s.cut = [topX%, bottomX%] of the break line in the ship image; s.phase "split" or "drift" (front piece only).
const Split: React.FC<{ s: any }> = ({ s }) => {
  const fr = useCurrentFrame(); const t = fr / FPS; const [a, b] = s.cut as number[];
  const jag: string[] = []; const r = rnd(7);
  for (let i = 0; i <= 14; i++) { const y = (i / 14) * 100; const x = a + (b - a) * (y / 100) + (r() - 0.5) * 2.2; jag.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`); }
  const front = `polygon(0% 0%, ${jag.join(", ")}, 0% 100%)`;
  const back = `polygon(${jag.join(", ")}, 100% 100%, 100% 0%)`;
  const W = s.w ?? 1080, H = W * (s.ar ?? 0.6156);
  const sp = s.phase === "drift" ? 1 : interpolate(t, [s.at ?? 0.5, (s.at ?? 0.5) + 0.35], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const go = s.phase === "drift" ? t + 3 : Math.max(0, t - (s.at ?? 0.5));
  const fx = 10 * sp + 15 * go, fy = -18 * sp - 70 * go, fr_ = -3 * sp - 1.6 * go;
  const bx = 18 * sp + 30 * go, by = 26 * sp + 95 * go * go, br = 4 * sp + 6 * go;
  const zoom = 1 + 0.03 * t;
  const piece = (clip: string, x: number, y: number, rot: number, op: number) => <div style={{ position: "absolute", left: (s.cx ?? 540) - W / 2, top: (s.cy ?? 900) - H / 2, width: W, height: H, transform: `translate(${x}px, ${y}px) rotate(${(s.tilt ?? -12) + rot}deg) scale(${zoom})`, opacity: op, filter: "drop-shadow(0 18px 18px rgba(0,0,0,.6))" }}>
    <div style={{ position: "absolute", inset: 0, clipPath: clip }}><Img src={staticFile(s.src)} style={{ width: "100%", height: "100%" }} /></div>
  </div>;
  return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
    <Img src={staticFile(s.bg)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.05 + 0.03 * t})` }} />
    {s.phase !== "drift" && piece(back, bx, by, br, interpolate(go, [0, 3.5], [1, 0.25], clamp))}
    {piece(front, fx, fy, fr_, 1)}
  </AbsoluteFill>;
};

// heavy label: 1-3 words, Anton with a dark stroke, lands with a short spring, top zone (y >= 300)
const Big: React.FC<{ t: string; dur: number }> = ({ t, dur }) => {
  const fr = useCurrentFrame();
  const sp = spring({ frame: fr, fps: FPS, config: { damping: 12, stiffness: 220 } });
  const out = interpolate(fr, [dur - 6, dur], [1, 0], clamp);
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: 320 }}>
    <div style={{ fontFamily: ANTON, textTransform: "uppercase", fontSize: 112, lineHeight: 0.95, textAlign: "center", maxWidth: 860, color: "#fff", opacity: Math.min(1, fr / 3) * out, transform: `scale(${interpolate(sp, [0, 1], [1.5, 1])}) rotate(-2deg)`, WebkitTextStroke: "6px #15110C", paintOrder: "stroke fill", textShadow: "0 6px 0 rgba(0,0,0,.6)", background: "rgba(8,6,4,.6)", padding: "10px 26px 14px", borderRadius: 12 }}>{t}</div>
  </AbsoluteFill>;
};

// paper label + hand-drawn arrow + ring on the odd thing (toolkit technique 7). Visible on its first frame (no fade in).
type Hook = { a: number; b: number; label: string; lx: number; ly: number; arrow: string; ring: number[]; fs?: number; seed?: number; ringFrom?: number; fadeOut?: boolean };
const HookArrow: React.FC<{ h: Hook }> = ({ h }) => {
  const fr = useCurrentFrame(); const dur = f(h.b - h.a); const fs = h.fs ?? 88; const seed = h.seed ?? 5;
  const out = h.fadeOut === false ? 1 : interpolate(fr, [dur - 8, dur], [1, 0], clamp);
  const r0 = h.ringFrom ?? 3;
  const ringK = interpolate(fr, [r0, r0 + 14], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const lines = h.label.split("\n"); const w = Math.max(...lines.map((l) => l.length)) * fs * 0.5 + 90; const ht = lines.length * fs * 1.04 + 50;
  const clip = raggedRect(w, ht, seed, 5, 6, 6);
  const [cx, cy, rx, ry] = h.ring;
  const ring = `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${rx * 2} ${-4} a ${rx} ${ry * 1.02} 0 1 0 ${-rx * 2.08} ${6}`;
  return <AbsoluteFill style={{ opacity: out }}>
    <Boil strength={1.3}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={h.arrow} stroke="rgba(0,0,0,.55)" strokeWidth={17} />
          <path d={h.arrow} stroke="#fbf7ee" strokeWidth={9} />
          {rx > 0 && <path d={ring} pathLength={1} strokeDasharray={`${ringK} 1`} stroke="rgba(0,0,0,.5)" strokeWidth={15} />}
          {rx > 0 && <path d={ring} pathLength={1} strokeDasharray={`${ringK} 1`} stroke={BLUE} strokeWidth={8} />}
        </g>
      </svg>
    </Boil>
    {h.label !== "" && <div style={{ position: "absolute", left: h.lx - w / 2, top: h.ly, width: w, height: ht, transform: `rotate(${(rnd(seed)() - 0.5) * 4}deg)`, filter: "drop-shadow(0 8px 10px rgba(0,0,0,.55))" }}>
      <div style={{ position: "absolute", inset: 0, clipPath: clip, backgroundImage: `url(${staticFile("tex/paper.jpg")})`, backgroundSize: "900px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 0 20px rgba(90,60,20,.3)" }}>
        {lines.map((l, i) => <div key={i} style={{ fontFamily: ANTON, fontSize: fs, lineHeight: 1.04, color: "#17120c", textTransform: "uppercase", letterSpacing: "0.01em" }}>{l}</div>)}
      </div>
    </div>}
  </AbsoluteFill>;
};

// tiny typewriter tag (dates, names, sources): first line in spaced capitals, then the second line; types on, holds, fades.
type Tag = { a: number; b: number; top: string; bottom: string; x?: number; y?: number; k?: number };
const TagC: React.FC<{ g: Tag }> = ({ g }) => {
  const fr = useCurrentFrame(); const dur = f(g.b - g.a); const a = Math.floor(fr * 1.4); const k = g.k ?? 1;
  const p = g.top.slice(0, a); const w = g.bottom.slice(0, Math.max(0, a - g.top.length - 2));
  const op = interpolate(fr, [0, 3, dur - 8, dur], [0, 1, 1, 0], clamp);
  const sh = "0 1px 1px rgba(0,0,0,.95), 0 0 8px rgba(0,0,0,.8)";
  return <div style={{ position: "absolute", left: g.x ?? 80, top: g.y ?? 1270, opacity: op, fontFamily: TYPE, color: "rgba(250,244,230,1)", textShadow: sh, background: "rgba(10,8,5,.86)", padding: "10px 16px 12px", borderRadius: 6 }}>
    <div style={{ fontSize: 28 * k, letterSpacing: "0.16em", textTransform: "uppercase" }}>{p}</div>
    <div style={{ width: Math.min(1, a / Math.max(1, g.top.length)) * 56, height: 3, background: BLUE, margin: "8px 0 7px", boxShadow: "0 1px 1px rgba(0,0,0,.6)" }} />
    <div style={{ fontSize: 40 * k }}>{w}</div>
  </div>;
};

// small captions: 1-3 words, Anton 56, white with a black outline; the spoken word is black on a solid yellow box (lessons 30 Nov: solid yellow, no thick outline) (readable on any background, critic rule 30 Nov), from the first word (0.1 s)
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const groups: Wd[][] = []; let cur: Wd[] = [];
  for (const w of words) { cur.push(w); if (cur.length >= 3 || /[.,!?…:]$/.test(w.w)) { groups.push(cur); cur = []; } }
  if (cur.length) groups.push(cur);
  const g = groups.find((gr, i) => t >= gr[0].s - 0.08 && t < Math.min(groups[i + 1]?.[0].s ?? 1e9, gr[gr.length - 1].e + 0.5));
  if (!g) return null;
  return <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 440 }}>
    <div style={{ fontFamily: ANTON, textTransform: "uppercase", fontSize: 56, textAlign: "center", maxWidth: 860, lineHeight: 1.15, background: "rgba(8,6,4,.62)", padding: "8px 14px", borderRadius: 14 }}>
      {g.map((w, i) => { const on = t >= w.s - 0.03 && t < w.e + 0.05; return <span key={i} style={{ display: "inline-block", color: on ? "#111" : "#fff", WebkitTextStroke: on ? undefined : "5px #000", paintOrder: "stroke fill", textShadow: on ? undefined : "0 3px 0 #000, 0 0 12px rgba(0,0,0,.9)", margin: "0 6px", padding: "0 12px", borderRadius: 8, background: on ? "#FFD21F" : "transparent", boxShadow: on ? "0 5px 0 rgba(0,0,0,.55)" : undefined }}>{w.w}</span>; })}
    </div>
  </AbsoluteFill>;
};

const Reel: React.FC = () => <AbsoluteFill style={{ background: INK }}>
  {(tl.shots as Shot[]).map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}>{s.kind === "clip" ? <Clip s={s} /> : s.kind === "film" ? <Film s={s} /> : s.kind === "split" ? <Split s={s} /> : <Still s={s} />}</Sequence>)}
  <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 60%, rgba(8,6,2,.30) 100%)" }} />
  {(tl.tags as Tag[]).map((g, i) => <Sequence key={`g${i}`} from={f(g.a)} durationInFrames={f(g.b) - f(g.a)}><TagC g={g} /></Sequence>)}
  {(tl.text as any[]).map((x, i) => <Sequence key={`t${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Big t={x.t} dur={f(x.b) - f(x.a)} /></Sequence>)}
  {(tl.hooks as Hook[]).map((h, i) => <Sequence key={`h${i}`} from={f(h.a)} durationInFrames={f(h.b) - f(h.a)}><HookArrow h={h} /></Sequence>)}
  <Captions />
  <Audio src={staticFile(tl.vo)} />
</AbsoluteFill>;

registerRoot(() => <>
  <Composition id="Short" component={Reel} durationInFrames={f(END)} fps={FPS} width={1080} height={1920} />
  <Composition id="First3" component={Reel} durationInFrames={90} fps={FPS} width={1080} height={1920} />
</>);
