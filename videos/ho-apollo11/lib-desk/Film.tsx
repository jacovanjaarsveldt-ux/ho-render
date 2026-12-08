// FilmGate, ProjectorStart, Rewind, Counter (SKILL.md sections 3, 5, 12, 15).
// Film plays straight from its source URL in the cloud render (no local cutting).
// film = { url, w, h, fs, rate, ch, c:[x0,x1], cy, z:[z0,z1] }:
//   fs   = source second at the start of the shot; rate = playback rate (0.5 shows "0.5x" on the counter)
//   ch   = crop height in source px (full bleed: crop width = ch * 9/16); c = crop centre x as a fraction, tracked from c[0] to c[1] over the shot
//   cy   = crop centre y as a fraction; z = optional push (1.00 to 1.04 typical)
import React from "react";
import { AbsoluteFill, Easing, Freeze, interpolate, OffthreadVideo, Sequence, useCurrentFrame } from "remotion";
import { Ch, f, FPS, rnd, theme, typeFace, useBox } from "./theme";
import { GradeLayer } from "./Layers";

export type FilmSrc = { url: string; w: number; h: number; fs: number; rate?: number; ch: number; c: number[]; cy?: number; z?: number[] };

// geometry of the crop at shot progress t (0..1): returns the style for the video element
// W, H = output size (default the 9:16 Short; Long passes 1920x1080, then crop width = ch * 16/9)
export function cropStyle(x: FilmSrc, t: number, W = 1080, H = 1920): React.CSSProperties {
  const ch = x.ch, cw = ch * W / H, k = H / ch;
  const cxf = x.c[0] + ((x.c[1] ?? x.c[0]) - x.c[0]) * t;
  const cx = Math.max(0, Math.min(x.w - cw, cxf * x.w - cw / 2));
  const cy = Math.max(0, Math.min(x.h - ch, (x.cy ?? 0.5) * x.h - ch / 2));
  return { position: "absolute", left: -cx * k, top: -cy * k, width: x.w * k, height: x.h * k, maxWidth: "none" };
}

// Tape counter / Round Card tab mode: small typed chip top right. hot = red (the key round).
export const Counter: React.FC<{ ch: Ch; t: string; hot?: boolean }> = ({ ch, t, hot }) => {
  const th = theme(ch); const bx = useBox();
  return <div style={{ position: "absolute", ...bx.tr, fontFamily: typeFace(ch), fontSize: 40, letterSpacing: "0.04em", whiteSpace: "pre",
    color: hot ? "#fff" : th.paper, background: hot ? th.accent : "rgba(10,8,6,.80)", padding: "6px 16px 4px", borderRadius: 4,
    boxShadow: "0 3px 8px rgba(0,0,0,.45)" }}>{t}</div>;
};

// Gate texture: 1 px weave and a faint flicker (film only; stills never flicker). window mode adds sprocket holes at the sides.
const Gate: React.FC<{ weave: number; flicker: boolean; gate: "full" | "window"; children: React.ReactNode }> = ({ weave, flicker, gate, children }) => {
  const fr = useCurrentFrame();
  const dx = (rnd(fr * 1.7 + 3) - 0.5) * 2 * weave, dy = (rnd(fr * 2.3 + 9) - 0.5) * 2 * weave;
  const br = flicker ? 1 + (rnd(fr * 0.9 + 5) - 0.5) * 0.05 : 1;
  return <AbsoluteFill style={{ overflow: "hidden", background: "#050403" }}>
    <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px)`, filter: `brightness(${br})` }}>{children}</AbsoluteFill>
    {gate === "window" && [0, 1].map((side) => <div key={side} style={{ position: "absolute", top: 0, bottom: 0, [side ? "right" : "left"]: 0, width: 70, background: "#050403",
      backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 40px, #d9d2c2 40px 86px, transparent 86px 150px)", backgroundSize: "34px 150px", backgroundPosition: "18px 0", backgroundRepeat: "repeat-y" }} />)}
  </AbsoluteFill>;
};

// FilmGate: film in the gate. freezeAt (s into the shot) holds that frame to the end of the shot (Freeze + AccentMark).
export const FilmGate: React.FC<{ film: FilmSrc; dur: number; ch: Ch; counter?: string | null; hot?: boolean; rateLabel?: boolean; gate?: "full" | "window";
  weave?: number; flicker?: boolean; freezeAt?: number | null; children?: React.ReactNode }> =
  ({ film, dur, ch, counter, hot, rateLabel = true, gate = "full", weave = 1, flicker = true, freezeAt = null, children }) => {
    const fr = useCurrentFrame(); const bx = useBox();
    const rate = film.rate ?? 1;
    const tf = freezeAt != null ? Math.min(fr, f(freezeAt)) : fr;
    const t = interpolate(tf, [0, Math.max(1, f(dur))], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
    const z = film.z ? film.z[0] + (film.z[1] - film.z[0]) * t : 1;
    const vid = <OffthreadVideo src={film.url} muted startFrom={Math.round(film.fs * FPS)} playbackRate={rate} style={cropStyle(film, t, bx.W, bx.H)} />;
    const label = counter ? counter + (rateLabel && rate < 0.99 ? `  ${(Math.round(rate * 10) / 10).toFixed(1)}x` : "") : null;
    return <AbsoluteFill>
      <Gate weave={freezeAt != null && fr >= f(freezeAt) ? 0 : weave} flicker={flicker} gate={gate}>
        <AbsoluteFill style={{ transform: `scale(${z})` }}>
          {freezeAt != null ? <Freeze frame={tf} active={fr >= f(freezeAt)}>{vid}</Freeze> : vid}
        </AbsoluteFill>
      </Gate>
      {children}
      {label && <Counter ch={ch} t={label} hot={hot} />}
    </AbsoluteFill>;
  };

// ProjectorStart: "this is the real film". 6 frames over the start of a film shot: black, flash, black, flash, leader mark, film.
export const ProjectorStart: React.FC<{ frames?: number }> = ({ frames = 6 }) => {
  const fr = useCurrentFrame(); const { W, H } = useBox();
  if (fr >= frames) return null;
  const step = Math.floor(fr * 6 / frames);
  if (step === 0 || step === 2) return <AbsoluteFill style={{ background: "#040302" }} />;
  if (step === 1 || step === 3) return <AbsoluteFill style={{ background: "#f4efe2", opacity: step === 1 ? 0.92 : 0.6 }} />;
  if (step === 4) return <AbsoluteFill style={{ background: "#2a2622" }}>
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <circle cx={W / 2} cy={H / 2} r={330} fill="none" stroke="#d9d2c2" strokeWidth={10} />
      <circle cx={W / 2} cy={H / 2} r={270} fill="none" stroke="#d9d2c2" strokeWidth={4} />
      <line x1={W / 2} y1={H / 2 - 400} x2={W / 2} y2={H / 2 + 400} stroke="#d9d2c2" strokeWidth={5} />
      <line x1={W / 2 - 400} y1={H / 2} x2={W / 2 + 400} y2={H / 2} stroke="#d9d2c2" strokeWidth={5} />
    </svg>
  </AbsoluteFill>;
  return <AbsoluteFill style={{ background: "#fff", opacity: 0.25 }} />;
};

// Rewind (SR only, once per Short): "You missed it. Again, slower."
// Plays the film from film.fs at film.rate for playS seconds, then scrubs back `back` source seconds in scrubFrames frames
// (counter shows "<<"), then replays from there at replayRate with `children` (the mark) shown during the replay.
// Time-remap: the video sits inside <Freeze frame={map(frame)}> with playbackRate 1, so map() is in composition frames of source time.
// holdFrom (s into the shot, optional): from then on the replay holds its frame (the final freeze on the payoff).
export const Rewind: React.FC<{ film: FilmSrc; ch: Ch; playS: number; back: number; scrubFrames?: number; replayRate?: number; counter?: string; hot?: boolean;
  markFrom?: number; holdFrom?: number | null; grade?: boolean; children?: React.ReactNode }> =
  ({ film, ch, playS, back, scrubFrames = 10, replayRate = 0.5, counter = "", hot, markFrom = 0, holdFrom = null, grade = false, children }) => {
    const fr0 = useCurrentFrame(); const bx = useBox();
    const fr = holdFrom != null ? Math.min(fr0, f(holdFrom)) : fr0;
    const r = film.rate ?? 1;
    const S0 = Math.max(0, Math.round((film.fs - back - 0.2) * FPS)); // the video starts early enough that the scrub can go back past fs
    const base = film.fs * FPS - S0;
    const pF = f(playS);                       // composition frames of normal play
    const top = pF * r;                        // source position (in 30 fps frames) reached at the end of normal play
    const backF = back * FPS;
    let m: number, phase: "play" | "scrub" | "replay";
    if (fr < pF) { m = fr * r; phase = "play"; }
    else if (fr < pF + scrubFrames) { m = top - backF * ((fr - pF + 1) / scrubFrames); phase = "scrub"; }
    else { m = top - backF + (fr - pF - scrubFrames) * replayRate; phase = "replay"; }
    m = Math.max(0, Math.round(base + m));
    const label = phase === "scrub" ? `${counter}  <<` : phase === "replay" ? `${counter}  ${replayRate.toFixed(1)}x` : (r < 0.99 ? `${counter}  ${r.toFixed(1)}x` : counter);
    const replayStart = pF + scrubFrames;
    return <AbsoluteFill>
      {(() => { const gate = <Gate weave={phase === "scrub" ? 3 : fr0 !== fr ? 0 : 1} flicker gate="full">
        <Freeze frame={m}>
          <OffthreadVideo src={film.url} muted startFrom={S0} playbackRate={1} style={cropStyle(film, 0, bx.W, bx.H)} />
        </Freeze>
        {phase === "scrub" && <AbsoluteFill style={{ background: "rgba(255,255,255,.06)" }} />}
      </Gate>;
        // grade: grade only the film here, so the pencil (children) keeps its red. Wrapping the whole Rewind in GradeLayer greys the mark.
        return grade ? <GradeLayer ch={ch}>{gate}</GradeLayer> : gate; })()}
      <Sequence from={replayStart + f(markFrom)} layout="none">{children}</Sequence>
      {counter !== "" && <Counter ch={ch} t={label} hot={hot} />}
    </AbsoluteFill>;
  };
