import React from "react";
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, spring,
  Easing, continueRender, delayRender, registerRoot, Composition,
} from "remotion";
import * as RR from "remotion";
const H5: any = (RR as any).Html5Video ?? (RR as any).Video; // Paris 1924 film: Chrome range requests on the 3.1 GB mp4 (OffthreadVideo would download it whole)
import TL from "./timeline.json";


// Sports history Short (6 Dec builder copy: capFrom clean opening).
// Sports history Short. One timeline.json per Short (build.py). v3 (30 Nov): frame-1 arrow, tiny tags, label held to the first cut.
// Rules baked in: first cut by 2.5 s, top text only 2-3 moments at y >= 300, word-synced Anton captions in the safe zone,
// no whooshes on cuts (a few real sound effects only), no music unless the timeline has it, ends on the bridge line (loop), hook label from frame 1.
const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const C = { gold: "#DD1118" /* SportsRoom profile red, was #FFC83D yellow (Jaco 25 Nov) */, ink: "#15110C" };
const h = delayRender("font");
new FontFace("Anton", `url(${staticFile("Anton.woff2")}) format("woff2")`).load().then((ff) => { (document.fonts as any).add(ff); continueRender(h); });
const DISPLAY: React.CSSProperties = { fontFamily: "Anton, Impact, sans-serif", textTransform: "uppercase", letterSpacing: "0.01em" };

type Shot = { a: number; b: number; kind: string; src: string; z?: number[]; o?: string; rate?: number };
type Wd = { w: string; s: number; e: number };
const words = (TL as any).words as Wd[];
const END = (TL as any).end as number; // the video ends 0.2 s after the bridge line so it loops; no end card

const Still: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame();
  const t = interpolate(fr, [0, f(s.b - s.a)], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  // v2: no punch-in on cuts. "static", "push" (1.00 to 1.04 over the whole shot) or "pan" (fixed 1.06, slow horizontal drift).
  const mv = (s as any).mv ?? "static";
  const m = (s as any).m as number[] | undefined; // [z0,z1,x0,x1,y0,y1]: scale and pan in px over the shot
  let scl = mv === "push" ? 1 + 0.04 * t : mv === "pan" ? 1.06 : 1;
  let tx = mv === "pan" ? ((s as any).dir ?? 1) * (t - 0.5) * 44 : 0;
  let ty = 0;
  if (m) { scl = m[0] + (m[1] - m[0]) * t; tx = m[2] + (m[3] - m[2]) * t; ty = m[4] + (m[5] - m[4]) * t; }
  return <AbsoluteFill style={{ overflow: "hidden", background: C.ink }}>
    {m ? <Img src={staticFile(s.src)} style={{ position: "absolute", left: "50%", top: "50%", width: m[6], height: m[7], marginLeft: -m[6] / 2, marginTop: -m[7] / 2, transform: `translate(${tx}px, ${ty}px) scale(${scl})` }} />
      : <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", objectFit: "cover", transformOrigin: s.o ?? "50% 50%", transform: `translate(${tx}px, ${ty}px) scale(${scl})` }} />}
  </AbsoluteFill>;
};
const Clip: React.FC<{ s: Shot }> = ({ s }) => <AbsoluteFill style={{ background: C.ink }}>
  <OffthreadVideo src={staticFile(s.src)} muted playbackRate={s.rate ?? 1} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.05) saturate(1.06)" }} />
</AbsoluteFill>;
// 4 Dec 2026: film plays straight from the source URL in the cloud (no local cutting). f = {url, w, h, fs, rate, ch, c:[x0,x1], cy, z:[z0,z1]}
const Film: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame();
  const x = (s as any).film;
  const t = interpolate(fr, [0, f(s.b - s.a)], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const ch = x.ch as number, cw = ch * 9 / 16, k = 1920 / ch;
  const cxf = x.c[0] + (x.c[1] - x.c[0]) * t;
  const cx = Math.max(0, Math.min(x.w - cw, cxf * x.w - cw / 2));
  const cy = Math.max(0, Math.min(x.h - ch, (x.cy ?? 0.5) * x.h - ch / 2));
  const z = x.z ? x.z[0] + (x.z[1] - x.z[0]) * t : 1;
  return <AbsoluteFill style={{ overflow: "hidden", background: C.ink }}>
    <AbsoluteFill style={{ transform: `scale(${z})` }}>
      {x.h5 ? <H5 src={x.url} muted delayRenderTimeoutInMilliseconds={120000} delayRenderRetries={3} startFrom={Math.round(x.fs * FPS)} playbackRate={x.rate ?? 1} style={{ position: "absolute", left: -cx * k, top: -cy * k, width: x.w * k, height: x.h * k, maxWidth: "none", filter: x.f ?? "contrast(1.1) brightness(1.02)" }} /> :
    <OffthreadVideo src={x.static ? staticFile(x.url) : x.clip ? `${x.url}?t=${x.fs.toFixed(2)}/${(x.fs + (s.b - s.a) * (x.rate ?? 1) + 1).toFixed(2)}` : x.url} muted startFrom={x.clip && !x.static ? 0 : Math.round(x.fs * FPS)} playbackRate={x.rate ?? 1} style={{ position: "absolute", left: -cx * k, top: -cy * k, width: x.w * k, height: x.h * k, maxWidth: "none", filter: x.f ?? "contrast(1.1) brightness(1.02)" }} />}
    </AbsoluteFill>
  </AbsoluteFill>;
};
const Black: React.FC = () => <AbsoluteFill style={{ background: "#050505" }} />;
const Big: React.FC<{ t: string; c: string; dur: number; instant?: boolean; y?: number }> = ({ t, c, dur, instant, y }) => {
  const fr = useCurrentFrame() + (instant ? 30 : 0);
  const sp = spring({ frame: fr, fps: FPS, config: { damping: 11, stiffness: 240 } });
  const out = interpolate(fr - (instant ? 30 : 0), [dur - 6, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: y ?? 330 }}>
    <div style={{ ...DISPLAY, fontSize: 118, lineHeight: 0.95, textAlign: "center", maxWidth: 900, whiteSpace: "pre-line", color: c === "gold" ? C.gold : "#fff", opacity: Math.min(1, fr / 3) * out, transform: `scale(${interpolate(sp, [0, 1], [1.8, 1])}) rotate(${interpolate(sp, [0, 1], [-6, -2])}deg)`, WebkitTextStroke: "7px #15110C", paintOrder: "stroke fill", textShadow: "0 7px 0 rgba(0,0,0,.6), 0 0 30px rgba(0,0,0,.5)" }}>{t}</div>
  </AbsoluteFill>;
};
const Label: React.FC<{ t: string; dx: number; dy: number; fs?: number; until?: number; top?: number }> = ({ t, dx, dy, fs = 70, until, top = 330 }) => {
  // Hook pass: white rounded label from frame 1 (no fade-in), top y = 330, full until 2.5 s, gone by 3.0 s. dx/dy are the measured optical-centre corrections (scripts/check-label-centre.py).
  // fs = font size (reduced when the text is long, so the box stays inside the safe zone x 110-970); a "\n" in t makes two lines.
  const fr = useCurrentFrame();
  const endF = until ? f(until) : 90;
  const op = interpolate(fr, [endF - 4, endF], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lines = t.split("\n");
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: top, opacity: op }}>
    <div style={{ minHeight: 112, padding: lines.length > 1 ? "22px 46px" : "0 46px", borderRadius: 20, background: "#FBF9F3", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 18px rgba(0,0,0,.35)" }}>
      <span style={{ fontFamily: "Archivo, Arial Black, sans-serif", fontWeight: 900, fontSize: fs, lineHeight: lines.length > 1 ? 1.14 : 1, color: "#15110C", whiteSpace: "pre", textAlign: "center", transform: `translate(${dx}px, ${dy}px)` }}>{t}</span>
    </div>
  </AbsoluteFill>;
};

// 30 Nov new rules: a red hand-drawn arrow on frame 1 (drawn on over 0.1-0.6 s) and tiny tags (date, name, round counter).
const Arrow: React.FC<{ d: string; tip: number[] }> = ({ d, tip }) => {
  const fr = useCurrentFrame();
  const p = 1; // 30 Nov critic lesson: arrow fully drawn at 0.0 s
  const head = 1;
  const st = { fill: "none", stroke: C.gold, strokeWidth: 15, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ filter: "drop-shadow(0 4px 3px rgba(0,0,0,.55))" }}>
      <path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} {...st} />
      <path d={`M ${tip[0] + 58} ${tip[1] - 34} L ${tip[0]} ${tip[1]} L ${tip[0] + 30} ${tip[1] - 70}`} opacity={head} {...st} />
    </svg>
  </AbsoluteFill>;
};
// v4 (30 Nov midday, critic fix): a red ring drawn round the named thing (the glove) on the payoff.
const Ring: React.FC<{ cx: number; cy: number; rx: number; ry: number; ra?: number; sh?: any }> = ({ cx: gx, cy: gy, rx, ry, ra, sh }) => {
  const fr = useCurrentFrame();
  // v5: the ring follows the point (gx, gy) of the still under the shot's own push (same easing and m as Still)
  let cx = gx, cy = gy;
  if (sh && sh.m && ra !== undefined) {
    const m = sh.m as number[];
    const st = interpolate(ra + fr / FPS, [sh.a, sh.b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
    const z = m[0] + (m[1] - m[0]) * st, tx = m[2] + (m[3] - m[2]) * st, ty = m[4] + (m[5] - m[4]) * st;
    cx = (gx - 540) * z + 540 + tx; cy = (gy - 960) * z + 960 + ty;
  }
  const p = interpolate(fr, [0, 9], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ filter: "drop-shadow(0 4px 3px rgba(0,0,0,.55))" }}>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(-8 ${cx} ${cy})`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} fill="none" stroke={C.gold} strokeWidth={17} strokeLinecap="round" />
    </svg>
  </AbsoluteFill>;
};
const Tag: React.FC<{ t: string; pos: string; c?: string; instant?: boolean }> = ({ t, pos, c, instant }) => {
  const fr = useCurrentFrame();
  const op = instant ? 1 : interpolate(fr, [0, 4], [0, 1], { extrapolateRight: "clamp" });
  const tr = pos === "tr";
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    <div style={{ position: "absolute", ...(tr ? { top: 318, right: 120 } : { bottom: 790, left: 120 }), opacity: tr ? 1 : op,
      fontFamily: "'Courier New', Courier, monospace", fontWeight: 700, fontSize: tr ? 58 : 34, letterSpacing: "0.04em", color: "#fff",
      background: tr && c !== "white" ? C.gold : "rgba(21,17,12,.78)", padding: "6px 14px", borderRadius: 6 }}>{t}</div>
  </AbsoluteFill>;
};
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= END) return null;
  if (t < ((TL as any).capFrom ?? 0)) return null;
  if (((TL as any).text as any[]).some((x) => x.hc && t >= x.a && t < x.b)) return null; // 6 Dec critic: no caption under a headline that says the same words // 4 Dec clean opening: one text element in the first 3 s, captions start after the headline card
  const groups: Wd[][] = [];
  let cur: Wd[] = [];
  for (const w of words) { if ((w as any).br && cur.length) { groups.push(cur); cur = []; } cur.push(w); } // 4 Dec critic: phrase breaks set in build.py (br)
  if (cur.length) groups.push(cur);
  const g = groups.find((gr, i) => t >= gr[0].s - 0.05 && t < Math.min(groups[i + 1]?.[0].s ?? 1e9, gr[gr.length - 1].e + 0.6));
  if (!g) return null;
  const band = ((TL as any).capBand ?? []).some((x: number[]) => t >= x[0] && t < x[1]); // critic 4 Dec: dark band under captions on newsprint
  return <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 500 }}>
    <div style={{ ...DISPLAY, fontSize: 66, textAlign: "center", maxWidth: 860, ...(band ? { background: "rgba(10,8,5,.78)", padding: "10px 26px", borderRadius: 14 } : {}), WebkitTextStroke: "3px #000", paintOrder: "stroke fill", lineHeight: 1.1 }}>
      {g.map((w, i) => <span key={i} style={{ color: t >= w.s - 0.03 && t < w.e + 0.05 ? C.gold : "#fff", textShadow: "0 4px 0 #000, 0 0 16px rgba(0,0,0,.85)", marginRight: 16, whiteSpace: "nowrap", display: "inline-block" }}>{w.w}</span>)}
    </div>
  </AbsoluteFill>;
};

const Reel: React.FC = () => {
  const D = f(END);
  const tl = TL as any;
  return <AbsoluteFill style={{ background: C.ink }}>
    <Sequence from={0} durationInFrames={D}>
      {(tl.shots as Shot[]).map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}>{s.kind === "film" ? <Film s={s} /> : s.kind === "black" ? <Black /> : s.kind === "clip" ? <Clip s={s} /> : <Still s={s} />}</Sequence>)}
      <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 60%, rgba(8,6,2,.30) 100%)" }} />
      {(tl.text as any[]).map((x, i) => <Sequence key={`t${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Big t={x.t} c={x.c} dur={f(x.b) - f(x.a)} instant={x.a === 0} y={x.y} /></Sequence>)}
      <Captions />
      {(tl.tags ?? []).map((x: any, i: number) => <Sequence key={`g${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Tag t={x.t} pos={x.pos} c={x.c} instant={x.a === 0} /></Sequence>)}
      {tl.arrow && <Sequence from={f(tl.arrow.a)} durationInFrames={f(tl.arrow.b) - f(tl.arrow.a)}><Arrow d={tl.arrow.d} tip={tl.arrow.tip} /></Sequence>}
      {(tl.rings ?? []).map((x: any, i: number) => <Sequence key={`r${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Ring cx={x.cx} cy={x.cy} rx={x.rx} ry={x.ry} ra={x.a} sh={(tl.shots as any[]).find((s: any) => s.a <= x.a + 0.001 && x.a < s.b)} /></Sequence>)}
      {tl.label && <Sequence from={0} durationInFrames={tl.label.until ? f(tl.label.until) : 90}><Label t={tl.label.t} dx={tl.label.dx} dy={tl.label.dy} fs={tl.label.fs} until={tl.label.until} top={tl.label.top} /></Sequence>}
    </Sequence>
  </AbsoluteFill>;
};

registerRoot(() => <>
  <Composition id="Short" component={Reel} durationInFrames={f((TL as any).end)} fps={FPS} width={1080} height={1920} />
  <Composition id="First3" component={Reel} durationInFrames={90} fps={FPS} width={1080} height={1920} />
</>);
