// History Outscaled signature devices (SKILL.md 12): CaseFile, Footnote, SignatureLine. Built 7 Dec 2026 for the Apollo 11 long.
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Typed } from "./Cards";
import { Pencil } from "./RedPencil";
import { Ch, clamp01, FPS, rnd, theme, typeAdvance, typeFace, useBox } from "./theme";

// manila stock: the prepared desk texture (prep.py "manila") reused as the folder board, a shade lighter, with handled edges
const manila = (long: boolean, shade = 1): React.CSSProperties => ({
  backgroundImage: `linear-gradient(180deg, rgba(255,255,255,${0.10 * shade}), rgba(0,0,0,${0.10 / shade})), url(${staticFile(`desk/manila-0${long ? "-l" : ""}.jpg`)})`,
  backgroundSize: "cover", filter: `brightness(${1.12 * shade})`,
});

// CaseFile: the manila folder. mode "tab": the folder's top edge rises into the bottom of frame with the typed file line on its tab
// (the chapter spine). mode "pull": the folder lies on the desk and a document (src) slides up out of it at pullAt s.
export const CaseFile: React.FC<{ ch: Ch; fileLine: string; mode?: "tab" | "pull"; src?: string; w?: number; h?: number; pullAt?: number; docW?: number }> =
  ({ ch, fileLine, mode = "tab", src, w = 1200, h = 1550, pullAt = 0.8, docW }) => {
    const fr = useCurrentFrame(); const bx = useBox(); const th = theme(ch);
    const FW = bx.long ? 1240 : 900, FH = bx.long ? 760 : 1100;
    const tabW = Math.min(FW * 0.62, fileLine.length * 30 * typeAdvance(ch) + 90);
    const rise = interpolate(fr, [0, 9], [1, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
    const left = (bx.W - FW) / 2;
    const tab = (top: number) => <div style={{ position: "absolute", left: left + 60, top: top - 58, width: tabW, height: 70, borderRadius: "10px 10px 0 0", ...manila(bx.long, 1.02),
      boxShadow: "0 -2px 6px rgba(0,0,0,.25)" }}>
      <div style={{ position: "absolute", left: 22, top: 14, fontFamily: typeFace(ch), fontSize: 30, color: th.ink, whiteSpace: "pre", letterSpacing: "0.04em" }}>
        <Typed ch={ch} t={fileLine} fs={30} color={th.ink} typeFrames={0} seed={41} />
      </div>
    </div>;
    if (mode === "tab") {
      const top = bx.H * (bx.long ? 0.72 : 0.8) + rise * 260;
      return <AbsoluteFill style={{ pointerEvents: "none" }}>
        {tab(top)}
        <div style={{ position: "absolute", left, top, width: FW, height: FH, borderRadius: 6, ...manila(bx.long), boxShadow: "0 -6px 24px rgba(0,0,0,.45)" }} />
      </AbsoluteFill>;
    }
    // pull: back board, the document between, the front board covering the lower part of the document
    const top = (bx.H - FH) / 2 + 120;
    const dw = docW ?? FW * 0.78, dh = (dw * h) / w;
    const t = clamp01((fr / FPS - pullAt) / 0.7); const e = Easing.inOut(Easing.cubic)(t);
    const docTop = top + FH * 0.15 - e * (dh * 0.62);
    return <AbsoluteFill>
      {tab(top)}
      <div style={{ position: "absolute", left, top, width: FW, height: FH, borderRadius: 6, ...manila(bx.long, 0.9), boxShadow: "0 20px 50px rgba(0,0,0,.6)" }} />
      {src && <Img src={staticFile(src)} style={{ position: "absolute", left: (bx.W - dw) / 2, top: docTop, width: dw, height: dh, transform: `rotate(${-0.8 + e * 0.5}deg)`,
        boxShadow: "0 6px 18px rgba(0,0,0,.45)" }} />}
      <div style={{ position: "absolute", left, top: top + FH * 0.36, width: FW, height: FH * 0.64, borderRadius: "4px 4px 6px 6px", ...manila(bx.long, 1.0),
        boxShadow: "0 -3px 8px rgba(0,0,0,.3)", borderTop: "1px solid rgba(60,40,10,.35)" }} />
    </AbsoluteFill>;
  };

// Footnote: the famous sentence typed once on a page; one blue pencilled number lands on the word that is wrong or incomplete per
// chapter (marks[i] = {word, n, at}); at revealAt the footnote itself is typed at the foot of the page with its source.
export type FnMark = { word: number; n: number; at: number };
export const Footnote: React.FC<{ ch: Ch; sentence: string; marks: FnMark[]; note?: string; noteN?: number; source?: string; revealAt?: number | null; typeFrames?: number; fs?: number }> =
  ({ ch, sentence, marks, note, noteN, source, revealAt = null, typeFrames = 0, fs }) => {
    const fr = useCurrentFrame(); const t = fr / FPS; const th = theme(ch); const bx = useBox();
    const size = fs ?? (bx.long ? 74 : 64);
    const PW = bx.long ? 1460 : 900, PH = bx.long ? 880 : 1300;
    const words = sentence.split(" ");
    const adv = size * typeAdvance(ch);
    const dh = size * 0.46;                                       // pencilled number height
    const reveal = revealAt != null && t >= revealAt;
    return <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "relative", width: PW, height: PH, background: th.paper, borderRadius: 2, transform: "rotate(-0.5deg)",
        boxShadow: "0 22px 50px rgba(0,0,0,.6), 0 2px 5px rgba(0,0,0,.4)", backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.2), rgba(0,0,0,.06) 70%, rgba(0,0,0,.12))" }}>
        <div style={{ position: "absolute", left: size * 1.2, right: size * 1.2, top: PH * 0.2, lineHeight: 1.55 }}>
          {words.map((wd, i) => {
            const m = marks.find((x) => x.word === i);
            const prog = m ? clamp01((t - m.at) * FPS / 8) : 0;
            const ww = wd.length * adv;
            const nd = m ? String(m.n).length : 0;
            return <span key={i} style={{ position: "relative", display: "inline-block", marginRight: size * 0.42 + (m ? nd * dh * 0.65 : 0) }}>
              <Typed ch={ch} t={wd} fs={size} color={th.ink} typeFrames={typeFrames} start={Math.round(i * typeFrames / words.length)} seed={60 + i * 3} />
              {m && prog > 0 && <Pencil kind="digit" text={String(m.n)} pts={[ww + 4, -dh * 0.25, dh]} seed={70 + m.n} w={size * 0.075} prog={prog} col={th.accent}
                width={ww + nd * dh} height={size} />}
            </span>;
          })}
        </div>
        {reveal && note && <div style={{ position: "absolute", left: size * 1.2, right: size * 1.2, bottom: PH * 0.1 }}>
          <div style={{ width: PW * 0.28, borderTop: `2px solid ${th.ink}`, opacity: 0.6, marginBottom: 18 }} />
          <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
            <div style={{ position: "relative", width: dh * 0.9 * String(noteN ?? 1).length, height: dh, flex: "none" }}>
              <Pencil kind="digit" text={String(noteN ?? 1)} pts={[0, 2, dh * 0.8]} seed={90} w={size * 0.06} prog={1} col={th.accent} width={dh * 2} height={dh * 1.2} />
            </div>
            <div style={{ lineHeight: 1.35 }}>
              <Typed ch={ch} t={note} fs={size * 0.46} color={th.ink} typeFrames={Math.min(40, note.length)} start={Math.round(revealAt! * FPS)} seed={95} />
              {source && <div style={{ marginTop: 10 }}><Typed ch={ch} t={source} fs={size * 0.36} color={th.ink} typeFrames={12} start={Math.round(revealAt! * FPS) + 30} seed={97}
                style={{ opacity: 0.75 }} /></div>}
            </div>
          </div>
        </div>}
      </div>
    </AbsoluteFill>;
  };

// SignatureLine: "APPROVED BY: ________" (the HO running character). Honesty rule: it is OUR typed slip laid on the desk next to or over
// the corner of the real page (slip = true, the default), never typed into the scan as if the archive document carried it.
// x, y in screen px. fillWith types into the blank at fillAt s; null leaves it blank on purpose.
export const SignatureLine: React.FC<{ ch: Ch; x: number; y: number; label?: string; fillWith?: string | null; fillAt?: number; at?: number; fs?: number; blank?: number; slip?: boolean; rot?: number }> =
  ({ ch, x, y, label = "APPROVED BY:", fillWith = null, fillAt = 1.2, at = 0, fs = 34, blank = 14, slip = true, rot = 1.4 }) => {
    const fr = useCurrentFrame(); const th = theme(ch);
    if (fr < at * FPS) return null;
    const start = Math.round(at * FPS);
    const k = clamp01((fr - start) / 6);
    return <div style={{ position: "absolute", left: x, top: y + (1 - k) * 24, opacity: Math.min(1, k * 2), whiteSpace: "pre", fontFamily: typeFace(ch), lineHeight: 1,
      ...(slip ? { background: th.paper, padding: `${fs * 0.7}px ${fs * 0.9}px ${fs * 0.6}px`, transform: `rotate(${rot}deg)`, borderRadius: 2,
        boxShadow: "0 10px 24px rgba(0,0,0,.55)", backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.2), rgba(0,0,0,.07))" } : {}) }}>
      <Typed ch={ch} t={`${label} `} fs={fs} color={th.ink} typeFrames={8} start={start} seed={51} />
      <span style={{ position: "relative", display: "inline-block" }}>
        <Typed ch={ch} t={"_".repeat(blank)} fs={fs} color={th.ink} typeFrames={6} start={start + 8} seed={53} style={{ opacity: 0.85 }} />
        {fillWith && <span style={{ position: "absolute", left: fs * 0.4, top: -fs * 0.1 }}>
          <Typed ch={ch} t={fillWith} fs={fs} color={th.ink} typeFrames={8} start={Math.round(fillAt * FPS)} seed={55 + Math.round(rnd(3) * 10)} />
        </span>}
      </span>
    </div>;
  };
