import React from "react";
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, Easing,
  continueRender, delayRender, registerRoot, Composition,
} from "remotion";
import TL from "./timeline.json";

// Numbers / "X years ago today" Short kit (19 Dec 2026). Morning Replay palette, Oswald + Inter.
// timeline.json: end, accent, chName, kicker, words[{w,s,e}], shots[] (footage base), cards[] (branded screens),
// tags[] (name/year label on footage), stats[] (branded stat chip on footage), pillFrom (header pill on footage after this time), endq {a,q,opts[]}
const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const tl = TL as any;
const INK = "#15171C", PAPER = "#FAF6EE", AMBER = "#E8A33D", SLATE = "#262931", RULE = "#E2D9C6", GREY = "#5A5850", MIST = "#9E988A";
const ACC = tl.accent ?? "#1F4E8C";
const OSW = "Oswald, 'Arial Narrow', sans-serif", INT = "Inter, Helvetica, Arial, sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1);      // ease-out expo-ish
const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
const hf = delayRender("fonts");
Promise.all([
  new FontFace("Oswald", `url(${staticFile("Oswald.ttf")})`, { weight: "200 700" }).load(),
  new FontFace("Inter", `url(${staticFile("Inter.woff2")})`, { weight: "100 900" }).load(),
]).then((fs) => { fs.forEach((x) => (document.fonts as any).add(x)); continueRender(hf); });

const words = tl.words as { w: string; s: number; e: number }[];
const END = tl.end as number;
const cards = (tl.cards ?? []) as any[];
const bgOf = (c: any) => c.bg === "ink" ? INK : c.bg === "acc" ? ACC : PAPER;
const dark = (c: any) => c.bg === "ink" || c.bg === "acc";
const fmt = (v: number, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const k01 = (fr: number, a: number, b: number, e = OUT) => interpolate(fr, [a, b], [0, 1], { ...clamp, easing: e });

const Rewind: React.FC<{ s?: number; c?: string }> = ({ s = 30, c = AMBER }) =>
  <svg width={s * 1.3} height={s} viewBox="0 0 26 20" style={{ display: "block" }}>
    <path d="M12 0 L12 20 L0 10 Z" fill={c} /><path d="M26 0 L26 20 L14 10 Z" fill={c} />
  </svg>;

// ---------- footage ----------
const Shot: React.FC<{ s: any }> = ({ s }) => {
  const fr = useCurrentFrame(); const D = f(s.b - s.a);
  const t = interpolate(fr, [0, D], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const mv = s.mv ?? "push";
  const sc = (s.zoom ?? 1) * (mv === "pull" ? 1.12 - 0.1 * t : mv === "hold" ? 1 : 1 + (s.k ?? 0.08) * t);
  const dx = mv === "left" ? 24 - 48 * t : mv === "right" ? -24 + 48 * t : 0;
  const fin = s.fade ? interpolate(fr, [0, 8], [0, 1], clamp) : 1;
  const style: any = { position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: s.pos ?? "50% 50%", transformOrigin: s.o ?? "50% 45%", transform: `translateX(${dx}px) scale(${sc})`, filter: s.filter ?? "grayscale(1) contrast(1.08) brightness(1.02)" };
  const src = staticFile(s.src);
  const media = (st: any) => s.kind === "clip"
    ? <OffthreadVideo src={src} startFrom={f(s.from ?? 0)} muted playbackRate={s.rate ?? 1} style={st} />
    : <Img src={src} style={st} />;
  if (s.fit === "top") {   // 4:3 or wide picture at full width in the upper part, blurred copy fills the frame
    const h = s.h ?? 900, y = s.y ?? 230;
    return <AbsoluteFill style={{ background: INK, opacity: fin }}>
      {media({ ...style, filter: "grayscale(1) blur(34px) brightness(.38)", transform: "scale(1.2)" })}
      <div style={{ position: "absolute", left: 0, top: y, width: 1080, height: h, overflow: "hidden", boxShadow: "0 20px 60px rgba(0,0,0,.55)" }}>
        {media(style)}
      </div>
    </AbsoluteFill>;
  }
  return <AbsoluteFill style={{ background: INK, overflow: "hidden", opacity: fin }}>{media(style)}</AbsoluteFill>;
};

// ---------- branded screens ----------
const Header: React.FC<{ c: any; k: number }> = ({ c, k }) => {
  const d = dark(c);
  return <div style={{ position: "absolute", left: 72, right: 72, top: 196, display: "flex", alignItems: "center", justifyContent: "space-between", opacity: k, transform: `translateY(${(1 - k) * -14}px)` }}>
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <Rewind s={26} />
      <div style={{ fontFamily: INT, fontWeight: 800, fontSize: 28, letterSpacing: "0.16em", color: d ? "#fff" : INK }}>{tl.kicker}</div>
    </div>
    <div style={{ fontFamily: INT, fontWeight: 700, fontSize: 22, letterSpacing: "0.12em", color: d ? "rgba(255,255,255,.6)" : GREY }}>{tl.chName}</div>
  </div>;
};

const Box: React.FC<{ m: any; fr: number; y: number; h: number }> = ({ m, fr, y, h }) => {
  const k = k01(fr, 2, 20);
  const st: any = { position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: m.pos ?? "50% 40%", filter: "grayscale(1) contrast(1.06)", transform: `scale(${1.08 - 0.08 * k + 0.0006 * fr})` };
  return <div style={{ position: "absolute", left: 72, top: y, width: 936, height: h, borderRadius: 28, overflow: "hidden", opacity: k, transform: `translateY(${(1 - k) * 40}px)`, boxShadow: "0 18px 50px rgba(0,0,0,.28)" }}>
    {m.kind === "clip" ? <OffthreadVideo src={staticFile(m.src)} startFrom={f(m.from ?? 0)} muted style={st} /> : <Img src={staticFile(m.src)} style={st} />}
    {m.cap && <div style={{ position: "absolute", left: 22, bottom: 18, fontFamily: INT, fontWeight: 600, fontSize: 24, color: "#fff", textShadow: "0 1px 6px rgba(0,0,0,.9)" }}>{m.cap}</div>}
  </div>;
};

const Label: React.FC<{ t: string; c: any; fr: number; at: number; y: number; size?: number; w?: number; color?: string }> = ({ t, c, fr, at, y, size = 50, w = 900, color }) => {
  const k = k01(fr, at, at + 14);
  return <div style={{ position: "absolute", left: 72, top: y, width: w, fontFamily: INT, fontWeight: 700, fontSize: size, lineHeight: 1.15, color: color ?? (dark(c) ? "#fff" : INK), opacity: k, transform: `translateY(${(1 - k) * 26}px)` }}>{t}</div>;
};

const Title: React.FC<{ c: any; fr: number }> = ({ c, fr }) => {
  const lines: string[] = c.lines;
  return <>
    {lines.map((l, i) => { const k = k01(fr, 4 + i * 5, 22 + i * 5);
      return <div key={i} style={{ position: "absolute", left: 66, top: (c.y ?? 430) + i * 150, overflow: "hidden", height: 160 }}>
        <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 150, lineHeight: 1.0, textTransform: "uppercase", color: i === (c.hi ?? lines.length - 1) ? (c.bg === "acc" ? INK : ACC) : (dark(c) ? "#fff" : INK), transform: `translateY(${(1 - k) * 165}px)` }}>{l}</div>
      </div>; })}
    <div style={{ position: "absolute", left: 72, top: (c.y ?? 430) + lines.length * 150 + 34, height: 8, width: 260 * k01(fr, 16, 36), background: AMBER, borderRadius: 4 }} />
    {c.sub && <Label t={c.sub} c={c} fr={fr} at={22} y={(c.y ?? 430) + lines.length * 150 + 74} size={46} color={dark(c) ? "rgba(255,255,255,.78)" : GREY} />}
  </>;
};

const Counter: React.FC<{ c: any; fr: number }> = ({ c, fr }) => {
  const dur = c.count ?? 30; const k = k01(fr, 3, 3 + dur, Easing.bezier(0.22, 1, 0.36, 1));
  const v = (c.from ?? 0) + (c.value - (c.from ?? 0)) * k;
  const y0 = c.box ? 300 + (c.boxH ?? 430) + 50 : (c.y ?? 520);
  const sz = c.size ?? 230;
  const pop = 1 + 0.04 * Math.sin(Math.PI * k01(fr, 3 + dur - 4, 3 + dur + 8, Easing.linear));
  return <>
    {c.box && <Box m={c.box} fr={fr} y={300} h={c.boxH ?? 430} />}
    {c.over && <Label t={c.over} c={c} fr={fr} at={2} y={y0 - 64} size={34} color={dark(c) ? "rgba(255,255,255,.7)" : GREY} />}
    <div style={{ position: "absolute", left: 60, top: y0, fontFamily: OSW, fontWeight: 700, fontSize: sz, lineHeight: 1, color: c.numColor ?? (c.bg === "acc" ? "#fff" : ACC), opacity: k01(fr, 0, 6), transform: `scale(${pop})`, transformOrigin: "0% 60%", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
      {c.prefix ?? ""}{fmt(v, c.dec ?? 0)}<span style={{ fontSize: sz * 0.42, marginLeft: 14 }}>{c.suffix ?? ""}</span>
    </div>
    <Label t={c.label} c={c} fr={fr} at={dur * 0.55} y={y0 + sz * 1.08} size={c.labelSize ?? 52} />
    {c.note && <Label t={c.note} c={c} fr={fr} at={dur * 0.55 + 14} y={y0 + sz * 1.08 + (c.noteGap ?? 140)} size={38} color={dark(c) ? "rgba(255,255,255,.7)" : GREY} />}
  </>;
};

const Route: React.FC<{ c: any; fr: number }> = ({ c, fr }) => {
  const k = k01(fr, 8, 44, INOUT);
  const x0 = 140, x1 = 940, y = c.y ?? 700;
  const d = `M ${x0} ${y} C ${x0 + 220} ${y - 230}, ${x1 - 220} ${y - 230}, ${x1} ${y}`;
  // point on cubic for the moving dot
  const P = (t: number) => { const u = 1 - t; const px = [x0, x0 + 220, x1 - 220, x1], py = [y, y - 230, y - 230, y];
    return [u*u*u*px[0] + 3*u*u*t*px[1] + 3*u*t*t*px[2] + t*t*t*px[3], u*u*u*py[0] + 3*u*u*t*py[1] + 3*u*t*t*py[2] + t*t*t*py[3]]; };
  const [mx, my] = P(k); const dk = dark(c);
  return <>
    {c.over && <Label t={c.over} c={c} fr={fr} at={0} y={330} size={c.overSize ?? 56} />}
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <path d={d} fill="none" stroke={dk ? SLATE : RULE} strokeWidth={12} strokeLinecap="round" />
      <path d={d} fill="none" stroke={ACC} strokeWidth={12} strokeLinecap="round" pathLength={1} strokeDasharray={`${k} 1`} />
      <circle cx={x0} cy={y} r={20} fill={dk ? "#fff" : INK} />
      <circle cx={x1} cy={y} r={20 * k01(fr, 40, 50)} fill={dk ? "#fff" : INK} />
      <circle cx={mx} cy={my} r={16} fill={AMBER} opacity={k < 1 ? 1 : 0} />
    </svg>
    <div style={{ position: "absolute", left: x0 - 60, top: y + 40, fontFamily: INT, fontWeight: 800, fontSize: 34, letterSpacing: "0.06em", color: dk ? "#fff" : INK, opacity: k01(fr, 4, 14) }}>{c.from}</div>
    <div style={{ position: "absolute", right: 1080 - x1 - 60, top: y + 40, fontFamily: INT, fontWeight: 800, fontSize: 34, letterSpacing: "0.06em", textAlign: "right", color: dk ? "#fff" : INK, opacity: k01(fr, 40, 50) }}>{c.to}</div>
    {c.big && <div style={{ position: "absolute", left: 66, top: y + 130, fontFamily: OSW, fontWeight: 700, fontSize: 170, lineHeight: 1, color: ACC, opacity: k01(fr, 30, 42), transform: `translateY(${(1 - k01(fr, 30, 46)) * 30}px)` }}>{c.big}</div>}
    {c.label && <Label t={c.label} c={c} fr={fr} at={36} y={y + 320} size={46} />}
  </>;
};

const Dots: React.FC<{ c: any; fr: number }> = ({ c, fr }) => {
  const n = c.n, hit = c.k, cols = c.cols ?? 8, sz = 84, gap = 30, x0 = 72, y0 = c.y ?? 330;
  const lit = Math.floor(interpolate(fr, [c.litAt ?? 24, (c.litAt ?? 24) + (c.litDur ?? 30)], [0, hit], clamp));
  const shown = c.mode === "out" ? n - lit : lit;
  return <>
    {Array.from({ length: n }).map((_, i) => {
      const r = Math.floor(i / cols), q = i % cols; const a = k01(fr, i * 0.5, i * 0.5 + 10);
      const on = c.mode === "out" ? i < n - lit : i < lit;
      return <div key={i} style={{ position: "absolute", left: x0 + q * (sz + gap) + sz / 2, top: y0 + r * (sz + gap) + sz / 2, width: sz, height: sz, marginLeft: -sz / 2, marginTop: -sz / 2, borderRadius: sz, background: on ? ACC : (dark(c) ? SLATE : RULE), transform: `scale(${a})` }} />;
    })}
    <div style={{ position: "absolute", left: 66, top: y0 + Math.ceil(n / cols) * (sz + gap) + 30, fontFamily: OSW, fontWeight: 700, fontSize: 190, lineHeight: 1, color: dark(c) ? "#fff" : INK, fontVariantNumeric: "tabular-nums" }}>
      <span style={{ color: ACC }}>{c.mode === "out" ? shown : lit}</span><span style={{ fontSize: 90, color: dark(c) ? MIST : GREY }}> / {n}</span>
    </div>
    <Label t={c.label} c={c} fr={fr} at={(c.litAt ?? 24) + 10} y={y0 + Math.ceil(n / cols) * (sz + gap) + 250} size={50} />
  </>;
};

const List: React.FC<{ c: any; fr: number }> = ({ c, fr }) => {
  const items: any[] = c.items;
  return <>{items.map((it, i) => {
    const at = it.at !== undefined ? f(it.at) : 6 + i * 22; const k = k01(fr, at, at + 14);
    const strike = it.x ? k01(fr, at + 8, at + 20, INOUT) : 0;
    const y = (c.y ?? 430) + i * 220;
    return <div key={i} style={{ position: "absolute", left: 72, top: y, opacity: k, transform: `translateX(${(1 - k) * -60}px)` }}>
      <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 150, lineHeight: 1, textTransform: "uppercase", color: it.hi ? ACC : (dark(c) ? "#fff" : INK) }}>{it.t}</div>
      {it.x && <div style={{ position: "absolute", left: -8, top: 86, height: 16, width: `calc(${strike * 100}% + 16px)`, background: AMBER, borderRadius: 8 }} />}
    </div>; })}</>;
};

const Clock: React.FC<{ c: any; fr: number }> = ({ c, fr }) => {
  const hrs = c.hours, per = c.per ?? 24; const k = k01(fr, 6, 6 + (c.dur ?? 60), INOUT); const h = hrs * k;
  const cx = 540, cy = c.cy ?? 690, R = 300; const laps = Math.floor(h / per); const rem = (h % per) / per;
  const arc = (r: number, p: number) => { if (p <= 0) return ""; if (p >= 0.9999) p = 0.9999; const a = 2 * Math.PI * p - Math.PI / 2; const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    return `M ${cx} ${cy - r} A ${r} ${r} 0 ${p > 0.5 ? 1 : 0} 1 ${x} ${y}`; };
  const dk = dark(c);
  return <>
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke={dk ? SLATE : RULE} strokeWidth={46} />
      {Array.from({ length: 24 }).map((_, i) => { const a = (i / 24) * 2 * Math.PI - Math.PI / 2; const r1 = R - 52, r2 = R - (i % 6 === 0 ? 92 : 70);
        return <line key={i} x1={cx + r1 * Math.cos(a)} y1={cy + r1 * Math.sin(a)} x2={cx + r2 * Math.cos(a)} y2={cy + r2 * Math.sin(a)} stroke={dk ? MIST : GREY} strokeWidth={i % 6 === 0 ? 6 : 3} strokeLinecap="round" />; })}
      {laps >= 1 && <circle cx={cx} cy={cy} r={R} fill="none" stroke={ACC} strokeWidth={46} />}
      <path d={arc(laps >= 1 ? R - 0.01 : R, laps >= 1 ? 0 : rem)} fill="none" stroke={ACC} strokeWidth={46} strokeLinecap="round" />
      {laps >= 1 && <path d={arc(R + 0.01, rem)} fill="none" stroke={AMBER} strokeWidth={46} strokeLinecap="round" />}
    </svg>
    <div style={{ position: "absolute", left: 0, width: 1080, top: cy - 120, textAlign: "center", fontFamily: OSW, fontWeight: 700, fontSize: 190, lineHeight: 1, color: dk ? "#fff" : INK, fontVariantNumeric: "tabular-nums" }}>{fmt(h, c.dec ?? 0)}</div>
    <div style={{ position: "absolute", left: 0, width: 1080, top: cy + 80, textAlign: "center", fontFamily: INT, fontWeight: 800, fontSize: 34, letterSpacing: "0.16em", color: dk ? MIST : GREY }}>{c.unit ?? "HOURS"}</div>
    <Label t={c.label} c={c} fr={fr} at={20} y={cy + R + 70} size={50} />
  </>;
};

const Bars: React.FC<{ c: any; fr: number }> = ({ c, fr }) => {
  const rows: any[] = c.rows; const mx = Math.max(...rows.map((r) => r.v));
  return <>{rows.map((r, i) => { const y = (c.y ?? 420) + i * 250; const k = k01(fr, 8 + i * 12, 40 + i * 12, Easing.bezier(0.22, 1, 0.36, 1));
    return <div key={i}>
      <div style={{ position: "absolute", left: 72, top: y, fontFamily: INT, fontWeight: 800, fontSize: 32, letterSpacing: "0.12em", color: dark(c) ? MIST : GREY, opacity: k01(fr, 4 + i * 12, 14 + i * 12) }}>{r.label}</div>
      <div style={{ position: "absolute", left: 72, top: y + 52, height: 74, borderRadius: 16, width: Math.max(30, 936 * (r.v / mx) * k), background: r.hi ? ACC : (dark(c) ? SLATE : RULE) }} />
      <div style={{ position: "absolute", left: 72, top: y + 140, fontFamily: OSW, fontWeight: 700, fontSize: 76, lineHeight: 1, color: dark(c) ? "#fff" : INK, opacity: k01(fr, 22 + i * 12, 32 + i * 12) }}>{r.t}</div>
    </div>; })}
    {c.label && <Label t={c.label} c={c} fr={fr} at={50} y={(c.y ?? 420) + rows.length * 250 + 20} size={48} />}
  </>;
};

const Big: React.FC<{ c: any; fr: number }> = ({ c, fr }) => {
  const k = k01(fr, 2, 16, Easing.bezier(0.34, 1.56, 0.64, 1));
  return <>
    {c.over && <Label t={c.over} c={c} fr={fr} at={0} y={c.overY ?? 380} size={54} />}
    <div style={{ position: "absolute", left: 50, top: c.y ?? 560, fontFamily: OSW, fontWeight: 700, fontSize: c.size ?? 420, lineHeight: 1, color: c.numColor ?? (c.bg === "acc" ? "#fff" : ACC), transform: `scale(${0.6 + 0.4 * k})`, transformOrigin: "10% 60%", opacity: k01(fr, 2, 8) }}>{c.big}</div>
    <Label t={c.label} c={c} fr={fr} at={12} y={(c.y ?? 560) + (c.size ?? 420) * 1.02} size={52} />
  </>;
};

const Content: React.FC<{ c: any; fr: number }> = ({ c, fr }) =>
  c.type === "title" ? <Title c={c} fr={fr} /> : c.type === "counter" ? <Counter c={c} fr={fr} /> : c.type === "route" ? <Route c={c} fr={fr} />
  : c.type === "dots" ? <Dots c={c} fr={fr} /> : c.type === "list" ? <List c={c} fr={fr} /> : c.type === "clock" ? <Clock c={c} fr={fr} />
  : c.type === "bars" ? <Bars c={c} fr={fr} /> : <Big c={c} fr={fr} />;

// one branded screen; neighbours decide the transition: footage <-> card = whole panel slides up; card <-> card = content swaps on a held panel
const TR = 11;
const Card: React.FC<{ c: any; i: number }> = ({ c, i }) => {
  const fr = useCurrentFrame(); const D = f(c.b) - f(c.a);
  const prev = cards[i - 1], next = cards[i + 1];
  const joinPrev = prev && Math.abs(prev.b - c.a) < 0.05, joinNext = next && Math.abs(next.a - c.b) < 0.05;
  const pin = joinPrev ? 0 : 1 - k01(fr, 0, TR, Easing.bezier(0.22, 1, 0.36, 1));
  const toEnd = tl.endq && Math.abs(tl.endq.a - c.b) < 0.05;
  const pout = joinNext || toEnd ? 0 : k01(fr, D - TR + 2, D + 2, Easing.bezier(0.64, 0, 0.78, 0));
  const y = pin * 1920 - pout * 1920;
  const cin = joinPrev ? k01(fr, 0, 10) : 1, cout = joinNext ? 1 - k01(fr, D - 7, D) : 1;
  const bgFrom = joinPrev ? bgOf(prev) : bgOf(c);
  const bgk = joinPrev ? k01(fr, 0, 10, INOUT) : 1;
  const mix = (a: string, b: string, t: number) => { const p = (h: string) => [1, 3, 5].map((j) => parseInt(h.slice(j, j + 2), 16)); const A = p(a), B = p(b);
    return `rgb(${A.map((x, j) => Math.round(x + (B[j] - x) * t)).join(",")})`; };
  const hk = joinPrev && prev ? 1 : k01(fr, 6, 18);
  return <AbsoluteFill style={{ transform: `translateY(${y}px)`, background: mix(bgFrom, bgOf(c), bgk), boxShadow: "0 -30px 80px rgba(0,0,0,.45)" }}>
    {c.bg === "paper" || !c.bg ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 30%, rgba(255,255,255,.5), rgba(0,0,0,0) 70%)" }} /> : null}
    <Header c={c} k={hk} />
    <AbsoluteFill style={{ opacity: cin * cout, transform: `translateY(${(1 - cin) * 40 - (1 - cout) * 40}px)` }}>
      <Content c={c} fr={fr} />
    </AbsoluteFill>
  </AbsoluteFill>;
};

// ---------- overlays on footage ----------
const inCard = (t: number) => cards.some((c) => t >= c.a && t < c.b);
const Pill: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t < (tl.pillFrom ?? 0) || inCard(t)) return null;
  const k = Math.min(1, (t - (tl.pillFrom ?? 0)) * 4);
  return <div style={{ position: "absolute", left: 60, top: 186, display: "flex", alignItems: "center", gap: 12, padding: "12px 20px 12px 16px", borderRadius: 40, background: "rgba(21,23,28,.82)", opacity: k }}>
    <Rewind s={22} /><div style={{ fontFamily: INT, fontWeight: 800, fontSize: 24, letterSpacing: "0.16em", color: "#fff" }}>{tl.kicker}</div>
  </div>;
};
const Tag: React.FC<{ g: any }> = ({ g }) => {
  const fr = useCurrentFrame(); const D = f(g.b - g.a); const k = k01(fr, 3, 15) * (1 - k01(fr, D - 8, D));
  return <div style={{ position: "absolute", left: 72, top: g.y ?? 1150, opacity: k, transform: `translateY(${(1 - k) * 12}px)` }}>
    <div style={{ fontFamily: INT, fontWeight: 800, fontSize: 34, color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,.9)" }}>{g.t}</div>
    {g.s && <div style={{ fontFamily: INT, fontWeight: 500, fontSize: 28, color: "rgba(255,255,255,.85)", textShadow: "0 2px 10px rgba(0,0,0,.9)", marginTop: 4 }}>{g.s}</div>}
  </div>;
};
const Stat: React.FC<{ g: any }> = ({ g }) => {
  const fr = useCurrentFrame(); const D = f(g.b - g.a); const k = k01(fr, 2, 16) * (1 - k01(fr, D - 8, D));
  const v = g.value !== undefined ? fmt(g.value * k01(fr, 4, 34, Easing.bezier(0.22, 1, 0.36, 1)), 0) : g.big;
  return <div style={{ position: "absolute", left: 60, top: g.y ?? 930, display: "flex", alignItems: "stretch", opacity: k, transform: `translateX(${(1 - k) * -40}px)` }}>
    <div style={{ width: 14, background: ACC, borderRadius: "10px 0 0 10px" }} />
    <div style={{ background: "rgba(250,246,238,.96)", padding: "14px 30px 18px 24px", borderRadius: "0 18px 18px 0" }}>
      <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 120, lineHeight: 1, color: INK, fontVariantNumeric: "tabular-nums" }}>{g.prefix ?? ""}{v}</div>
      <div style={{ fontFamily: INT, fontWeight: 700, fontSize: 34, color: GREY, marginTop: 6 }}>{g.label}</div>
    </div>
  </div>;
};

// ---------- captions (subtitle band) ----------
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (tl.endq && t >= tl.endq.a) return null;
  const groups: { w: string; s: number; e: number }[][] = []; let cur: any[] = [];
  words.forEach((w) => { cur.push(w); const len = cur.map((x) => x.w).join(" ").length; if (/[.,!?:]$/.test(w.w) && len > 12 || len > 26) { groups.push(cur); cur = []; } });
  if (cur.length) groups.push(cur);
  const gi = groups.findIndex((g, i) => t >= g[0].s - 0.06 && t < Math.min(groups[i + 1]?.[0].s ?? 1e9, g[g.length - 1].e + 0.4));
  if (gi < 0) return null; const g = groups[gi];
  const cc = cards.find((c) => t >= c.a && t < c.b); const lite = cc && !dark(cc);
  const hiC = lite ? ACC : AMBER, base = lite ? INK : "#fff";
  return <div style={{ position: "absolute", left: 90, right: 90, top: 1300, textAlign: "center", fontFamily: INT, fontWeight: 800, fontSize: 52, lineHeight: 1.18, color: base, ...(lite ? {} : { WebkitTextStroke: "9px #000", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,.6)" }) }}>
    {g.map((w, k) => <span key={k} style={{ color: t >= w.s - 0.03 && t < w.e + 0.08 ? hiC : base }}>{w.w}{k < g.length - 1 ? " " : ""}</span>)}
  </div>;
};

// ---------- animated quiz end card ----------
const EndQ: React.FC = () => {
  const fr = useCurrentFrame(); const q = tl.endq; const opts: string[] = q.opts; const t = fr / FPS;
  const pin = 1 - k01(fr, 0, 12, Easing.bezier(0.22, 1, 0.36, 1));
  const qn = Math.ceil(q.q.length / 21); const oy = 290 + qn * 98 + 60; const ys = opts.map((_, i) => oy + i * 150);
  const hov = q.hov ?? [0, 2, 1, opts.length - 1, 1]; const t0 = 1.1, step = 0.45;
  const seg = Math.min(Math.max((t - t0) / step, 0), hov.length - 1); const i0 = Math.floor(seg), i1 = Math.min(i0 + 1, hov.length - 1);
  const ff = Easing.bezier(0.65, 0, 0.35, 1)(Math.min(1, (seg - i0) / 0.7));
  const hy = ys[hov[i0]] + (ys[hov[i1]] - ys[hov[i0]]) * ff;
  const hk = k01(fr, f(t0) - 6, f(t0) + 2) * (1 - k01(fr, f(t0 + step * (hov.length - 1)) + 4, f(t0 + step * (hov.length - 1)) + 14));
  const by = oy + opts.length * 150 + 30; const bk = k01(fr, f(3.4), f(3.4) + 14, Easing.bezier(0.34, 1.56, 0.64, 1));
  const gx = ((t - 4.0) % 1.6) / 1.1;
  return <AbsoluteFill style={{ background: INK, transform: `translateY(${pin * 1920}px)` }}>
    <div style={{ position: "absolute", left: 72, top: 196, display: "flex", alignItems: "center", gap: 14 }}><Rewind s={26} /><div style={{ fontFamily: INT, fontWeight: 800, fontSize: 28, letterSpacing: "0.16em", color: AMBER }}>QUICK QUESTION</div></div>
    <div style={{ position: "absolute", left: 72, top: 280, width: 900, fontFamily: OSW, fontWeight: 700, fontSize: 88, lineHeight: 1.1, color: "#fff", opacity: k01(fr, 4, 16), transform: `translateY(${(1 - k01(fr, 4, 20)) * 30}px)` }}>{q.q}</div>
    {hk > 0 && <div style={{ position: "absolute", left: 72, top: hy, width: 820, height: 120, borderRadius: 22, background: ACC, opacity: hk }} />}
    {opts.map((o, i) => { const a = k01(fr, 10 + i * 5, 24 + i * 5);
      return <div key={i} style={{ position: "absolute", left: 72, top: ys[i], width: 820, height: 120, borderRadius: 22, border: "4px solid rgba(255,255,255,.16)", boxSizing: "border-box", display: "flex", alignItems: "center", paddingLeft: 40, opacity: a, transform: `translateX(${(1 - a) * 90}px)`, fontFamily: OSW, fontWeight: 500, fontSize: 60, color: "#fff" }}>{o}</div>; })}
    {hk > 0 && <svg width={60} height={70} style={{ position: "absolute", left: 800, top: hy + 58, opacity: hk }}><path d="M2 2 L2 50 L14 38 L24 60 L33 56 L23 35 L40 35 Z" fill="#fff" stroke={INK} strokeWidth={3} /></svg>}
    <div style={{ position: "absolute", left: 72, top: by, transform: `scale(${0.6 + 0.4 * bk})`, transformOrigin: "20% 50%", opacity: Math.min(1, bk * 2) }}>
      <div style={{ position: "relative", background: ACC, borderRadius: 30, padding: "26px 44px 30px", overflow: "hidden" }}>
        <div style={{ fontFamily: OSW, fontWeight: 700, color: "#fff", lineHeight: 1 }}><span style={{ fontSize: 64, fontWeight: 500 }}>Comment </span><span style={{ fontSize: 104 }}>QUIZ</span></div>
        <div style={{ fontFamily: INT, fontWeight: 700, fontSize: 36, color: "#fff", marginTop: 10 }}>and we'll send it to you</div>
        {t > 4.0 && gx <= 1 && <div style={{ position: "absolute", top: -40, bottom: -40, width: 140, left: `${-30 + gx * 140}%`, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.55), rgba(255,255,255,0))", transform: "skewX(-20deg)" }} />}
      </div>
      <svg width={80} height={60} style={{ position: "absolute", left: 60, bottom: -50 }}><path d="M0 0 L70 0 L10 55 Z" fill={ACC} /></svg>
    </div>
    <div style={{ position: "absolute", left: 72, top: by + 330, display: "flex", alignItems: "center", gap: 18, opacity: k01(fr, f(4.2), f(4.2) + 14) }}>
      <Img src={staticFile("sun.png")} style={{ height: 70 }} />
      <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 42, letterSpacing: "0.06em", color: "#fff" }}>THE MORNING REPLAY</div>
    </div>
  </AbsoluteFill>;
};

const Reel: React.FC = () => <AbsoluteFill style={{ background: INK }}>
  {(tl.shots as any[]).map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}><Shot s={s} /></Sequence>)}
  <AbsoluteFill style={{ pointerEvents: "none", background: "linear-gradient(rgba(0,0,0,.35), rgba(0,0,0,0) 22%, rgba(0,0,0,0) 60%, rgba(0,0,0,.45))" }} />
  {((tl.tags ?? []) as any[]).map((g, i) => <Sequence key={`g${i}`} from={f(g.a)} durationInFrames={f(g.b) - f(g.a)}><Tag g={g} /></Sequence>)}
  {((tl.stats ?? []) as any[]).map((g, i) => <Sequence key={`s${i}`} from={f(g.a)} durationInFrames={f(g.b) - f(g.a)}><Stat g={g} /></Sequence>)}
  <Pill />
  {cards.map((c, i) => <Sequence key={`c${i}`} from={f(c.a)} durationInFrames={f(c.b) - f(c.a) + (tl.endq && Math.abs(tl.endq.a - c.b) < 0.05 ? 16 : 2)}><Card c={c} i={i} /></Sequence>)}
  {tl.endq && <Sequence from={f(tl.endq.a)}><EndQ /></Sequence>}
  <Captions />
  <AbsoluteFill style={{ pointerEvents: "none", opacity: 0.05, backgroundImage: `url(${staticFile("grain.png")})`, mixBlendMode: "overlay" }} />
</AbsoluteFill>;

registerRoot(() => <>
  <Composition id="Short" component={Reel} durationInFrames={f(END)} fps={FPS} width={1080} height={1920} />
</>);
