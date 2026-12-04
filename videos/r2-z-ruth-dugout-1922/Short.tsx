import React from "react";
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, spring,
  Easing, continueRender, delayRender, registerRoot, Composition,
} from "remotion";
import TL from "./timeline.json";


// Sports history Short. One timeline.json per Short (build.py). 4 Dec 2026: no local ffmpeg; voice wav + numpy mix; First3 comp.
// Rules baked in: first cut by 2.5 s, top text only 2-3 moments at y >= 300, word-synced Anton captions in the safe zone,
// no whooshes on cuts (a few real sound effects only), no music unless the timeline has it, ends on the bridge line (loop), hook label from frame 1.
const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const C = { gold: "#DD1118" /* SportsRoom profile red, was #FFC83D yellow (Jaco 25 Nov) */, ink: "#15110C" };
const h = delayRender("font");
Promise.all([new FontFace("Anton", `url(${staticFile("Anton.woff2")}) format("woff2")`), new FontFace("Archivo", `url(${staticFile("Archivo-900.woff2")}) format("woff2")`, { weight: "900" })].map((ff) => ff.load().then((x) => (document.fonts as any).add(x)))).then(() => continueRender(h));
const DISPLAY: React.CSSProperties = { fontFamily: "Anton, Impact, sans-serif", textTransform: "uppercase", letterSpacing: "0.01em" };

type Shot = { a: number; b: number; kind: string; src: string; z?: number[]; o?: string; rate?: number };
type Wd = { w: string; s: number; e: number };
const words = (TL as any).words as Wd[];
const END = (TL as any).end as number; // the video ends 0.2 s after the bridge line so it loops; no end card

// Marks (30 Nov new rules): a hand-drawn red arrow or circle on the odd thing, drawn on over 0.45 s, moving with the picture.
type Mark = { type: "arrow" | "circle"; x: number; y: number; w?: number; h?: number; ang?: number; len?: number; at?: number };
const Marks: React.FC<{ ms: Mark[]; shotA: number }> = ({ ms, shotA }) => {
  const fr = useCurrentFrame();
  return <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
    {ms.map((k, i) => {
      const st = f((k.at ?? shotA) - shotA);
      const p = (k.at ?? shotA) <= 0.001 ? 1 : interpolate(fr, [st, st + 13], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });  // frame-1 marks fully drawn at 0.0 s (30 Nov lesson)
      if (k.type === "circle") {
        const rx = (k.w ?? 200) / 2, ry = (k.h ?? 140) / 2, L = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) * 1.12;
        const d = `M ${k.x + rx} ${k.y} A ${rx} ${ry} 0 1 1 ${k.x + rx * 0.98} ${k.y - ry * 0.22} L ${k.x + rx * 0.9} ${k.y - ry * 0.45}`;
        return <g key={i} transform={`rotate(-4 ${k.x} ${k.y})`}>
          <path d={d} fill="none" stroke="#000" strokeOpacity={0.45} strokeWidth={17} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - p)} />
          <path d={d} fill="none" stroke="#DD1118" strokeWidth={11} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - p)} />
        </g>;
      }
      const len = k.len ?? 230, a = ((k.ang ?? 120) * Math.PI) / 180;
      const x0 = k.x - Math.cos(a) * len, y0 = k.y - Math.sin(a) * len;  // arrow points AT (x, y)
      const mx = (x0 + k.x) / 2 + Math.sin(a) * 26, my = (y0 + k.y) / 2 - Math.cos(a) * 26;
      const shaft = `M ${x0} ${y0} Q ${mx} ${my} ${k.x} ${k.y}`;
      const h1 = a + Math.PI - 0.5, h2 = a + Math.PI + 0.5;
      const head = `M ${k.x + Math.cos(h1) * 60} ${k.y + Math.sin(h1) * 60} L ${k.x} ${k.y} L ${k.x + Math.cos(h2) * 60} ${k.y + Math.sin(h2) * 60}`;
      const hp = interpolate(p, [0.75, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      return <g key={i}>
        {[["#000", 17, 0.45], ["#DD1118", 11, 1]].map(([c, wdt, o], j) => <g key={j}>
          <path d={shaft} fill="none" stroke={c as string} strokeOpacity={o as number} strokeWidth={wdt as number} strokeLinecap="round" strokeDasharray={len * 1.1} strokeDashoffset={len * 1.1 * (1 - p)} />
          <path d={head} fill="none" stroke={c as string} strokeOpacity={(o as number) * hp} strokeWidth={wdt as number} strokeLinecap="round" strokeLinejoin="round" />
        </g>)}
      </g>;
    })}
  </svg>;
};
const Still: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame();
  const t = interpolate(fr, [0, f(s.b - s.a)], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const mv = (s as any).mv ?? "static";
  const m = (s as any).m as number[] | undefined; // [z0,z1,x0,x1,y0,y1,w,h]: scale and pan in px over the shot
  let scl = mv === "push" ? 1 + 0.04 * t : mv === "pan" ? 1.06 : 1;
  let tx = mv === "pan" ? ((s as any).dir ?? 1) * (t - 0.5) * 44 : 0;
  let ty = 0;
  if (m) { scl = m[0] + (m[1] - m[0]) * t; tx = m[2] + (m[3] - m[2]) * t; ty = m[4] + (m[5] - m[4]) * t; }
  const marks = ((s as any).marks ?? []) as Mark[];
  return <AbsoluteFill style={{ overflow: "hidden", background: C.ink }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transformOrigin: "540px 960px", transform: `translate(${tx}px, ${ty}px) scale(${scl})` }}>
      <Img src={staticFile(s.src)} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920 }} />
      {marks.length > 0 && <Marks ms={marks} shotA={s.a} />}
    </div>
  </AbsoluteFill>;
};
// Small date or place tag (typewriter style), top left inside the safe zone.
const Tag: React.FC<{ t: string }> = ({ t }) => {
  const fr = useCurrentFrame();
  return <AbsoluteFill><div style={{ position: "absolute", left: 120, top: 1090, fontFamily: "'Courier New', Courier, monospace", fontWeight: 700, fontSize: 38, letterSpacing: "0.08em", color: "#F4EFE4", background: "rgba(10,8,5,.62)", padding: "6px 16px", borderRadius: 6, opacity: Math.min(1, fr / 4) }}>{t}</div></AbsoluteFill>;
};
// Score ticker (progress device): small typewriter box, top right inside the safe zone; pops when the score changes.
const Ticker: React.FC = () => {
  const fr = useCurrentFrame(); const t = fr / FPS;
  const tk = ((TL as any).ticker ?? []) as { a: number; t: string }[];
  let cur = -1; tk.forEach((x, i) => { if (t >= x.a) cur = i; });
  if (cur < 0) return null;
  const since = fr - f(tk[cur].a);
  const pop = cur === 0 ? 1 : interpolate(since, [0, 4, 10], [1.35, 1.35, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const flash = cur > 0 && since < 18; const ex = tk[cur].t.startsWith("EX");
  return <AbsoluteFill><div style={{ position: "absolute", right: 110, top: 230, transformOrigin: "100% 0%", transform: `scale(${pop * (ex ? 1.7 : 1)})`, fontFamily: "'Courier New', Courier, monospace", fontWeight: 700, fontSize: 40, letterSpacing: "0.06em", whiteSpace: "pre", color: flash ? "#FFFFFF" : "#F4EFE4", background: flash || ex ? "rgba(221,17,24,.95)" : "rgba(10,8,5,.70)", textDecoration: ex ? "line-through" : "none", textDecorationThickness: 5, padding: "8px 18px", borderRadius: 6, opacity: cur === 0 ? Math.min(1, since / 6) : 1 }}>{tk[cur].t}</div></AbsoluteFill>;
};
const Clip: React.FC<{ s: Shot }> = ({ s }) => <AbsoluteFill style={{ background: C.ink }}>
  <OffthreadVideo src={staticFile(s.src)} muted playbackRate={s.rate ?? 1} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.05) saturate(1.06)" }} />
</AbsoluteFill>;
const Big: React.FC<{ t: string; c: string; dur: number; instant?: boolean; y?: number }> = ({ t, c, dur, instant, y }) => {
  const fr = useCurrentFrame() + (instant ? 30 : 0);
  const sp = spring({ frame: fr, fps: FPS, config: { damping: 11, stiffness: 240 } });
  const out = interpolate(fr - (instant ? 30 : 0), [dur - 6, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: y ?? 330 }}>
    <div style={{ ...DISPLAY, fontSize: 118, lineHeight: 0.95, textAlign: "center", maxWidth: 900, color: c === "gold" ? C.gold : "#fff", opacity: Math.min(1, fr / 3) * out, transform: `scale(${interpolate(sp, [0, 1], [1.8, 1])}) rotate(${interpolate(sp, [0, 1], [-6, -2])}deg)`, WebkitTextStroke: "7px #15110C", paintOrder: "stroke fill", textShadow: "0 7px 0 rgba(0,0,0,.6), 0 0 30px rgba(0,0,0,.5)" }}>{t}</div>
  </AbsoluteFill>;
};
const Label: React.FC<{ t: string; dx: number; dy: number; fs?: number }> = ({ t, dx, dy, fs = 70 }) => {
  // Hook pass: white rounded label from frame 1 (no fade-in), top y = 330, full until 2.5 s, gone by 3.0 s. dx/dy are the measured optical-centre corrections (scripts/check-label-centre.py).
  // fs = font size (reduced when the text is long, so the box stays inside the safe zone x 110-970); a "\n" in t makes two lines.
  const fr = useCurrentFrame();
  const op = interpolate(fr, [75, 90], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lines = t.split("\n");
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: 330, opacity: op }}>
    <div style={{ minHeight: 112, padding: lines.length > 1 ? "22px 46px" : "0 46px", borderRadius: 20, background: "#FBF9F3", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 18px rgba(0,0,0,.35)" }}>
      <span style={{ fontFamily: "Archivo, Arial Black, sans-serif", fontWeight: 900, fontSize: fs, lineHeight: lines.length > 1 ? 1.14 : 1, color: "#15110C", whiteSpace: "pre", textAlign: "center", transform: `translate(${dx}px, ${dy}px)` }}>{t}</span>
    </div>
  </AbsoluteFill>;
};
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= END) return null;
  const groups: Wd[][] = [];
  let cur: Wd[] = [];
  for (const w of words) { cur.push(w); if (cur.length >= 3 || /[.,!?…:]$/.test(w.w)) { groups.push(cur); cur = []; } }
  if (cur.length) groups.push(cur);
  const g = groups.find((gr, i) => t >= gr[0].s - 0.05 && t < Math.min(groups[i + 1]?.[0].s ?? 1e9, gr[gr.length - 1].e + 0.6));
  if (!g) return null;
  return <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 600 }}>
    <div style={{ ...DISPLAY, fontSize: 58, textAlign: "center", maxWidth: 780, lineHeight: 1.1 }}>
      {g.map((w, i) => <span key={i} style={{ color: t >= w.s - 0.03 && t < w.e + 0.05 ? C.gold : "#fff", WebkitTextStroke: "8px #000", paintOrder: "stroke fill", textShadow: "0 4px 0 #000, 0 0 16px rgba(0,0,0,.85)", marginRight: 16 }}>{w.w}</span>)}
    </div>
  </AbsoluteFill>;
};

const Reel: React.FC = () => {
  const D = f(END);
  const tl = TL as any;
  return <AbsoluteFill style={{ background: C.ink }}>
    <Sequence from={0} durationInFrames={D}>
      {(tl.shots as Shot[]).map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}>{s.kind === "clip" ? <Clip s={s} /> : <Still s={s} />}</Sequence>)}
      <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 60%, rgba(8,6,2,.30) 100%)" }} />
      {(tl.text as any[]).map((x, i) => <Sequence key={`t${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Big t={x.t} c={x.c} dur={f(x.b) - f(x.a)} instant={x.a === 0} y={x.y} /></Sequence>)}
      {((tl.tags ?? []) as any[]).map((x, i) => <Sequence key={`g${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Tag t={x.t} /></Sequence>)}
      <Ticker />
      <Captions />
      {tl.label && <Sequence from={0} durationInFrames={tl.label.until ? f(tl.label.until) : 90}><Label t={tl.label.t} dx={tl.label.dx} dy={tl.label.dy} fs={tl.label.fs} /></Sequence>}
    </Sequence>
  </AbsoluteFill>;
};

// 4 Dec 2026: "First3" = the first 3 s of the same Short, rendered in the cloud for Jaco's phone check (mode=final muxes mix.wav, -shortest cuts it to 3 s).
registerRoot(() => <>
  <Composition id="Short" component={Reel} durationInFrames={f((TL as any).end)} fps={FPS} width={1080} height={1920} />
  <Composition id="First3" component={Reel} durationInFrames={90} fps={FPS} width={1080} height={1920} />
</>);
