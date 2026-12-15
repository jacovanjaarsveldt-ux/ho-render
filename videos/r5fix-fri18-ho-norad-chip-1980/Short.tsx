import React from "react";
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, spring,
  Easing, continueRender, delayRender, registerRoot, Composition,
} from "remotion";
import TL from "./timeline.json";

// r5fix 14 Dec 2026: r4 Fri 18 kit + Spot (img shot with spot=[yCentre, halfHeight]: one real line lit, rest blurred and dimmed). r4 Fri 18 Dec 2026 kit (Tue 15 Short.tsx + Mon 14 inline-block caption fix; img shots take pos=objectPosition, z=base zoom, fit=contain with blurred bg, filter) (HO + SR archive Shorts in Jaco's cloned voice). Built from the HO batch-4 Short.tsx (hubble mirror).
// timeline.json keys:
//   end, words[{w,s,e}], shots[], text[] (big cards), tags[] (typewriter source/date tags), marks[] (ring/arrow on a detail), capFrom, capoff[], capup[], capband[], capbreak[]
//   accent  : channel colour (HO blue #168AFF, SR red #E0262B)
//   cap     : caption treatment, one per Short: "anton" (uppercase 1-3 words, low), "lower" (sentence case Archivo, 2-5 words), "box" (white on dark box, 2-4 words), "type" (typewriter on paper strip), "none"
//   hi      : "karaoke" (spoken word in accent) or "key" (only words listed in keyw[] get the accent)
//   cardFont: "anton" | "archivo" | "type" (second house font for cards)
//   grade   : optional CSS filter on every picture (e.g. "sepia(.25) contrast(1.05)")
// shots: kind "img" (src=img/..; mv push|pull|zoomf|zoomk|panx|pany|hold|left|right|up|down) or kind "clip" (src=clips/.. or URL; from, rate, pos, zoom, push, freeze)
const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const INK = "#15110C";
const tl = TL as any;
const ACC = tl.accent ?? "#168AFF";
const ANTON = "Anton, Impact, sans-serif", TYPE = "'Special Elite', 'Courier New', monospace", ARCH = "Archivo, 'Arial Black', sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const hf = delayRender("fonts");
Promise.all([
  ["Anton", "Anton.woff2", "400"], ["Special Elite", "SpecialElite-Regular.ttf", "400"], ["Archivo", "Archivo-900.woff2", "900"],
].map(([n, file, w]) => new FontFace(n, `url(${staticFile(file)})`, { weight: w }).load().then((ff) => (document.fonts as any).add(ff)))).then(() => continueRender(hf));

type Shot = { a: number; b: number; kind: string; src: string; mv?: string };
type Wd = { w: string; s: number; e: number };
const words = tl.words as Wd[];
const END = tl.end as number;
const GRADE = tl.grade ?? "none";

const Still: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame(); const x: any = s; const D = f(s.b - s.a);
  const t = interpolate(fr, [0, D], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const tl0 = interpolate(fr, [0, D], [0, 1], clamp);
  const mv = s.mv ?? "push"; const o = x.o ?? "50% 47%";
  const scl = mv === "hold" ? 1.0 : mv === "zoomk" ? 1.0 + (x.k ?? 0.14) * Math.sqrt(tl0) : mv === "zoomf" ? 1.0 + 0.36 * Math.sqrt(tl0) : mv === "zoom" ? 1.0 + 0.30 * t : mv === "pull" ? 1.12 - 0.10 * t : mv === "push" ? 1.0 + (x.k ?? 0.10) * t : 1.06 + 0.04 * t;
  const dx = mv === "left" ? 30 - 60 * t : mv === "right" ? -30 + 60 * t : 0;
  const dy = mv === "up" ? 40 - 80 * t : mv === "down" ? -40 + 80 * t : 0;
  if (mv === "panx" || mv === "pany") {  // wide (or tall) image at full frame height (width); window slides from p0 to p1 of the overflow
    const wide = mv === "panx"; const iw = wide ? 1920 * x.ar : 1080; const ih = wide ? 1920 : 1080 / x.ar;
    const ov = wide ? iw - 1080 : ih - 1920;
    const k = interpolate(fr, [0, f(x.pd ?? (s.b - s.a))], [0, 1], { ...clamp, easing: x.pe === "linear" ? Easing.linear : Easing.inOut(Easing.sin) });
    const off = ov * (x.p0 + (x.p1 - x.p0) * k); const z = 1 + (x.pz ?? 0.04) * tl0;
    const tr = wide ? `translateX(${-off}px) scale(${z})` : `translateY(${-off}px) scale(${z})`;
    const org = wide ? `${off + 540}px ${x.poy ?? "50%"}` : `50% ${off + 960}px`;
    return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
      <Img src={staticFile(s.src)} style={{ position: "absolute", top: 0, left: 0, height: ih, width: iw, transformOrigin: org, transform: tr, filter: GRADE }} />
    </AbsoluteFill>;
  }
  const z0 = x.z ?? 1; const fl = `${x.filter ?? ""} ${GRADE === "none" ? "" : GRADE}`.trim() || "none";
  if (x.spot) {  // r5fix Spot: a real page with ONE line lit. spot=[yCentre, halfHeight] as fractions of the frame; the rest blurred and dimmed.
    const [yc, hh] = x.spot; const e = x.spote ?? 0.025; const s2 = x.spot2;  // spot2=[cx,cy,rx,ry] px: a second lit patch on the same page (a margin mark)
    const mask = `linear-gradient(to bottom, transparent ${(yc - hh - e) * 100}%, #000 ${(yc - hh) * 100}%, #000 ${(yc + hh) * 100}%, transparent ${(yc + hh + e) * 100}%)`;
    const lit = interpolate(fr, [0, 10], [0, 1], clamp);
    const tone = "grayscale(1) sepia(0.3) contrast(1.12)";
    const st: any = { position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: x.pos ?? "50% 50%", transformOrigin: o, transform: `scale(${scl * z0})` };
    return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
      <Img src={staticFile(s.src)} style={{ ...st, filter: `${tone} blur(${x.blur ?? 7}px) brightness(${1 - 0.5 * lit})` }} />
      <AbsoluteFill style={{ WebkitMaskImage: mask, maskImage: mask, opacity: lit }}>
        <Img src={staticFile(s.src)} style={{ ...st, filter: `${tone} brightness(1.06)` }} />
      </AbsoluteFill>
      {s2 && <AbsoluteFill style={{ WebkitMaskImage: `radial-gradient(ellipse ${s2[2]}px ${s2[3]}px at ${s2[0]}px ${s2[1]}px, #000 75%, transparent 100%)`, maskImage: `radial-gradient(ellipse ${s2[2]}px ${s2[3]}px at ${s2[0]}px ${s2[1]}px, #000 75%, transparent 100%)`, opacity: lit }}>
        <Img src={staticFile(s.src)} style={{ ...st, filter: `${tone} brightness(1.06)` }} />
      </AbsoluteFill>}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 60% at 50% 50%, transparent 55%, rgba(0,0,0,.55) 100%)" }} />
    </AbsoluteFill>;
  }
  return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
    {x.fit === "contain" && <Img src={staticFile(s.src)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(30px) brightness(.42)", transform: "scale(1.15)" }} />}
    <Img src={staticFile(s.src)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: x.fit ?? "cover", objectPosition: x.pos ?? "50% 50%", transformOrigin: o, transform: `translate(${dx}px, ${dy}px) scale(${scl * z0})`, filter: fl }} />
  </AbsoluteFill>;
};

// film: src = clips/... (public) or URL; from = seconds into the source; rate = playbackRate; pos = objectPosition; zoom = base scale; push = extra scale;
// freeze frames: export the frame as a jpg and use an img shot (no freeze inside Clip)
const Clip: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame(); const x = s as any;
  const t = interpolate(fr, [0, f(s.b - s.a)], [0, 1], clamp);
  const sc = (x.zoom ?? 1) * (1 + (x.push ?? 0.04) * t);
  const src = s.src.startsWith("http") ? s.src : staticFile(s.src);
  const st: any = { width: "100%", height: "100%", objectFit: x.fit ?? "cover", objectPosition: x.pos ?? "50% 50%", filter: `${x.filter ?? "contrast(1.06)"} ${GRADE === "none" ? "" : GRADE}`, transformOrigin: x.o ?? "50% 50%", transform: `scale(${sc})` };
  const rate = x.rate ?? 1;
  return <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
    {x.bg && <OffthreadVideo src={src} startFrom={f(x.from ?? 0)} muted playbackRate={rate} style={{ ...st, objectFit: "cover", filter: "blur(28px) brightness(.45)", transform: "scale(1.2)" }} />}
    <AbsoluteFill><OffthreadVideo src={src} startFrom={f(x.from ?? 0)} muted playbackRate={rate} style={st} /></AbsoluteFill>
  </AbsoluteFill>;
};

const cardFont = tl.cardFont === "archivo" ? ARCH : tl.cardFont === "type" ? TYPE : ANTON;
const Big: React.FC<{ x: any; dur: number }> = ({ x, dur }) => {
  const fr = useCurrentFrame();
  const sp = spring({ frame: fr, fps: FPS, config: { damping: 14, stiffness: 200 } });
  const out = interpolate(fr, [dur - 6, dur], [1, 0], clamp);
  const now = !!x.now; const fs = x.fs ?? 112;
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: x.y ?? 320 }}>
    {x.shade && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: (x.y ?? 320) + fs * 3, background: `linear-gradient(rgba(0,0,0,${x.shade}), rgba(0,0,0,0))` }} />}
    <div style={{ whiteSpace: "pre-line", fontFamily: cardFont, fontWeight: 900, textTransform: tl.cardFont === "type" ? "none" : "uppercase", fontSize: fs, lineHeight: 0.98, textAlign: "center", maxWidth: 960, color: x.color ?? "#fff", opacity: (now ? 1 : Math.min(1, fr / 3)) * out, transform: `scale(${now ? 1 : interpolate(sp, [0, 1], [1.25, 1])}) rotate(${x.rot ?? -1.5}deg)`, WebkitTextStroke: "7px #15110C", paintOrder: "stroke fill", textShadow: "0 7px 0 rgba(0,0,0,.6), 0 0 30px rgba(0,0,0,.5)" }}>
      {String(x.t).split("|").map((p: string, i: number) => <span key={i} style={{ color: i % 2 === 1 ? ACC : undefined }}>{p}</span>)}
    </div>
  </AbsoluteFill>;
};

// ring (ellipse drawn on) or arrow on the detail the narrator points at; accent colour only
const Mark: React.FC<{ m: any; dur: number }> = ({ m, dur }) => {
  const fr = useCurrentFrame();
  const k = interpolate(fr, [0, 12], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const out = interpolate(fr, [dur - 6, dur], [1, 0], clamp);
  const [cx, cy, rx, ry] = m.ring ?? [0, 0, 0, 0];
  const ring = `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${rx * 2} ${-4} a ${rx} ${ry * 1.02} 0 1 0 ${-rx * 2.08} ${6}`;
  return <AbsoluteFill style={{ opacity: out }}>
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {m.ring && <path d={ring} pathLength={1} strokeDasharray={`${k} 1`} stroke="rgba(0,0,0,.5)" strokeWidth={16} />}
        {m.ring && <path d={ring} pathLength={1} strokeDasharray={`${k} 1`} stroke={ACC} strokeWidth={9} />}
        {m.arrow && <path d={m.arrow} pathLength={1} strokeDasharray={`${k} 1`} stroke="rgba(0,0,0,.5)" strokeWidth={17} />}
        {m.arrow && <path d={m.arrow} pathLength={1} strokeDasharray={`${k} 1`} stroke={ACC} strokeWidth={10} />}
      </g>
    </svg>
  </AbsoluteFill>;
};

// typewriter tag (date, place, source): one or two lines, fixed bottom-left zone, holds full text from frame 0 when now=true
type Tag = { a: number; b: number; top: string; bottom: string; x?: number; y?: number; now?: boolean };
const TagC: React.FC<{ g: Tag }> = ({ g }) => {
  const fr = useCurrentFrame(); const dur = f(g.b - g.a); const a = g.now ? 9999 : Math.floor(fr * 2.8);
  const p = g.top.slice(0, a); const w = g.bottom.slice(0, Math.max(0, a - (g.top === "" ? 0 : g.top.length + 2)));
  const op = g.now ? interpolate(fr, [dur - 8, dur], [1, 0], clamp) : interpolate(fr, [0, 3, dur - 8, dur], [0, 1, 1, 0], clamp);
  const sh = "0 1px 1px rgba(0,0,0,.95), 0 0 8px rgba(0,0,0,.8)";
  return <div style={{ position: "absolute", left: (g.x ?? 120) - 18, top: (g.y ?? 1310) - 12, padding: "10px 16px", borderRadius: 6, background: "rgba(12,9,5,.62)", opacity: op, fontFamily: TYPE, color: "rgba(246,239,222,.98)", textShadow: sh, maxWidth: 860, whiteSpace: "nowrap" }}>
    {g.top !== "" && <div style={{ fontSize: 26, letterSpacing: "0.18em", textTransform: "uppercase" }}>{p}</div>}
    {g.top !== "" && <div style={{ width: Math.min(1, a / Math.max(1, g.top.length)) * 46, height: 2, background: ACC, margin: "7px 0 6px" }} />}
    <div style={{ fontSize: 34 }}>{w}</div>
  </div>;
};

const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const mode = tl.cap ?? "anton";
  if (mode === "none") return null;
  if (t < (tl.capFrom ?? 0)) return null;
  if ((tl.text as any[]).some((x) => t >= x.a && t < x.b && !x.keepcap)) return null;
  if (((tl.capoff ?? []) as any[]).some((x) => t >= x.a && t < x.b)) return null;
  const maxw = mode === "anton" ? 3 : mode === "box" ? 4 : 5;
  const groups: { w: Wd; i: number }[][] = []; let cur: { w: Wd; i: number }[] = [];
  const brk = new Set<number>((tl.capbreak ?? []) as number[]);
  words.forEach((w, i) => { if (brk.has(i) && cur.length) { groups.push(cur); cur = []; } cur.push({ w, i }); if (cur.length >= maxw || /[.,!?…:]$/.test(w.w)) { groups.push(cur); cur = []; } });
  if (cur.length) groups.push(cur);
  const gi = groups.findIndex((gr, i) => t >= gr[0].w.s - 0.08 && t < Math.min(groups[i + 1]?.[0].w.s ?? 1e9, gr[gr.length - 1].w.e + 0.5));
  if (gi < 0) return null; const g = groups[gi];
  const up = ((tl.capup ?? []) as any[]).some((c) => t >= c.a && t < c.b);
  const bx = mode === "box" || ((tl.capband ?? []) as any[]).some((c) => t >= c.a && t < c.b);
  const keys = new Set<number>((tl.keyw ?? []) as number[]);
  const on = (w: Wd, i: number) => tl.hi === "key" ? keys.has(i) : (t >= w.s - 0.03 && t < w.e + 0.05);
  const word = (w: Wd, i: number, k: number) => {
    const txt = mode === "anton" ? w.w : w.w;
    if (mode === "type") return <span key={k} style={{ display: "inline-block", color: on(w, i) ? ACC : "#1b1610", marginRight: 12 }}>{txt}</span>;
    return <span key={k} style={{ display: "inline-block", color: on(w, i) ? ACC : "#fff", WebkitTextStroke: mode === "box" ? "0" : "6px #000", paintOrder: "stroke fill", textShadow: mode === "box" ? "none" : "0 4px 0 #000, 0 0 14px rgba(0,0,0,.9)", marginRight: mode === "anton" ? 14 : 12 }}>{txt}</span>;
  };
  const pb = up ? 1340 : (tl.capY ?? (mode === "lower" ? 470 : 440));
  if (mode === "type") return <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: pb }}>
    <div style={{ fontFamily: TYPE, fontSize: 52, textAlign: "center", maxWidth: 900, lineHeight: 1.15, background: "rgba(244,236,214,.94)", padding: "10px 20px 12px 30px", boxShadow: "0 6px 16px rgba(0,0,0,.5)", transform: "rotate(-0.6deg)" }}>{g.map((x, k) => word(x.w, x.i, k))}</div>
  </AbsoluteFill>;
  const style: any = mode === "anton" ? { fontFamily: ANTON, textTransform: "uppercase", fontSize: 66, lineHeight: 1.1 }
    : mode === "lower" ? { fontFamily: ARCH, fontWeight: 900, fontSize: 56, lineHeight: 1.12 }
    : { fontFamily: ARCH, fontWeight: 900, fontSize: 54, lineHeight: 1.15 };
  return <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: pb }}>
    <div style={{ ...style, textAlign: "center", maxWidth: 900, ...(bx ? { background: "rgba(10,8,6,.78)", padding: "8px 8px 12px 22px", borderRadius: 12 } : {}) }}>
      {g.map((x, k) => word(x.w, x.i, k))}
    </div>
  </AbsoluteFill>;
};

const Reel: React.FC = () => <AbsoluteFill style={{ background: INK }}>
  {(tl.shots as Shot[]).map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}>{s.kind === "clip" ? <Clip s={s} /> : <Still s={s} />}</Sequence>)}
  <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 60%, rgba(8,6,2,.30) 100%)" }} />
  {((tl.marks ?? []) as any[]).map((m, i) => <Sequence key={`m${i}`} from={f(m.a)} durationInFrames={f(m.b) - f(m.a)}><Mark m={m} dur={f(m.b) - f(m.a)} /></Sequence>)}
  {(tl.tags as Tag[]).map((g, i) => <Sequence key={`g${i}`} from={f(g.a)} durationInFrames={f(g.b) - f(g.a)}><TagC g={g} /></Sequence>)}
  {(tl.text as any[]).map((x, i) => <Sequence key={`t${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Big x={x} dur={f(x.b) - f(x.a)} /></Sequence>)}
  <Captions />
</AbsoluteFill>;

registerRoot(() => <>
  <Composition id="Short" component={Reel} durationInFrames={f(END)} fps={FPS} width={1080} height={1920} />
  <Composition id="First3" component={Reel} durationInFrames={90} fps={FPS} width={1080} height={1920} />
</>);
