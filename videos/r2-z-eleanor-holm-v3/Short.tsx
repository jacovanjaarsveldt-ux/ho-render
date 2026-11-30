import React from "react";
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, spring,
  Easing, continueRender, delayRender, registerRoot, Composition,
} from "remotion";
import TL from "./timeline.json";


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
    {m ? <div style={{ position: "absolute", left: "50%", top: "50%", width: m[6], height: m[7], marginLeft: -m[6] / 2, marginTop: -m[7] / 2, transform: `translate(${tx}px, ${ty}px) scale(${scl})` }}>
        <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%" }} />
        {(s as any).ring && <RingOn r={(s as any).ring} w={m[6]} h={m[7]} />}
      </div>
      : <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", objectFit: "cover", transformOrigin: s.o ?? "50% 50%", transform: `translate(${tx}px, ${ty}px) scale(${scl})` }} />}
  </AbsoluteFill>;
};
const RingOn: React.FC<{ r: number[]; w: number; h: number }> = ({ r, w, h }) => {
  const fr = useCurrentFrame();
  const k = interpolate(fr, [f(r[4]), f(r[4]) + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, filter: "drop-shadow(0 4px 3px rgba(0,0,0,.55))" }}>
    <ellipse cx={r[0]} cy={r[1]} rx={r[2]} ry={r[3]} transform={`rotate(-6 ${r[0]} ${r[1]})`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} fill="none" stroke={C.gold} strokeWidth={12} strokeLinecap="round" />
  </svg>;
};
const Clip: React.FC<{ s: Shot }> = ({ s }) => <AbsoluteFill style={{ background: C.ink }}>
  <OffthreadVideo src={staticFile(s.src)} muted playbackRate={s.rate ?? 1} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.05) saturate(1.06)" }} />
</AbsoluteFill>;
const Big: React.FC<{ t: string; c: string; dur: number; instant?: boolean; y?: number }> = ({ t, c, dur, instant, y }) => {
  const fr = useCurrentFrame() + (instant ? 30 : 0);
  const sp = spring({ frame: fr, fps: FPS, config: { damping: 11, stiffness: 240 } });
  const out = interpolate(fr - (instant ? 30 : 0), [dur - 6, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const box = c === "box";
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: y ?? 330 }}>
    <div style={{ ...DISPLAY, ...(box ? { background: "#FBF9F3", color: C.ink, padding: "6px 34px", borderRadius: 20, boxShadow: "0 6px 18px rgba(0,0,0,.45)", fontSize: 104 } : {}), fontSize: box ? 104 : 118, lineHeight: 0.95, textAlign: "center", maxWidth: 900, color: box ? C.ink : c === "gold" ? C.gold : "#fff", opacity: Math.min(1, fr / 3) * out, transform: `scale(${interpolate(sp, [0, 1], [1.8, 1])}) rotate(${interpolate(sp, [0, 1], [-6, -2])}deg)`, ...(box ? {} : { WebkitTextStroke: "7px #15110C", paintOrder: "stroke fill", textShadow: "0 7px 0 rgba(0,0,0,.6), 0 0 30px rgba(0,0,0,.5)" }) }}>{t}</div>
  </AbsoluteFill>;
};
const Label: React.FC<{ t: string; dx: number; dy: number; fs?: number; until?: number }> = ({ t, dx, dy, fs = 70, until }) => {
  // Hook pass: white rounded label from frame 1 (no fade-in), top y = 330, full until 2.5 s, gone by 3.0 s. dx/dy are the measured optical-centre corrections (scripts/check-label-centre.py).
  // fs = font size (reduced when the text is long, so the box stays inside the safe zone x 110-970); a "\n" in t makes two lines.
  const fr = useCurrentFrame();
  const endF = until ? f(until) : 90;
  const op = interpolate(fr, [endF - 4, endF], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lines = t.split("\n");
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: 330, opacity: op }}>
    <div style={{ minHeight: 112, padding: lines.length > 1 ? "22px 46px" : "0 46px", borderRadius: 20, background: "#FBF9F3", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 18px rgba(0,0,0,.35)" }}>
      <span style={{ fontFamily: "Archivo, Arial Black, sans-serif", fontWeight: 900, fontSize: fs, lineHeight: lines.length > 1 ? 1.14 : 1, color: "#15110C", whiteSpace: "pre", textAlign: "center", transform: `translate(${dx}px, ${dy}px)` }}>{t}</span>
    </div>
  </AbsoluteFill>;
};

// 30 Nov new rules: a red hand-drawn arrow on frame 1 (drawn on over 0.1-0.6 s) and tiny tags (date, name, round counter).
const Arrow: React.FC<{ d: string; tip: number[] }> = ({ d, tip }) => {
  const fr = useCurrentFrame();
  const p = 1; // whole arrow on screen from frame 0 (rule 2)
  const ring = interpolate(fr, [12, 27], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }); // circle drawn round the man on the floor, 0.4-0.9 s (second change in the first 3 s)
  const head = 1;
  const st = { fill: "none", stroke: C.gold, strokeWidth: 15, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ filter: "drop-shadow(0 4px 3px rgba(0,0,0,.55))" }}>
      <path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} {...st} />
      <path d={`M ${tip[0] + 58} ${tip[1] - 34} L ${tip[0]} ${tip[1]} L ${tip[0] + 30} ${tip[1] - 70}`} opacity={head} {...st} />
    </svg>
  </AbsoluteFill>;
};
const Tag: React.FC<{ t: string; pos: string; strike?: boolean; x?: number; y?: number }> = ({ t, pos, strike, x, y }) => {
  const fr = useCurrentFrame();
  const op = interpolate(fr, [0, 4], [0, 1], { extrapolateRight: "clamp" });
  const tr = pos === "tr";
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    {strike ? <div style={{ position: "absolute", left: x, top: y, fontFamily: "Archivo, Arial Black, sans-serif", fontWeight: 900, fontSize: 54, color: "#fff", background: C.gold, padding: "4px 18px", borderRadius: 8, transform: "rotate(-4deg)", boxShadow: "0 6px 14px rgba(0,0,0,.45)" }}>
      {t}<div style={{ position: "absolute", left: -10, right: -10, top: "50%", height: 9, marginTop: -4, background: "#fff", transform: "rotate(-9deg)", boxShadow: "0 0 0 3px #15110C" }} /></div> :
    <div style={{ position: "absolute", ...(tr ? { top: 318, right: 120 } : { bottom: 560, left: 120 }), opacity: tr ? 1 : op,
      fontFamily: "'Courier New', Courier, monospace", fontWeight: 700, fontSize: tr ? 40 : 34, letterSpacing: "0.04em", color: "#fff",
      background: tr ? C.gold : "rgba(21,17,12,.72)", padding: "6px 14px", borderRadius: 6 }}>{t}</div>}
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
  return <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 430 }}>
    <div style={{ ...DISPLAY, fontSize: 58, textAlign: "center", maxWidth: 780, lineHeight: 1.1 }}>
      {g.map((w, i) => { const on = t >= w.s - 0.03 && t < w.e + 0.05; return <span key={i} style={on ? { color: C.gold, background: "#FBF9F3", padding: "0 10px", borderRadius: 8, marginRight: 6, marginLeft: -10 } : { color: "#fff", WebkitTextStroke: "4px #000", paintOrder: "stroke fill", textShadow: "0 4px 0 #000, 0 0 16px rgba(0,0,0,.85)", marginRight: 16 }}>{w.w}</span>; })}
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
      {(tl.text as any[]).map((x, i) => <Sequence key={`t${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Big t={x.t} c={x.c} y={x.y} dur={f(x.b) - f(x.a)} instant={x.a === 0} /></Sequence>)}
      <Captions />
      {(tl.tags ?? []).map((x: any, i: number) => <Sequence key={`g${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Tag t={x.t} pos={x.pos} strike={x.strike} x={x.x} y={x.y} /></Sequence>)}
      {tl.arrow && <Sequence from={f(tl.arrow.a)} durationInFrames={f(tl.arrow.b) - f(tl.arrow.a)}><Arrow d={tl.arrow.d} tip={tl.arrow.tip} /></Sequence>}
      {tl.label && <Sequence from={0} durationInFrames={tl.label.until ? f(tl.label.until) : 90}><Label t={tl.label.t} dx={tl.label.dx} dy={tl.label.dy} fs={tl.label.fs} until={tl.label.until} /></Sequence>}
    </Sequence>
  </AbsoluteFill>;
};

registerRoot(() => <Composition id="Short" component={Reel} durationInFrames={f((TL as any).end)} fps={FPS} width={1080} height={1920} />);
