import React from "react";
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, Easing,
  continueRender, delayRender, registerRoot, Composition,
} from "remotion";
import TL from "./timeline.json";

// StoryShort (19 Dec 2026): archive footage base + Story.tsx templates crossfaded over it + word captions + an E-card.
// timeline.json: end, accent, lite, words[{w,s,e}], shots[], segs[] (template items with t0,t1), chips[], endcard {a, t, ...}
// Safe zone for all four apps: text and faces inside x 60-910, y 210-1540.
const FPS = 30, W = 1080, H = 1920, L = 72, R = 900, T = 232;
const f = (s: number) => Math.round(s * FPS);
const tl = TL as any;
const INK = "#15171C", AMBER = "#E8A33D", WHITE = "#fff";
const OSW = "Oswald, 'Arial Narrow', sans-serif", INT = "Inter, Helvetica, Arial, sans-serif", SERIF = "Serif, Georgia, serif", ELITE = "Elite, 'Courier New', monospace";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1), INOUT = Easing.bezier(0.65, 0, 0.35, 1), BACK = Easing.bezier(0.34, 1.56, 0.64, 1);
const k = (fr: number, a: number, b: number, e = OUT) => interpolate(fr, [a, b], [0, 1], { ...clamp, easing: e });
const hf = delayRender("fonts");
Promise.all([
  new FontFace("Oswald", `url(${staticFile("Oswald.ttf")})`, { weight: "200 700" }).load(),
  new FontFace("Inter", `url(${staticFile("Inter.woff2")})`, { weight: "100 900" }).load(),
  new FontFace("Serif", `url(${staticFile("Serif.ttf")})`).load(),
]).then((fs) => { fs.forEach((x) => (document.fonts as any).add(x)); continueRender(hf); });

const Ctx = React.createContext({ acc: "#C8102E", lite: "#E8475F" });
const useAcc = () => React.useContext(Ctx);
const GRAY = "grayscale(1) contrast(1.08)";

// ---------- building blocks ----------
const Media: React.FC<{ src: string; pos?: string; style?: any; filter?: string }> = ({ src, pos, style, filter }) => {
  const st: any = { position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: pos ?? "50% 45%", filter: filter ?? GRAY, ...style };
  return src.endsWith(".mp4") ? <OffthreadVideo src={staticFile(src)} muted style={st} /> : <Img src={staticFile(src)} style={st} />;
};
// full-frame photo or clip with a slow push; blur/dark for backgrounds
const Full: React.FC<{ src: string; pos?: string; blur?: number; dark?: number; push?: number }> = ({ src, pos, blur = 0, dark = 0, push = 0.06 }) => {
  const fr = useCurrentFrame();
  const sc = 1 + push * interpolate(fr, [0, 180], [0, 1], clamp) + (blur ? 0.1 : 0);
  return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
    <Media src={src} pos={pos} style={{ transform: `scale(${sc})` }} filter={`${GRAY} ${blur ? `blur(${blur}px)` : ""} brightness(${1 - dark})`} />
  </AbsoluteFill>;
};
const Shade: React.FC<{ from: number; to: number; a?: number; top?: number }> = ({ from, to, a = 0.88, top = 0 }) =>
  <AbsoluteFill style={{ background: `linear-gradient(rgba(10,10,12,${top}) 0px, rgba(10,10,12,0) ${from}px, rgba(10,10,12,${a}) ${to}px, rgba(10,10,12,${a}) ${H}px)` }} />;
const Kicker: React.FC<{ t: string; at?: number }> = ({ t, at = 4 }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const e = k(fr, at, at + 14);
  return <div style={{ position: "absolute", left: L - 16, top: T - 10, display: "flex", alignItems: "center", gap: 14, padding: "8px 18px 8px 16px", borderRadius: 24, background: "rgba(16,16,18,.92)", opacity: e, transform: `translateX(${(1 - e) * -30}px)` }}>
    <div style={{ width: 44 * e, height: 6, background: acc }} />
    <div style={{ fontFamily: INT, fontWeight: 800, fontSize: 26, letterSpacing: "0.06em", color: WHITE }}>{t}</div>
  </div>;
};
const Chip: React.FC<{ t: string; x: number; y: number; at?: number }> = ({ t, x, y, at = 6 }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const e = k(fr, at, at + 12);
  return <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "center", gap: 12, padding: "10px 20px 10px 14px", borderRadius: 26, background: "rgba(16,16,18,.92)", opacity: e, transform: `translateY(${(1 - e) * 14}px)` }}>
    <div style={{ width: 6, height: 22, background: acc }} />
    <div style={{ fontFamily: INT, fontWeight: 800, fontSize: 26, color: WHITE }}>{t}</div>
  </div>;
};
// caption: words come in one by one, the current word lights amber (same look as all our Shorts)
const Cap: React.FC<{ t: string; hi: string[]; dur: number; y?: number }> = ({ t, hi, dur, y = 1300 }) => {
  const fr = useCurrentFrame(); const ws = t.split(" "); const a = 10, b = f(dur) - 20; const per = (b - a) / ws.length;
  const cur = Math.floor((fr - a) / per);
  return <div style={{ position: "absolute", left: 70, right: 180, top: y, textAlign: "center", fontFamily: INT, fontWeight: 800, fontSize: 52, lineHeight: 1.18, color: WHITE, WebkitTextStroke: "9px #000", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,.6)" }}>
    {ws.map((w, i) => <span key={i} style={{ opacity: i <= cur ? 1 : 0, color: i === cur || hi.includes(w) && i < cur ? AMBER : WHITE }}>{w} </span>)}
  </div>;
};
const Shadow = "0 24px 60px rgba(0,0,0,.6)";
const Frame: React.FC<{ src: string; x: number; y: number; w: number; h: number; pos?: string; e?: number; dy?: number; dx?: number; rot?: number; border?: number; dim?: number }> =
  ({ src, x, y, w, h, pos, e = 1, dy = 40, dx = 0, rot = 0, border = 0, dim = 0 }) =>
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", opacity: e, boxShadow: Shadow, border: border ? `${border}px solid #F4F0E6` : undefined, boxSizing: "border-box",
    transform: `translate(${(1 - e) * dx}px, ${(1 - e) * dy}px) rotate(${rot}deg) scale(${0.96 + 0.04 * e})` }}>
    <Media src={src} pos={pos} filter={`${GRAY} brightness(${1 - dim})`} />
  </div>;

// ---------- story templates ----------
const Versus: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const w = (R - L - 30) / 2, y0 = 330, h = 600;
  return <AbsoluteFill>
    <Full src={it.bg} blur={18} dark={0.55} /><Kicker t={it.kicker} />
    {[it.a, it.b].map((p: any, i: number) => { const e = k(fr, 6 + i * 6, 26 + i * 6); const x = L + i * (w + 30);
      return <React.Fragment key={i}>
        <Frame src={p.src} pos={`50% ${p.cy * 100}%`} x={x} y={y0} w={w} h={h} e={e} dx={i ? 120 : -120} dy={0} />
        <div style={{ position: "absolute", left: x, top: y0 + h, width: w * k(fr, 22 + i * 6, 40 + i * 6), height: 8, background: i ? acc : "#666" }} />
        <div style={{ position: "absolute", left: x, top: y0 + h + 30, opacity: k(fr, 26 + i * 6, 40 + i * 6) }}>
          <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 54, color: WHITE }}>{p.name}</div>
          <div style={{ fontFamily: INT, fontWeight: 500, fontSize: 30, color: "#ddd", marginTop: 4 }}>{p.line}</div>
        </div></React.Fragment>; })}
    <div style={{ position: "absolute", left: W / 2 - 15 - 50, top: y0 + h / 2 - 50, width: 100, height: 100, borderRadius: 50, background: acc, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${k(fr, 24, 38, BACK)})`, fontFamily: OSW, fontWeight: 700, fontSize: 44, color: WHITE }}>VS</div>
  </AbsoluteFill>;
};
const Stack: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const a = k(fr, 0, 18, INOUT), b = k(fr, 4, 22, INOUT);
  return <AbsoluteFill style={{ background: INK }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 890, overflow: "hidden", transform: `translateY(${(1 - a) * -890}px)` }}><Media src={it.top.src} /></div>
    <div style={{ position: "absolute", left: 0, top: 1030, width: W, height: 890, overflow: "hidden", transform: `translateY(${(1 - b) * 890}px)` }}><Media src={it.bot.src} /></div>
    <div style={{ position: "absolute", left: L, top: 956, width: 60 * k(fr, 18, 30), height: 5, background: AMBER }} />
    <Chip t={it.top.chip} x={L} y={T + 20} at={16} /><Chip t={it.bot.chip} x={L} y={1060} at={22} />
  </AbsoluteFill>;
};
const Dateline: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const e = k(fr, 10, 30);
  return <AbsoluteFill>
    <Full src={it.src} /><Shade from={760} to={1250} a={0.85} /><Kicker t={it.kicker} />
    <div style={{ position: "absolute", left: L, top: 880, fontFamily: INT, fontWeight: 800, fontSize: 30, letterSpacing: "0.04em", color: "#e4e4e4", opacity: k(fr, 6, 18) }}>{it.place}</div>
    <div style={{ position: "absolute", left: L, top: 936, width: 90 * k(fr, 10, 24), height: 6, background: AMBER }} />
    <div style={{ position: "absolute", left: L - 4, top: 950, height: 180, overflow: "hidden" }}>
      <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 150, lineHeight: 1.15, color: WHITE, transform: `translateY(${(1 - e) * 180}px)` }}>{it.date}</div></div>
    <div style={{ position: "absolute", left: L, top: 1130, fontFamily: OSW, fontWeight: 400, fontSize: 62, color: AMBER, opacity: k(fr, 24, 38), transform: `translateY(${(1 - k(fr, 24, 38)) * 16}px)` }}>{it.sub}</div>
  </AbsoluteFill>;
};
const Clipping: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const e = k(fr, 4, 24, BACK); const hl = it.hl; const s = k(fr, 26, 46, INOUT);
  return <AbsoluteFill>
    <Full src={it.bg} blur={14} dark={0.6} />
    <div style={{ position: "absolute", left: L - 40, top: 440, width: 900, transform: `translateY(${(1 - e) * 160}px) rotate(${-2 - (1 - e) * 6}deg)`, opacity: k(fr, 4, 12), boxShadow: Shadow }}>
      <Img src={staticFile(it.src)} style={{ width: 900, display: "block" }} />
      <div style={{ position: "absolute", left: hl[0], top: hl[1], width: (hl[2] - hl[0]) * s, height: hl[3] - hl[1], background: AMBER, opacity: 0.5, mixBlendMode: "multiply" }} />
    </div>
    <Chip t={it.chip} x={L} y={930} at={20} />
  </AbsoluteFill>;
};
const Spotlight: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const d = k(fr, 6, 24, INOUT); const ring = k(fr, 14, 34, INOUT); const ln = k(fr, 30, 44, INOUT);
  const { cx, cy, r } = it; const ax = cx + r * Math.cos(0.6), ay = cy + r * Math.sin(0.6);
  const mask = `radial-gradient(circle ${r}px at ${cx}px ${cy}px, transparent 97%, black 100%)`;
  return <AbsoluteFill>
    <Full src={it.src} pos={it.pos} push={0.03} />
    <AbsoluteFill style={{ background: `rgba(8,8,10,${0.7 * d})`, WebkitMaskImage: mask, maskImage: mask }} />
    <svg width={W} height={H} style={{ position: "absolute" }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={WHITE} strokeWidth={6} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ring} transform={`rotate(-90 ${cx} ${cy})`} />
      <polyline points={`${ax},${ay} ${ax + 120},${ay + 150} ${R - 40},${ay + 150}`} fill="none" stroke={WHITE} strokeWidth={4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ln} />
    </svg>
    <div style={{ position: "absolute", right: W - (R - 40), top: ay + 168, textAlign: "right", opacity: k(fr, 40, 52), transform: `translateY(${(1 - k(fr, 40, 52)) * 14}px)` }}>
      <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 56, color: WHITE }}>{it.nm}</div>
      <div style={{ fontFamily: INT, fontWeight: 500, fontSize: 30, color: "#e2e2e2" }}>{it.line}</div></div>
  </AbsoluteFill>;
};
const Quote: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const ws = it.q.split(" ");
  return <AbsoluteFill>
    <Full src={it.src} pos={it.pos} /><Shade from={620} to={1060} a={0.92} /><Kicker t={it.kicker} />
    <div style={{ position: "absolute", left: L - 6, top: 800, fontFamily: SERIF, fontSize: 190, lineHeight: 1, color: acc, transform: `scale(${k(fr, 6, 20, BACK)})`, transformOrigin: "0 50%" }}>{"\u201C"}</div>
    <div style={{ position: "absolute", left: L, top: 930, width: R - L, fontFamily: SERIF, fontSize: 54, lineHeight: 1.22, color: WHITE }}>
      {ws.map((w: string, i: number) => <span key={i} style={{ opacity: k(fr, 14 + i * 2, 22 + i * 2) }}>{w} </span>)}</div>
    <div style={{ position: "absolute", left: L, top: 1240, fontFamily: INT, fontWeight: 800, fontSize: 28, color: AMBER, letterSpacing: "0.05em", opacity: k(fr, 14 + ws.length * 2, 26 + ws.length * 2) }}>{it.who}</div>
  </AbsoluteFill>;
};
const Prints: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const pos = [[-6, L + 10, 330], [4, L + 80, 470], [-2, L + 30, 610]];
  return <AbsoluteFill>
    <Full src={it.bg} blur={20} dark={0.62} />
    {it.p.map((src: string, i: number) => { const e = k(fr, 4 + i * 12, 22 + i * 12, BACK); const [a, x, y] = pos[i]; const last = i === it.p.length - 1;
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: 740, padding: "20px 20px " + (last ? 80 : 40) + "px", background: "#F4F0E6", boxShadow: Shadow, opacity: k(fr, 4 + i * 12, 10 + i * 12), transform: `translateY(${(1 - e) * -260}px) rotate(${a + (1 - e) * (i % 2 ? 10 : -10)}deg) scale(${1.15 - 0.15 * e})` }}>
        <div style={{ position: "relative", width: 700, height: 520, overflow: "hidden" }}><Media src={src} /></div>
        {last && <div style={{ position: "absolute", left: 26, bottom: 18, fontFamily: INT, fontWeight: 700, fontSize: 34, color: "#2a2a2a", opacity: k(fr, 40, 52) }}>{it.label}</div>}
      </div>; })}
  </AbsoluteFill>;
};
const YearLine: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const x0 = L + 20, x1 = R - 30, yy = 1050; const ln = k(fr, 8, 30, INOUT);
  return <AbsoluteFill>
    <Full src={it.src} pos="50% 40%" /><Shade from={560} to={1000} a={0.9} /><Kicker t={it.kicker} />
    <div style={{ position: "absolute", left: x0, top: 880, fontFamily: INT, fontWeight: 800, fontSize: 32, color: WHITE, opacity: k(fr, 4, 16) }}>{it.title}</div>
    <div style={{ position: "absolute", left: x0, top: yy - 2, width: (x1 - x0) * ln, height: 4, background: "#999" }} />
    {it.years.map(([y, st]: number[], i: number) => { const x = x0 + (x1 - x0) * i / (it.years.length - 1); const at = 10 + i * 7; const e = k(fr, at, at + 10, BACK);
      const col = st === 2 ? acc : st === 1 ? "#7a7a7a" : WHITE; const strike = st === 1 ? k(fr, 40 + i * 4, 50 + i * 4, INOUT) : 0;
      return <React.Fragment key={i}>
        <div style={{ position: "absolute", left: x - 14, top: yy - 14, width: 28, height: 28, borderRadius: 14, background: col, transform: `scale(${e * (st === 2 ? 1 + 0.25 * Math.max(0, Math.sin((fr - 50) / 5)) * k(fr, 50, 56) : 1)})` }} />
        <div style={{ position: "absolute", left: x - 80, width: 160, top: yy + 34, textAlign: "center", fontFamily: OSW, fontWeight: 700, fontSize: 52, color: col, opacity: e }}>{y}</div>
        {st === 1 && <><div style={{ position: "absolute", left: x - 58, top: yy + 70, width: 116 * strike, height: 6, background: AMBER }} />
          <div style={{ position: "absolute", left: x - 80, width: 160, top: yy + 118, textAlign: "center", fontFamily: INT, fontWeight: 500, fontSize: 26, color: "#aaa", opacity: strike }}>no Games</div></>}
      </React.Fragment>; })}
  </AbsoluteFill>;
};
const Chapter: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const e = k(fr, 8, 26);
  return <AbsoluteFill>
    <Full src={it.src} blur={6} dark={0.2} /><Shade from={500} to={1300} a={0.8} top={0.25} />
    <div style={{ position: "absolute", left: L, top: 810, fontFamily: INT, fontWeight: 800, fontSize: 40, color: "#e6e6e6", opacity: k(fr, 2, 14) }}>{it.small}</div>
    <div style={{ position: "absolute", left: L - 6, top: 860, height: 210, overflow: "hidden" }}>
      <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 170, lineHeight: 1.2, color: WHITE, transform: `translateY(${(1 - e) * 210}px)` }}>{it.big}</div></div>
    <div style={{ position: "absolute", left: L, top: 1078, width: 120 * k(fr, 20, 34), height: 8, background: AMBER }} />
  </AbsoluteFill>;
};
const Route: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const a = it.a ?? [L + 40, 900], b = it.b ?? [R - 40, 760]; const n = 34; const e = k(fr, 10, 50, INOUT);
  // arc: bulge in px to the left of travel (negative = other side); skew moves the peak towards the start (-) or end (+)
  const arc = it.arc ?? 170, sk = it.skew ?? 0; const dx = b[0] - a[0], dy = b[1] - a[1], ln = Math.hypot(dx, dy) || 1, nx = dy / ln, ny = -dx / ln;
  const pt = (t: number) => { const u = Math.sin(Math.PI * Math.pow(t, Math.pow(2, -sk))) * arc; return [a[0] + dx * t + nx * u, a[1] + dy * t + ny * u]; };
  const p = pt(e);
  return <AbsoluteFill>
    <Full src={it.src} dark={0.25} /><Shade from={400} to={1250} a={0.8} top={0.3} /><Kicker t={it.kicker} />
    {Array.from({ length: n + 1 }, (_, i) => { const [x, y] = pt(i / n); return i / n <= e ? <div key={i} style={{ position: "absolute", left: x - 6, top: y - 6, width: 12, height: 12, borderRadius: 6, background: WHITE }} /> : null; })}
    <div style={{ position: "absolute", left: p[0] - 14, top: p[1] - 14, width: 28, height: 28, borderRadius: 14, background: AMBER, boxShadow: "0 0 24px rgba(232,163,61,.8)" }} />
    {[[a, it.from_, a[0] < W / 2 ? "left" : "right", 6], [b, it.to, b[0] < W / 2 ? "left" : "right", 46]].map(([q, t, al, at]: any, i) =>
      <React.Fragment key={i}>
        <div style={{ position: "absolute", left: q[0] - 18, top: q[1] - 18, width: 36, height: 36, borderRadius: 18, background: AMBER, transform: `scale(${k(fr, at, at + 10, BACK)})` }} />
        <div style={{ position: "absolute", top: i === 0 && b[1] > a[1] + 60 ? q[1] - 100 : q[1] + 36, ...(al === "left" ? { left: q[0] } : { right: W - q[0] }), fontFamily: OSW, fontWeight: 700, fontSize: 56, color: WHITE, opacity: k(fr, at, at + 12) }}>{t}</div>
      </React.Fragment>)}
    <div style={{ position: "absolute", left: L, width: R - L, top: it.ly ?? 600, textAlign: "center", fontFamily: INT, fontWeight: 800, fontSize: 32, color: "#e8e8e8", opacity: k(fr, 50, 62) }}>{it.label}</div>
  </AbsoluteFill>;
};
const Zoom: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const [bx, by, bw, bh] = it.box; const bd = k(fr, 6, 18); const e = k(fr, 20, 40, INOUT);
  const tx = L, ty = 700, ts = 520; const x = bx + (tx - bx) * e, y = by + (ty - by) * e, s = bw + (ts - bw) * e; const z = s / bw;
  return <AbsoluteFill>
    <Full src={it.src} push={0} /><Kicker t={it.kicker} />
    <div style={{ position: "absolute", left: bx, top: by, width: bw, height: bh, border: `6px solid ${AMBER}`, opacity: bd, transform: `scale(${1.3 - 0.3 * bd})` }} />
    {e > 0 && <svg width={W} height={H} style={{ position: "absolute" }}><line x1={x} y1={y} x2={bx} y2={by + bh} stroke={AMBER} strokeWidth={4} /><line x1={x + s} y1={y} x2={bx + bw} y2={by + bh} stroke={AMBER} strokeWidth={4} /></svg>}
    {e > 0 && <div style={{ position: "absolute", left: x, top: y, width: s, height: s, overflow: "hidden", border: `6px solid ${AMBER}`, boxShadow: Shadow, boxSizing: "border-box" }}>
      <Img src={staticFile(it.src)} style={{ position: "absolute", left: -bx * z, top: -by * z, width: W * z, height: H * z, objectFit: "cover", filter: GRAY }} /></div>}
  </AbsoluteFill>;
};
const Split: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const e = k(fr, 6, 40, INOUT); const x = W - (W / 2) * e + Math.sin(fr / 14) * 12 * k(fr, 40, 50);
  return <AbsoluteFill>
    <Full src={it.b} push={0.03} />
    <AbsoluteFill style={{ clipPath: `inset(0 ${W - x}px 0 0)` }}><Full src={it.a} push={0.03} /></AbsoluteFill>
    <div style={{ position: "absolute", left: x - 4, top: 0, width: 8, height: H, background: WHITE }} />
    <div style={{ position: "absolute", left: x - 34, top: 860, width: 68, height: 68, borderRadius: 34, background: WHITE, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INT, fontWeight: 800, fontSize: 28, color: INK }}>{"\u2039 \u203A"}</div>
    <Chip t={it.la} x={L} y={T + 20} at={10} /><Chip t={it.lb} x={W / 2 + 30} y={T + 20} at={34} />
  </AbsoluteFill>;
};
const Film: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const sx = L + 80, sw = 560; const e = k(fr, 0, 30, INOUT); const lit = k(fr, 30, 40);
  return <AbsoluteFill>
    <Full src={it.bg} blur={20} dark={0.7} /><Kicker t={it.kicker} />
    <div style={{ position: "absolute", left: sx, top: 300, width: sw, height: 940, background: "#0c0c0c", transform: `translateY(${(1 - e) * 700}px)` }}>
      {Array.from({ length: 18 }, (_, i) => <React.Fragment key={i}><div style={{ position: "absolute", left: 14, top: 16 + i * 52, width: 26, height: 30, borderRadius: 5, background: "#3c3c3c" }} /><div style={{ position: "absolute", right: 14, top: 16 + i * 52, width: 26, height: 30, borderRadius: 5, background: "#3c3c3c" }} /></React.Fragment>)}
      {it.p.map((src: string, i: number) => <div key={i} style={{ position: "absolute", left: 60, top: 30 + i * 300, width: sw - 120, height: 270, overflow: "hidden" }}>
        <Media src={src} filter={`${GRAY} brightness(${i === 1 ? 1 : 1 - 0.55 * lit})`} /></div>)}
      <div style={{ position: "absolute", left: 54, top: 324, width: sw - 108, height: 282, border: `6px solid ${AMBER}`, boxSizing: "border-box", opacity: lit }} />
    </div>
    <div style={{ position: "absolute", left: sx + sw + 30, top: 700, fontFamily: OSW, fontWeight: 700, fontSize: 90, color: AMBER, opacity: lit }}>2</div>
  </AbsoluteFill>;
};
const Cast: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const w = (R - L - 24) / 2, h = 360;
  return <AbsoluteFill>
    <Full src={it.bg} blur={18} dark={0.65} /><Kicker t={it.kicker} />
    {it.p.map(([src, cy, n, l]: any, i: number) => { const x = L + (i % 2) * (w + 24), y = 320 + Math.floor(i / 2) * (h + 120); const e = k(fr, 6 + i * 7, 22 + i * 7, BACK);
      return <React.Fragment key={i}>
        {src ? <Frame src={src} pos={`50% ${cy * 100}%`} x={x} y={y} w={w} h={h} e={e} dy={0} /> :
          <div style={{ position: "absolute", left: x, top: y, width: w, height: h, background: "rgba(40,40,44,.9)", opacity: e, transform: `scale(${0.96 + 0.04 * e})` }} />}
        <div style={{ position: "absolute", left: x, top: y + h + 14, opacity: k(fr, 14 + i * 7, 26 + i * 7) }}>
          <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 40, color: WHITE }}>{n}</div>
          {l && <div style={{ fontFamily: INT, fontWeight: 600, fontSize: 28, color: AMBER }}>{l}</div>}</div>
      </React.Fragment>; })}
  </AbsoluteFill>;
};
const Marker: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const c1 = k(fr, 8, 26, INOUT), c2 = k(fr, 18, 34, INOUT), ar = k(fr, 32, 42, INOUT);
  return <AbsoluteFill>
    <Full src={it.src} push={0.02} /><Kicker t={it.kicker} />
    <svg width={W} height={H} style={{ position: "absolute" }}>
      <ellipse cx={650} cy={1000} rx={230} ry={180} fill="none" stroke={acc} strokeWidth={10} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - c1} transform="rotate(-8 650 1000)" />
      <ellipse cx={655} cy={995} rx={222} ry={176} fill="none" stroke={acc} strokeWidth={7} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - c2 * 0.35} transform="rotate(-4 655 995)" opacity={0.8} />
      <polyline points="230,820 420,930" fill="none" stroke={acc} strokeWidth={10} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ar} />
      <polyline points="372,930 420,930 396,888" fill="none" stroke={acc} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" opacity={k(fr, 40, 44)} />
    </svg>
    <div style={{ position: "absolute", left: L, top: 720, fontFamily: OSW, fontWeight: 700, fontSize: 66, color: acc, opacity: k(fr, 40, 50) }}>{it.label}</div>
  </AbsoluteFill>;
};
const OneWord: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const e = k(fr, 10, 18, Easing.bezier(0.2, 0, 0, 1)); const shake = fr >= 18 && fr < 24 ? Math.sin(fr * 3) * 6 : 0;
  return <AbsoluteFill style={{ transform: `translate(${shake}px, ${shake / 2}px)` }}>
    <Full src={it.src} pos={it.pos} /><Shade from={900} to={1300} a={0.8} />
    <div style={{ position: "absolute", left: L - 10, top: 880, fontFamily: OSW, fontWeight: 700, fontSize: 250, lineHeight: 1.1, color: acc, WebkitTextStroke: "6px #000", paintOrder: "stroke fill", opacity: e, transform: `scale(${1.6 - 0.6 * e})`, transformOrigin: "30% 60%", filter: `blur(${(1 - e) * 8}px)` }}>{it.word}</div>
    <div style={{ position: "absolute", left: L, top: 1170, fontFamily: OSW, fontWeight: 700, fontSize: 70, color: WHITE, opacity: k(fr, 26, 38), transform: `translateX(${(1 - k(fr, 26, 38)) * -40}px)` }}>{it.sub}</div>
  </AbsoluteFill>;
};
const Stamp: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const e = k(fr, 12, 18, Easing.bezier(0.3, 0, 0.2, 1)); const shake = fr >= 18 && fr < 23 ? Math.sin(fr * 4) * 7 : 0;
  return <AbsoluteFill style={{ transform: `translateY(${shake}px)` }}>
    <Full src={it.src} dark={0.15} />
    <div style={{ position: "absolute", left: L + 60, top: 520, width: 600, height: 600, borderRadius: 300, border: `16px solid ${AMBER}`, boxShadow: `inset 0 0 0 30px transparent, inset 0 0 0 36px ${AMBER}`, color: AMBER, opacity: e * 0.92, transform: `rotate(-12deg) scale(${1.8 - 0.8 * e})`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: OSW, fontWeight: 700 }}>
      <div style={{ fontSize: 70 }}>{it.l1}</div><div style={{ fontSize: 86 }}>{it.l2}</div><div style={{ fontSize: 56, fontWeight: 400 }}>{it.l3}</div>
    </div>
  </AbsoluteFill>;
};
const Ticker: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const e = k(fr, 6, 20, INOUT);
  return <AbsoluteFill>
    <Full src={it.src} pos="50% 40%" /><Kicker t={it.kicker} />
    <div style={{ position: "absolute", left: 0, top: 1130, width: W, height: 80, background: "#0e0e10", overflow: "hidden", transform: `scaleX(${e})`, transformOrigin: "0 50%" }}>
      <div style={{ position: "absolute", left: 214 + 900 - fr * 7, top: 0, height: 80, display: "flex", alignItems: "center", whiteSpace: "nowrap", fontFamily: INT, fontWeight: 800, fontSize: 34, color: WHITE }}>{it.text + it.text}</div>
      <div style={{ position: "absolute", left: 0, top: 0, width: 190, height: 80, background: acc, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: OSW, fontWeight: 700, fontSize: 48, color: WHITE }}>{it.tag}</div>
    </div>
  </AbsoluteFill>;
};

// ---------- end cards ----------
const Bubble: React.FC<{ y: number; at: number; small?: string }> = ({ y, at, small = "and we'll send it to you" }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const e = k(fr, at, at + 12, BACK); const sw = ((fr - at - 20) % 48) / 48;
  return <div style={{ position: "absolute", left: L, top: y, width: 470, height: 170, opacity: k(fr, at, at + 6), transform: `scale(${e})`, transformOrigin: "10% 100%" }}>
    <div style={{ position: "absolute", inset: 0, borderRadius: 26, background: acc, overflow: "hidden" }}>
      {fr > at + 20 && <div style={{ position: "absolute", top: -40, left: -200 + sw * 900, width: 120, height: 260, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.35), rgba(255,255,255,0))", transform: "rotate(18deg)" }} />}
      <div style={{ position: "absolute", left: 34, top: 28, display: "flex", alignItems: "baseline", gap: 18 }}>
        <span style={{ fontFamily: OSW, fontWeight: 400, fontSize: 56, color: WHITE }}>Comment</span><span style={{ fontFamily: OSW, fontWeight: 700, fontSize: 88, color: WHITE, lineHeight: 1 }}>QUIZ</span></div>
      <div style={{ position: "absolute", left: 34, top: 120, fontFamily: INT, fontWeight: 700, fontSize: 26, color: WHITE }}>{small}</div>
    </div>
    <svg width={80} height={60} style={{ position: "absolute", left: 40, top: 160 }}><polygon points="10,0 70,0 0,50" fill={acc} /></svg>
  </div>;
};
const Brand: React.FC<{ y: number; at: number }> = ({ y, at }) => {
  if (y > -1) return null;   // quiz only on end cards, no newsletter name (Jaco 20 Dec)
  const fr = useCurrentFrame();
  return <div style={{ position: "absolute", left: L, top: y, display: "flex", alignItems: "center", gap: 18, opacity: k(fr, at, at + 12) }}>
    <Img src={staticFile("sun.png")} style={{ width: 74 }} /><div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 38, color: WHITE, letterSpacing: "0.02em" }}>THE MORNING REPLAY</div></div>;
};
const EKick: React.FC<{ t: string }> = ({ t }) => {
  const fr = useCurrentFrame(); const e = k(fr, 2, 14);
  return <div style={{ position: "absolute", left: L, top: T, display: "flex", alignItems: "center", gap: 14, opacity: e }}>
    <div style={{ width: 44 * e, height: 6, background: AMBER }} /><div style={{ fontFamily: INT, fontWeight: 800, fontSize: 26, letterSpacing: "0.08em", color: WHITE }}>{t}</div></div>;
};
const Rise: React.FC<{ t: string; y: number; at: number; size?: number; color?: string }> = ({ t, y, at, size = 84, color = WHITE }) => {
  const fr = useCurrentFrame(); const e = k(fr, at, at + 16);
  return <div style={{ position: "absolute", left: L, top: y, width: R - L, fontFamily: OSW, fontWeight: 700, fontSize: size, lineHeight: 1.12, color, opacity: e, transform: `translateY(${(1 - e) * 30}px)` }}>{t}</div>;
};
const ELocked: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const e = k(fr, 12, 28); const lk = k(fr, 26, 36, BACK); const wob = fr > 36 && fr < 52 ? Math.sin(fr * 1.4) * 8 * (1 - (fr - 36) / 16) : 0;
  return <AbsoluteFill><Full src={it.bg} blur={16} dark={0.7} /><EKick t="DAILY QUIZ" /><Rise t="Today's question" y={320} at={4} />
    <div style={{ position: "absolute", left: L, top: 450, width: R - L, height: 330, background: "#1e1e22", borderRadius: 18, opacity: e, transform: `translateY(${(1 - e) * 40}px)`, overflow: "hidden" }}>
      <div style={{ filter: "blur(11px)", padding: 30 }}>
        <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 52, color: WHITE }}>{it.q}</div>
        {[0, 1].map((i) => <div key={i} style={{ marginTop: 26, height: 70, borderRadius: 14, background: "#3c3c42" }} />)}</div></div>
    <div style={{ position: "absolute", left: (L + R) / 2 - 60, top: 555, width: 120, height: 120, borderRadius: 60, background: acc, transform: `scale(${lk}) rotate(${wob}deg)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width={60} height={70}><path d="M15 32 V22 a15 15 0 0 1 30 0 V32" fill="none" stroke={WHITE} strokeWidth={8} /><rect x={6} y={30} width={48} height={36} rx={6} fill={WHITE} /></svg></div>
    <Bubble y={880} at={40} /><Brand y={1160} at={56} /></AbsoluteFill>;
};
const EScore: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { lite } = useAcc();
  return <AbsoluteFill><Full src={it.bg} blur={16} dark={0.7} /><EKick t="DAILY QUIZ" />
    <Rise t="Think you can beat" y={320} at={4} size={80} /><Rise t="our daily quiz?" y={410} at={10} size={80} color={lite} />
    {[0, 1, 2, 3, 4].map((i) => { const ap = k(fr, 16 + i * 4, 26 + i * 4, BACK); const tick = i < 3 ? k(fr, 34 + i * 8, 42 + i * 8, BACK) : 0;
      return <div key={i} style={{ position: "absolute", left: L + i * 162, top: 560, width: 120, height: 120, borderRadius: 60, border: "6px solid #fff", boxSizing: "border-box", transform: `scale(${ap})` }}>
        <div style={{ position: "absolute", inset: 8, borderRadius: 60, background: AMBER, transform: `scale(${tick})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width={56} height={46}><polyline points="4,24 20,40 52,6" fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" /></svg></div></div>; })}
    <div style={{ position: "absolute", left: L, top: 712, fontFamily: INT, fontWeight: 700, fontSize: 32, color: "#ddd", opacity: k(fr, 60, 70) }}>5 questions. Can you get all 5?</div>
    <Bubble y={860} at={66} /><Brand y={1150} at={80} /></AbsoluteFill>;
};
const ETF: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const hv = fr < 30 ? -1 : Math.floor((fr - 30) / 14) % 2; const bw = (R - L) / 2 - 20;
  return <AbsoluteFill><Full src={it.bg} blur={16} dark={0.7} /><EKick t="TRUE OR FALSE" /><Rise t={it.claim} y={330} at={4} />
    {["TRUE", "FALSE"].map((t, i) => { const e = k(fr, 14 + i * 5, 28 + i * 5); const x = L + i * (bw + 40);
      return <div key={i} style={{ position: "absolute", left: x, top: 580, width: bw, height: 120, borderRadius: 22, border: `4px solid ${hv === i ? acc : "#fff"}`, background: hv === i ? acc : "transparent", boxSizing: "border-box", opacity: e, transform: `translateY(${(1 - e) * 30}px)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: OSW, fontWeight: 700, fontSize: 60, color: WHITE }}>{t}</div>; })}
    <Bubble y={790} at={44} small="for the answer and today's quiz" /><Brand y={1080} at={58} /></AbsoluteFill>;
};
const EYear: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const e = k(fr, 2, 18);
  return <AbsoluteFill><Full src={it.bg} blur={16} dark={0.72} /><EKick t="GUESS THE YEAR" />
    <div style={{ position: "absolute", left: L, top: 320, width: R - L, height: 420, overflow: "hidden", opacity: e, boxShadow: Shadow }}><Media src={it.src} style={{ transform: `scale(${1.08 - 0.08 * e})` }} /></div>
    {(it.digits + "??").split("").map((c: string, i: number) => { const d = k(fr, 16 + i * 5, 26 + i * 5, BACK); const q = c === "?";
      const spin = q && fr < 56 ? String(Math.floor(fr / 2 + i * 3) % 10) : c;
      return <div key={i} style={{ position: "absolute", left: L + i * 150, top: 780, width: 130, height: 170, borderRadius: 16, background: q ? acc : "#1e1e22", transform: `translateY(${(1 - d) * -60}px)`, opacity: d, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: OSW, fontWeight: 700, fontSize: 120, color: WHITE }}>{spin}</div>; })}
    <Bubble y={1010} at={58} small="for the answer and today's quiz" /><Brand y={1290} at={70} /></AbsoluteFill>;
};
const EWho: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const { acc } = useAcc(); const e = k(fr, 4, 22, BACK); const cx = (L + R) / 2;
  return <AbsoluteFill><Full src={it.bg} blur={16} dark={0.72} /><EKick t="WHO IS THIS?" />
    <div style={{ position: "absolute", left: cx - 210, top: 320, width: 420, height: 520, borderRadius: "50%", overflow: "hidden", border: `8px solid ${acc}`, transform: `scale(${e})` }}>
      <Media src={it.src} pos="50% 15%" filter={`${GRAY} brightness(${0.08 + 0.1 * Math.max(0, Math.sin(fr / 10))})`} /></div>
    <div style={{ position: "absolute", left: cx - 100, width: 200, top: 470, textAlign: "center", fontFamily: OSW, fontWeight: 700, fontSize: 200, lineHeight: 1, color: acc, transform: `scale(${k(fr, 18, 30, BACK)})` }}>?</div>
    <div style={{ position: "absolute", left: L, top: 880, fontFamily: INT, fontWeight: 800, fontSize: 36, color: WHITE }}>{it.hint.slice(0, Math.max(0, Math.floor((fr - 30) * 1.4)))}</div>
    <Bubble y={960} at={62} /><Brand y={1240} at={74} /></AbsoluteFill>;
};
const EWeek: React.FC<{ it: any }> = ({ it }) => {
  // the lit day comes from the post date, so this card can never show the wrong day
  const fr = useCurrentFrame(); const { acc } = useAcc(); const dt = new Date(it.date + "T12:00:00Z"); const today = (dt.getUTCDay() + 6) % 7;
  const lab = dt.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return <AbsoluteFill><Full src={it.bg} blur={16} dark={0.7} /><EKick t="DAILY QUIZ" />
    <Rise t="A new quiz" y={320} at={4} size={90} /><Rise t="every morning." y={420} at={10} size={90} />
    {"MTWTFSS".split("").map((c, i) => { const e = k(fr, 18 + i * 3, 28 + i * 3, BACK); const on = i === today; const lit = on ? k(fr, 44, 52) : 0;
      return <div key={i} style={{ position: "absolute", left: L + i * 118, top: 580, width: 100, height: 120, borderRadius: 14, background: lit ? acc : "#26262a", transform: `scale(${e * (1 + 0.12 * lit)})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: OSW, fontWeight: 700, fontSize: 52, color: WHITE }}>{c}</div>; })}
    <div style={{ position: "absolute", left: L, top: 724, fontFamily: INT, fontWeight: 800, fontSize: 28, color: AMBER, opacity: k(fr, 50, 60) }}>Today: {lab}</div>
    <Bubble y={810} at={58} /><Brand y={1100} at={70} /></AbsoluteFill>;
};
const EClean: React.FC<{ it: any }> = ({ it }) =>
  <AbsoluteFill><Full src={it.src} pos="50% 35%" push={0.03} /><Shade from={700} to={1250} a={0.88} />
    <Rise t="Want more like this?" y={880} at={8} size={70} /><Bubble y={990} at={22} small="for today's daily quiz" /><Brand y={1280} at={36} /></AbsoluteFill>;
const EOdd: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const w = (R - L - 20) / 2, h = 300;
  return <AbsoluteFill><Full src={it.bg} blur={16} dark={0.72} /><EKick t="ODD ONE OUT" />
    {it.p.map(([src, cy]: any, i: number) => <Frame key={i} src={src} pos={`50% ${cy * 100}%`} x={L + (i % 2) * (w + 20)} y={320 + Math.floor(i / 2) * (h + 20)} w={w} h={h} e={k(fr, 4 + i * 6, 20 + i * 6, BACK)} dy={0} />)}
    <div style={{ position: "absolute", left: L, top: 960, fontFamily: INT, fontWeight: 800, fontSize: 34, color: WHITE, opacity: k(fr, 30, 42) }}>{it.line}</div>
    <Bubble y={1030} at={46} small="to find out" /><Brand y={1310} at={60} /></AbsoluteFill>;
};

const MAP: Record<string, React.FC<{ it: any }>> = {
  versus: Versus, stack: Stack, dateline: Dateline, clipping: Clipping, spotlight: Spotlight, quote: Quote, prints: Prints, yearline: YearLine, chapter: Chapter,
  route: Route, zoom: Zoom, split: Split, film: Film, cast: Cast, marker: Marker, oneword: OneWord, stamp: Stamp, ticker: Ticker,
  e_locked: ELocked, e_score: EScore, e_tf: ETF, e_year: EYear, e_who: EWho, e_week: EWeek, e_clean: EClean, e_odd: EOdd,
};

// ---------- footage (r5 archive look) ----------
const XF = 7; // crossfade frames between shots and into/out of templates
const LOOK = tl.look ?? "grayscale(1) contrast(1.1) brightness(1.02)";
const Shot: React.FC<{ s: any; fadeIn: boolean }> = ({ s, fadeIn }) => {
  const fr = useCurrentFrame(); const D = f(s.b - s.a) + XF;
  const t = interpolate(fr, [0, D], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const mv = s.mv ?? "push";
  const pan = mv === "left" || mv === "right";
  const sc0 = (s.zoom ?? 1) * (mv === "pull" ? 1 + (s.k ?? 0.08) * (1 - t) : mv === "hold" ? 1 : 1 + (s.k ?? 0.08) * t);
  const sc = pan ? Math.max(sc0, 1.08) : sc0;
  const dx = mv === "left" ? 30 - 60 * t : mv === "right" ? -30 + 60 * t : 0;
  const op = fadeIn ? interpolate(fr, [0, XF], [0, 1], clamp) : 1;
  const st: any = { position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: s.pos ?? "50% 50%", transformOrigin: s.o ?? "50% 45%", transform: `translateX(${dx}px) scale(${sc})`, filter: LOOK };
  const src = staticFile(s.src);
  const media = (x: any) => s.kind === "clip" ? <OffthreadVideo src={src} startFrom={0} muted style={x} /> : <Img src={src} style={x} />;
  if (s.fit === "top" || s.fit === "frame") {
    const fw = s.w ?? 1080, fh = s.h ?? 900, fx = s.x ?? (1080 - fw) / 2, fy = s.y ?? 300;
    const bs = 1 + 0.04 * t;
    return <AbsoluteFill style={{ background: INK, opacity: op, overflow: "hidden" }}>
      {s.bg ? <Img src={staticFile(s.bg)} style={{ ...st, filter: "grayscale(1) blur(30px) brightness(.4)", transform: "scale(1.2)" }} /> : media({ ...st, filter: "grayscale(1) blur(34px) brightness(.36)", transform: "scale(1.25)" })}
      <div style={{ position: "absolute", left: fx, top: fy, width: fw, height: fh, overflow: "hidden", boxShadow: "0 24px 70px rgba(0,0,0,.6)", transform: `scale(${bs})`, border: s.fit === "frame" ? "14px solid #F4F0E6" : undefined, boxSizing: "border-box" }}>
        {media({ ...st, transform: `translateX(${dx * 0.5}px) scale(${1 + (sc - 1) * 0.6})` })}
      </div>
    </AbsoluteFill>;
  }
  return <AbsoluteFill style={{ background: INK, overflow: "hidden", opacity: op }}>{media(st)}</AbsoluteFill>;
};
const Vignette: React.FC = () => <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.42) 100%), linear-gradient(rgba(0,0,0,.28), rgba(0,0,0,0) 18%, rgba(0,0,0,0) 58%, rgba(0,0,0,.42))" }} />;

// a template segment, crossfaded over the footage (no dip to black)
const Seg: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const C = MAP[it.t]; const D = f(it.t1 - it.t0) + XF;
  const op = Math.min(interpolate(fr, [0, XF], [0, 1], clamp), interpolate(fr, [D - XF, D], [1, 0], clamp));
  return <AbsoluteFill style={{ opacity: op }}><C it={it} /></AbsoluteFill>;
};
const EndCard: React.FC<{ it: any }> = ({ it }) => {
  const fr = useCurrentFrame(); const C = MAP[it.t];
  return <AbsoluteFill style={{ opacity: interpolate(fr, [0, XF + 2], [0, 1], clamp) }}><C it={it} /></AbsoluteFill>;
};
// dark-pill label on footage (Kicker or Chip look), fades out at its end
const Lab: React.FC<{ g: any }> = ({ g }) => {
  const fr = useCurrentFrame(); const D = f(g.b - g.a); const out = interpolate(fr, [D - 8, D], [1, 0], clamp);
  return <AbsoluteFill style={{ opacity: out }}>{g.kind === "kicker" ? <Kicker t={g.t} at={3} /> : <Chip t={g.t} x={g.x ?? L} y={g.y ?? 1150} at={3} />}</AbsoluteFill>;
};

// ---------- captions: Inter 800 52 px, white + black stroke, current word amber ----------
const words = tl.words as { w: string; s: number; e: number }[];
const segs = (tl.segs ?? []) as any[];
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS; const { acc } = useAcc();
  if (tl.endcard && t >= tl.endcard.a) return null;
  const sg = segs.find((x) => t >= x.t0 && t < x.t1);
  if (sg && sg.nocap) return null;
  const groups: { w: string; s: number; e: number }[][] = []; let cur: any[] = [];
  words.forEach((w) => { cur.push(w); const len = cur.map((x) => x.w).join(" ").length; if (/[.,!?:]$/.test(w.w) && len > 12 || len > 26) { groups.push(cur); cur = []; } });
  if (cur.length) groups.push(cur);
  const gi = groups.findIndex((g, i) => t >= g[0].s - 0.06 && t < Math.min(groups[i + 1]?.[0].s ?? 1e9, g[g.length - 1].e + 0.4));
  if (gi < 0) return null; const g = groups[gi];
  const lite = sg && sg.lite;
  const hiC = lite ? acc : AMBER, base = lite ? INK : WHITE;
  return <div style={{ position: "absolute", left: 70, right: 180, top: sg?.capY ?? 1300, textAlign: "center", fontFamily: INT, fontWeight: 800, fontSize: 52, lineHeight: 1.18, color: base, ...(lite ? {} : { WebkitTextStroke: "9px #000", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,.6)" }) }}>
    {g.map((w, k) => <span key={k} style={{ color: t >= w.s - 0.03 && t < w.e + 0.08 ? hiC : base }}>{w.w}{k < g.length - 1 ? " " : ""}</span>)}
  </div>;
};

const Reel: React.FC = () => {
  const shots = tl.shots as any[];
  return <Ctx.Provider value={{ acc: tl.accent, lite: tl.lite }}><AbsoluteFill style={{ background: INK }}>
    {shots.map((s, i) => { const st = i ? f(s.a) - XF : 0; return <Sequence key={i} from={st} durationInFrames={Math.max(1, f(s.b) - st + (i < shots.length - 1 ? XF : 0))}><Shot s={s} fadeIn={i > 0} /></Sequence>; })}
    <Vignette />
    {((tl.chips ?? []) as any[]).map((g, i) => <Sequence key={`l${i}`} from={f(g.a)} durationInFrames={f(g.b) - f(g.a)}><Lab g={g} /></Sequence>)}
    {segs.map((it, i) => <Sequence key={`s${i}`} from={f(it.t0) - XF} durationInFrames={f(it.t1) - f(it.t0) + XF}><Seg it={it} /></Sequence>)}
    {tl.endcard && <Sequence from={f(tl.endcard.a) - XF}><EndCard it={tl.endcard} /></Sequence>}
    <Captions />
    <AbsoluteFill style={{ pointerEvents: "none", opacity: 0.06, backgroundImage: `url(${staticFile("grain.png")})`, mixBlendMode: "overlay" }} />
  </AbsoluteFill></Ctx.Provider>;
};

registerRoot(() => <>
  <Composition id="Short" component={Reel} durationInFrames={f(tl.end)} fps={FPS} width={W} height={H} />
</>);
