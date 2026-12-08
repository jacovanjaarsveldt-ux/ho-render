// TypeCard, MissingFilm, BlackBars, CountdownCard (SKILL.md sections 3, 5, 6, 7, 11; built 7 Dec for the longs, work in Shorts too).
// Typed things look typed: every character sits a hair off the line and the ribbon inks it unevenly (seeded, so renders repeat).
import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { Pencil } from "./RedPencil";
import { Ch, clamp01, FPS, rnd, theme, typeAdvance, typeFace, useBox } from "./theme";

// Typed: text typed on over `typeFrames` (0 = cut on), per-character baseline jitter and ink density.
export const Typed: React.FC<{ ch: Ch; t: string; fs: number; color: string; typeFrames?: number; start?: number; seed?: number; style?: React.CSSProperties }> =
  ({ ch, t, fs, color, typeFrames = 10, start = 0, seed = 7, style }) => {
    const fr = useCurrentFrame() - start;
    const n = typeFrames <= 0 ? t.length : Math.floor(clamp01((fr + 1) / typeFrames) * t.length);
    return <span style={{ fontFamily: typeFace(ch), fontSize: fs, color, whiteSpace: "pre-wrap", ...style }}>
      {t.split("").map((c, i) => <span key={i} style={{ visibility: i < n ? "visible" : "hidden", display: "inline-block", whiteSpace: "pre",
        transform: `translateY(${(rnd(seed + i * 3.1) - 0.5) * fs * 0.035}px)`, opacity: 0.82 + 0.18 * rnd(seed + i * 7.7) }}>{c}</span>)}
    </span>;
  };

// TypeCard: at most 5 words, large, on black or on a paper card on the desk. One word may get the pencil underline.
export const TypeCard: React.FC<{ ch: Ch; t: string; on?: "black" | "card"; fs?: number; typeFrames?: number; under?: number | null; underAt?: number }> =
  ({ ch, t, on = "black", fs, typeFrames = 10, under = null, underAt = 0.5 }) => {
    const fr = useCurrentFrame(); const th = theme(ch); const bx = useBox();
    const size = fs ?? (bx.long ? 96 : 92);
    const words = t.split(" ");
    const ink = on === "black" ? th.paper : th.ink;
    let pos = 0;
    const body = <div style={{ textAlign: "center", lineHeight: 1.25, maxWidth: bx.long ? 1400 : 800 }}>
      {words.map((wd, i) => {
        const st = pos; pos += wd.length + 1;
        const wpx = wd.length * size * typeAdvance(ch);
        const prog = under === i ? clamp01((fr / FPS - underAt) * FPS / 9) : 0;
        return <span key={i} style={{ position: "relative", display: "inline-block", marginRight: size * 0.35 }}>
          <Typed ch={ch} t={wd} fs={size} color={ink} typeFrames={typeFrames} start={Math.round((st / t.length) * typeFrames)} seed={11 + i * 5} />
          {under === i && prog > 0 && <Pencil kind="underline" pts={[0, size * 1.12, wpx]} seed={14} w={11} prog={prog} col={th.accent} width={wpx} height={size * 1.3} />}
        </span>;
      })}
    </div>;
    if (on === "black") return <AbsoluteFill style={{ background: "#070605", alignItems: "center", justifyContent: "center" }}>{body}</AbsoluteFill>;
    return <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: th.paper, padding: `${size * 0.7}px ${size * 0.9}px`, transform: "rotate(-0.7deg)", borderRadius: 3,
        boxShadow: "0 18px 40px rgba(0,0,0,.55)", backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.18), rgba(0,0,0,.08))" }}>{body}</div>
    </AbsoluteFill>;
  };

// MissingFilm: what cannot be shown. The empty gate stays dark, the projector still flickers on it, the counter keeps running,
// and a typed slug says what is missing ("THE FILM ENDS HERE", "NO PHOTOGRAPH EXISTS"). Never filled with other footage.
export const MissingFilm: React.FC<{ ch: Ch; t: string; counter?: { from: number; to: number; fmt?: "mmss" | "s" } | null; dur: number; slugAt?: number; light?: number; typeFrames?: number }> =
  ({ ch, t, counter = null, dur, slugAt = 0.5, light = 0.07, typeFrames = 10 }) => {
    const fr = useCurrentFrame(); const th = theme(ch); const bx = useBox();
    const fl = 1 + (rnd(fr * 0.9 + 5) - 0.5) * 0.25;
    const scratch = rnd(Math.floor(fr / 3) + 40) < 0.25 ? rnd(Math.floor(fr / 3) + 41) * bx.W : -10;
    let cnt = "";
    if (counter) {
      const v = counter.from + (counter.to - counter.from) * clamp01(fr / Math.max(1, dur * FPS));
      cnt = counter.fmt === "s" ? `${v.toFixed(1)} s` : `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, "0")}`;
    }
    return <AbsoluteFill style={{ background: "#060504" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 48%, rgba(235,228,210,${light * fl}) 0%, rgba(235,228,210,${light * 0.3 * fl}) 45%, rgba(0,0,0,0) 75%)` }} />
      <div style={{ position: "absolute", left: scratch, top: 0, bottom: 0, width: 1.5, background: "rgba(230,224,210,.18)" }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ letterSpacing: "0.12em" }}>
          <Typed ch={ch} t={t} fs={bx.long ? 54 : 50} color={th.paper} typeFrames={typeFrames} start={Math.round(slugAt * FPS)} seed={23} />
        </div>
      </AbsoluteFill>
      {cnt && <div style={{ position: "absolute", ...bx.tr, fontFamily: typeFace(ch), fontSize: bx.long ? 34 : 40, color: th.paper, background: "rgba(10,8,6,.8)",
        padding: "6px 16px 4px", borderRadius: 4, letterSpacing: "0.04em" }}>{cnt}</div>}
    </AbsoluteFill>;
  };

// BlackBars: "no jokes now". Slide in over inFrames (in the [grave] gap), leave on a hard cut (the Sequence ends). Longs 11 percent.
export const BlackBars: React.FC<{ amount?: number; inFrames?: number }> = ({ amount, inFrames = 12 }) => {
  const fr = useCurrentFrame(); const bx = useBox();
  const a = amount ?? (bx.long ? 0.11 : 0.06);
  const p = interpolate(fr, [0, inFrames], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const hpx = a * bx.H * p;
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: hpx, background: "#000" }} />
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: hpx, background: "#000" }} />
  </AbsoluteFill>;
};

// CountdownCard: time toward an ending we already know. A black index card, typewriter numerals that re-type (hard swap) when they change.
// steps = [[s, value], ...] to follow a real record exactly (the fuel calls); otherwise linear from -> to over dur.
// pos "corner" sits over film (top left, inside the safe zone); "full" is a card in the middle of black.
export const CountdownCard: React.FC<{ ch: Ch; label: string; from: number; to: number; unit?: string; dur: number; steps?: number[][]; pos?: "corner" | "full"; arriveFrames?: number }> =
  ({ ch, label, from, to, unit = "", dur, steps, pos = "corner", arriveFrames = 6 }) => {
    const fr = useCurrentFrame(); const th = theme(ch); const bx = useBox(); const t = fr / FPS;
    let v: number;
    if (steps && steps.length) { v = steps[0][1]; for (const [s, val] of steps) if (t >= s) v = val; }
    else v = Math.round(from + (to - from) * clamp01(t / Math.max(0.01, dur)));
    const big = pos === "full";
    const fs = big ? (bx.long ? 220 : 200) : (bx.long ? 92 : 84);
    const o = clamp01(fr / Math.max(1, arriveFrames));
    const card = <div style={{ background: "#0b0a09", border: "1px solid rgba(230,224,210,.14)", borderRadius: 4, padding: big ? "40px 70px 30px" : "16px 26px 10px",
      boxShadow: "0 10px 26px rgba(0,0,0,.65)", transform: `rotate(${big ? -0.5 : -1.2}deg) translateY(${(1 - o) * 14}px)`, opacity: o, textAlign: "left",
      backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.04), rgba(0,0,0,.1))" }}>
      <div style={{ fontFamily: typeFace(ch), fontSize: big ? 44 : 26, color: th.paper, opacity: 0.8, letterSpacing: "0.1em" }}>{label}</div>
      <div style={{ fontFamily: typeFace(ch), fontSize: fs, color: th.paper, lineHeight: 1, marginTop: 4, whiteSpace: "pre" }}>
        <Typed key={v} ch={ch} t={String(v)} fs={fs} color={th.paper} typeFrames={0} seed={v} />
        {unit && <span style={{ fontSize: fs * 0.32, marginLeft: fs * 0.12, opacity: 0.8 }}>{unit}</span>}
      </div>
    </div>;
    if (big) return <AbsoluteFill style={{ background: "#060504", alignItems: "center", justifyContent: "center" }}>{card}</AbsoluteFill>;
    return <div style={{ position: "absolute", ...bx.tl }}>{card}</div>;
  };
