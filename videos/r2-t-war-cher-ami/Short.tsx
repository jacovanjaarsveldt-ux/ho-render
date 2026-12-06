import React from "react";
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, spring,
  Easing, continueRender, delayRender, registerRoot, Composition,
} from "remotion";
import * as RR from "remotion";
import TL from "./timeline.json";
const H5: any = (RR as any).Html5Video ?? (RR as any).Video;  // Chrome-streamed video (range requests) for big Commons webm files

// 6 Dec 2026 HO batch-4 builder B: mv "doc" = two-stage push; shot.bars [{a,b,x,y,w,h}] = blue read-along bars drawn under typed lines, moving with the image; (1.0 -> z1 at t1 s -> z2 at end) toward o, for the document card.
// Tue 8 Dec 2026 HO builder copy (r2-t-common-tue8): stills + film (OffthreadVideo or Html5 for big webm), clean opening, capbreak.
// History Outscaled photo Short (4 Dec 2026 copy of the 30 Nov kit: stills only, PIL-prepped 1080x1920, mix.wav muxed by render.yml mode=final; First3 comp = first 3 s phone check).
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
  // moves (critic lessons 30 Nov / 4 Dec: never a static hold): push, pull, pan up/down/left/right, zoom (30% toward s.o)
  const mv = s.mv ?? "push"; const o = (s as any).o ?? "50% 47%";
  const tl0 = interpolate(fr, [0, f(s.b - s.a)], [0, 1], clamp);
  const kx: any = s; const scl = mv === "doc" ? interpolate(fr, [0, f(kx.t1), f(s.b - s.a)], [1.0, kx.z1, kx.z2], { ...clamp, easing: Easing.inOut(Easing.sin) }) : mv === "zoomf" ? 1.0 + 0.36 * Math.sqrt(tl0) : mv === "zoom" ? 1.0 + 0.30 * t : mv === "pull" ? 1.12 - 0.09 * t : mv === "push" ? 1.0 + 0.10 * t : 1.06 + 0.04 * t;
  const dx = mv === "left" ? 30 - 60 * t : mv === "right" ? -30 + 60 * t : 0;
  const dy = mv === "up" ? 40 - 80 * t : mv === "down" ? -40 + 80 * t : 0;
  if (mv === "panx") {  // wide image at full frame height; window slides from px0 to px1 (fractions of the overflow) over pd s, ease-out, then a slow push
    const x: any = s; const iw = 1920 * x.ar; const ov = iw - 1080;
    const k = interpolate(fr, [0, f(x.pd ?? (s.b - s.a))], [0, 1], { ...clamp, easing: x.pe === "linear" ? Easing.linear : x.pe === "lin" ? Easing.inOut(Easing.sin) : Easing.out(Easing.cubic) });
    const off = ov * (x.px0 + (x.px1 - x.px0) * k); const z = 1 + (x.pz ?? 0.06) * interpolate(fr, [0, f(s.b - s.a)], [0, 1], clamp);
    return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
      <Img src={staticFile(s.src)} style={{ position: "absolute", top: 0, left: 0, height: 1920, width: iw, transformOrigin: `${off + 540}px 50%`, transform: `translateX(${-off}px) scale(${z})` }} />
    </AbsoluteFill>;
  }
  const now = s.a + fr / FPS; const bars = ((s as any).bars ?? []) as any[];
  return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
    <div style={{ position: "absolute", inset: 0, transformOrigin: o, transform: `translate(${dx}px, ${dy}px) scale(${scl})` }}>
      <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      {bars.map((r, i) => { const k = interpolate(now, [r.a, r.a + 0.35], [0, 1], clamp); const op = interpolate(now, [r.a - 0.01, r.a, r.b, r.b + 0.25], [0, 1, 1, 0.35], clamp);
        return now < r.a ? null : <div key={i} style={{ position: "absolute", left: r.x, top: r.y, width: r.w * k, height: r.h ?? 12, background: BLUE, opacity: op, borderRadius: 3, boxShadow: "0 2px 4px rgba(0,0,0,.5)" }} />; })}
    </div>
  </AbsoluteFill>;
};
// film: src = URL or public path; from = seconds into the source; pos = objectPosition (9:16 crop window); zoom = base scale; push = extra scale over the shot;
// h5 = play through Chrome (range requests, for big webm) instead of OffthreadVideo (downloads the whole file)
const Clip: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame(); const x = s as any;
  const t = interpolate(fr, [0, f(s.b - s.a)], [0, 1], clamp);
  const sc = (x.zoom ?? 1) * (1 + (x.push ?? 0.06) * t);
  const src = s.src.startsWith("http") ? s.src : staticFile(s.src);
  const st: any = { width: "100%", height: "100%", objectFit: "cover", objectPosition: x.pos ?? "50% 50%", filter: x.filter ?? "contrast(1.08)", transformOrigin: x.o ?? "50% 50%", transform: `scale(${sc})` };
  return <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
    {x.h5 ? <H5 src={src} startFrom={f(x.from ?? 0)} playbackRate={x.rate ?? 1} muted style={st} /> : <OffthreadVideo src={src} startFrom={f(x.from ?? 0)} muted style={st} />}
  </AbsoluteFill>;
};

// heavy label: 1-3 words, Anton with a dark stroke, lands with a short spring, top zone (y >= 300)
const Big: React.FC<{ t: string; dur: number; now?: boolean; y?: number; fs?: number }> = ({ t, dur, now, y, fs }) => {
  const fr = useCurrentFrame();
  const sp = spring({ frame: fr, fps: FPS, config: { damping: 12, stiffness: 220 } });
  const out = interpolate(fr, [dur - 6, dur], [1, 0], clamp);
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: y ?? 320 }}>
    <div style={{ whiteSpace: "pre-line", fontFamily: ANTON, textTransform: "uppercase", fontSize: fs ?? 112, lineHeight: 0.95, textAlign: "center", maxWidth: 960, color: "#fff", opacity: (now ? 1 : Math.min(1, fr / 3)) * out, transform: `scale(${now ? 1 : interpolate(sp, [0, 1], [1.5, 1])}) rotate(-2deg)`, WebkitTextStroke: "7px #15110C", paintOrder: "stroke fill", textShadow: "0 7px 0 rgba(0,0,0,.6), 0 0 30px rgba(0,0,0,.5)" }}>{t}</div>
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
          {rx > 0 && ringK > 0.01 && <path d={ring} pathLength={1} strokeDasharray={`${ringK} 1`} stroke="rgba(0,0,0,.5)" strokeWidth={15} />}
          {rx > 0 && ringK > 0.01 && <path d={ring} pathLength={1} strokeDasharray={`${ringK} 1`} stroke={BLUE} strokeWidth={8} />}
        </g>
      </svg>
    </Boil>
    <div style={{ position: "absolute", left: h.lx - w / 2, top: h.ly, width: w, height: ht, transform: `rotate(${(rnd(seed)() - 0.5) * 4}deg)`, filter: "drop-shadow(0 8px 10px rgba(0,0,0,.55))" }}>
      <div style={{ position: "absolute", inset: 0, clipPath: clip, backgroundImage: `url(${staticFile("tex/paper.jpg")})`, backgroundSize: "900px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 0 20px rgba(90,60,20,.3)" }}>
        {lines.map((l, i) => <div key={i} style={{ fontFamily: ANTON, fontSize: fs, lineHeight: 1.04, color: "#17120c", textTransform: "uppercase", letterSpacing: "0.01em" }}>{l}</div>)}
      </div>
    </div>
  </AbsoluteFill>;
};

// tiny typewriter tag (dates, names, sources): first line in spaced capitals, then the second line; types on, holds, fades.
type Tag = { a: number; b: number; top: string; bottom: string; x?: number; y?: number; spd?: number; big?: number };
const TagC: React.FC<{ g: Tag }> = ({ g }) => {
  const fr = useCurrentFrame(); const dur = f(g.b - g.a); const a = Math.floor(fr * (g.spd ?? 2.6)); const z = g.big ?? 1.25;
  const p = g.top.slice(0, a); const w = g.bottom.slice(0, Math.max(0, a - (g.top === "" ? 0 : g.top.length + 2)));
  const op = interpolate(fr, [0, 3, dur - 8, dur], [0, 1, 1, 0], clamp);
  const sh = "0 1px 1px rgba(0,0,0,.95), 0 0 8px rgba(0,0,0,.8)";
  return <div style={{ position: "absolute", left: (g.x ?? 96) - 18, top: (g.y ?? 1290) - 12, padding: "12px 18px", borderRadius: 6, background: "rgba(12,9,5,.62)", opacity: op, fontFamily: TYPE, color: "rgba(246,239,222,.98)", textShadow: sh }}>
    {g.top !== "" && <div style={{ fontSize: 22 * z, letterSpacing: "0.2em", textTransform: "uppercase" }}>{p}</div>}
    {g.top !== "" && <div style={{ width: Math.min(1, a / Math.max(1, g.top.length)) * 46, height: 2, background: BLUE, margin: "8px 0 7px", boxShadow: "0 1px 1px rgba(0,0,0,.6)" }} />}
    <div style={{ fontSize: 30 * z }}>{w}</div>
  </div>;
};

// small captions: 1-3 words, Anton 56, spoken word in channel blue, from the first word (0.1 s)
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t < (tl.capFrom ?? 0)) return null; // clean opening (4 Dec): the headline card is the only text before captions start
  if ((tl.text as any[]).some((x) => t >= x.a && t < x.b)) return null;  // no caption under a big card (critic 4 Dec)
  const groups: Wd[][] = []; let cur: Wd[] = [];
  const brk = new Set<number>((tl.capbreak ?? []) as number[]); // critic: break captions at phrase edges
  words.forEach((w, i) => { if (brk.has(i) && cur.length) { groups.push(cur); cur = []; } cur.push(w); if (cur.length >= 3 || /[.,!?…:]$/.test(w.w)) { groups.push(cur); cur = []; } });
  if (cur.length) groups.push(cur);
  const g = groups.find((gr, i) => t >= gr[0].s - 0.08 && t < Math.min(groups[i + 1]?.[0].s ?? 1e9, gr[gr.length - 1].e + 0.5));
  if (!g) return null;
  const up = ((tl.capup ?? []) as any[]).some((c) => t >= c.a && t < c.b);
  return <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: up ? 1340 : 440 }}>
    <div style={{ fontFamily: ANTON, textTransform: "uppercase", fontSize: 66, textAlign: "center", maxWidth: 880, lineHeight: 1.1 }}>
      {g.map((w, i) => <span key={i} style={{ color: t >= w.s - 0.03 && t < w.e + 0.05 ? BLUE : "#fff", WebkitTextStroke: "6px #000", paintOrder: "stroke fill", textShadow: "0 4px 0 #000, 0 0 14px rgba(0,0,0,.9)", marginRight: 14 }}>{w.w}</span>)}
    </div>
  </AbsoluteFill>;
};

// payoff viewfinder (v2, critic r1): corner brackets + REC dot, so the viewer sees the frame as the cameraman's own view
const VF: React.FC = () => {
  const fr = useCurrentFrame(); const k = interpolate(fr, [0, 6], [1.06, 1], clamp); const blink = Math.floor(fr / 15) % 2 === 0;
  const L = 120, T = 10, m = 70, top = 170, bot = 1750;
  const c = (x: number, y: number, sx: number, sy: number) => `M ${x} ${y + sy * L} L ${x} ${y} L ${x + sx * L} ${y}`;
  const d = [c(m, top, 1, 1), c(1080 - m, top, -1, 1), c(m, bot, 1, -1), c(1080 - m, bot, -1, -1)].join(" ");
  return <AbsoluteFill style={{ transform: `scale(${k})`, opacity: Math.min(1, fr / 4) }}>
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <path d={d} fill="none" stroke="rgba(0,0,0,.5)" strokeWidth={T + 6} strokeLinecap="square" />
      <path d={d} fill="none" stroke="#fbf7ee" strokeWidth={T} strokeLinecap="square" />
      {blink && <circle cx={m + 46} cy={top + 300} r={16} fill="#e02a1b" stroke="#000" strokeWidth={3} />}
    </svg>
    <div style={{ position: "absolute", left: m + 76, top: top + 276, fontFamily: TYPE, fontSize: 40, color: "#fbf7ee", textShadow: "0 2px 3px #000, 0 0 10px rgba(0,0,0,.8)" }}>REC</div>
  </AbsoluteFill>;
};

const Reel: React.FC = () => <AbsoluteFill style={{ background: INK }}>
  {(tl.shots as Shot[]).map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}>{s.kind === "clip" ? <Clip s={s} /> : <Still s={s} />}</Sequence>)}
  <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 60%, rgba(8,6,2,.30) 100%)" }} />
  {(tl.tags as Tag[]).map((g, i) => <Sequence key={`g${i}`} from={f(g.a)} durationInFrames={f(g.b) - f(g.a)}><TagC g={g} /></Sequence>)}
  {(tl.text as any[]).map((x, i) => <Sequence key={`t${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Big t={x.t} dur={f(x.b) - f(x.a)} now={x.now} y={x.y} fs={x.fs} /></Sequence>)}
  {(tl.hooks as Hook[]).map((h, i) => <Sequence key={`h${i}`} from={f(h.a)} durationInFrames={f(h.b) - f(h.a)}><HookArrow h={h} /></Sequence>)}
  {((tl.vf ?? []) as any[]).map((v, i) => <Sequence key={`v${i}`} from={f(v.a)} durationInFrames={f(v.b) - f(v.a)}><VF /></Sequence>)}
  <Captions />
</AbsoluteFill>;

registerRoot(() => <>
  <Composition id="Short" component={Reel} durationInFrames={f(END)} fps={FPS} width={1080} height={1920} />
  <Composition id="First3" component={Reel} durationInFrames={90} fps={FPS} width={1080} height={1920} />
</>);
