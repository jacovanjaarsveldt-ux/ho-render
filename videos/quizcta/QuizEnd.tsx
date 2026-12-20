import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, interpolate, spring, staticFile, useCurrentFrame, Easing, delayRender, continueRender } from "remotion";

// Quiz ending for IG/FB Reels (The Morning Replay, 17 Dec 2026). Appended after the Short's last frame.
// Narrator: "Want today's quiz to test your knowledge? Comment quiz, and we'll send it to you."
// Frozen last frame blurs in, the card springs in (same dark glass + animated logo as the newsletter card),
// a comment box types QUIZ and sends it, then a DM notification drops in from the top. Word captions in the Short style.

const FPS = 30;
export const QUIZ_FRAMES = 180; // 6.0 s
const VO_AT = 12;               // voice starts 0.4 s in
const ANTON = "QAnton, Anton, Impact, sans-serif", ARCH = "QArchivo, 'Arial Black', sans-serif";
const UI = "-apple-system, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const outCubic = Easing.out(Easing.cubic), outQuad = Easing.out(Easing.quad), ioQuad = Easing.inOut(Easing.quad);
const sp = (fr: number, damping: number, stiffness: number, mass = 1, clampIt = true) =>
  spring({ frame: fr, fps: FPS, config: { damping, stiffness, mass, overshootClamping: clampIt } });

// word timings (s, from the voice file) -> frames on this tail
type Wd = [string, number, number];
const UP = (w: [string, number, number][]): Wd[] => w.map(([t, a, b]) => [t.toUpperCase(), a, b]);
const CFG: Record<string, { acc: string; W: Wd[] }> = {
  sr: { acc: "#E5322D", W: UP([["Want", 0.14, 0.28], ["today's", 0.32, 0.66], ["quiz", 0.72, 1.04], ["to", 1.12, 1.22], ["test", 1.26, 1.48], ["your", 1.52, 1.6], ["knowledge?", 1.64, 2.0], ["Comment", 2.5, 2.76], ["quiz,", 2.86, 3.18], ["and", 3.56, 3.7], ["we'll", 3.72, 3.84], ["send", 3.9, 4.04], ["it", 4.06, 4.14], ["to", 4.2, 4.3], ["you.", 4.34, 4.44]]) }, },  // Voice 5 fast, same end as HO (Jaco 20 Dec: John retired)
  ho: { acc: "#168AFF", W: UP([["Want", 0.14, 0.28], ["today's", 0.32, 0.66], ["quiz", 0.72, 1.04], ["to", 1.12, 1.22], ["test", 1.26, 1.48], ["your", 1.52, 1.6], ["knowledge?", 1.64, 2.0], ["Comment", 2.5, 2.76], ["quiz,", 2.86, 3.18], ["and", 3.56, 3.7], ["we'll", 3.72, 3.84], ["send", 3.9, 4.04], ["it", 4.06, 4.14], ["to", 4.2, 4.3], ["you.", 4.34, 4.44]]) },  // Voice 5 fast, 20 Dec
};
const wf = (s: number) => VO_AT + Math.round(s * FPS);
const CHUNKS = [[0, 1], [2, 3, 4], [5, 6], [7], [8], [9, 10, 11], [12, 13, 14]];

let FONTS_OK = false;
const FONTS = typeof document === "undefined" ? Promise.resolve() : Promise.all([
  ["QAnton", "Anton.woff2", "400"], ["QArchivo", "Archivo-900.woff2", "900"],
].map(([n, f, w]) => new FontFace(n, `url(${staticFile(f)})`, { weight: w }).load().then((ff) => (document.fonts as any).add(ff)))).then(() => { FONTS_OK = true; });
const useFonts = () => {
  const [ok, setOk] = useState(FONTS_OK);
  const [h] = useState(() => (FONTS_OK ? null : delayRender("fonts")));
  useEffect(() => { if (!ok) FONTS.then(() => setOk(true)); }, [ok]);
  useEffect(() => { if (ok && h !== null) continueRender(h); }, [ok, h]);
  return ok;
};

// ---------- logo (same geometry as NewsletterCta.tsx) ----------
const INK = "#16171C", SUN = "#E8A33C";
const RAYS: [number, number, number, number][] = [[400, 440, 330, 440], [467, 327, 412, 272], [600, 267, 600, 191], [733, 327, 788, 272], [800, 440, 870, 440]];
const rise = Easing.bezier(0.33, 0, 0.18, 1);
const Logo: React.FC<{ t: number; size: number; id: string }> = ({ t, size, id }) => {
  const up = interpolate(t, [1, 15], [0, 1], { ...clamp, easing: rise });
  const nudge = interpolate(t, [17, 20, 26], [0, -26, 0], { ...clamp, easing: ioQuad });
  return <div style={{ position: "relative", width: size, height: size }}>
    <Img src={staticFile("cta/morning-replay-base.jpg")} style={{ position: "absolute", inset: 0, width: size, height: size }} />
    <svg viewBox="0 0 1200 1200" width={size} height={size} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <defs><clipPath id={id}><rect x="0" y="0" width="1200" height="600" /></clipPath></defs>
      {RAYS.map(([ix, iy, ox, oy], i) => {
        const s = sp(t - (6 + 2 * i), 11, 210, 0.7, false);
        return <g key={i} transform={`translate(${ix} ${iy}) scale(${s.toFixed(4)}) translate(${-ix} ${-iy})`} opacity={Math.min(1, s * 3)}>
          <line x1={ix} y1={iy} x2={ox} y2={oy} stroke={INK} strokeWidth={42} strokeLinecap="round" /></g>;
      })}
      <g clipPath={`url(#${id})`}><g transform={`translate(0 ${(232 * (1 - up)).toFixed(3)})`}>
        <path d="M 384.5 592 L 384.5 579 A 215.5 215.5 0 0 1 815.5 579 L 815.5 592 Z" fill={SUN} />
        <g transform={`translate(${nudge.toFixed(3)} 0)`} fill={INK}><polygon points="500,505 589,447 589,563" /><polygon points="613,505 702,447 702,563" /></g>
      </g></g>
      <rect x="309" y="581" width="582" height="48" rx="24" fill={INK} />
    </svg>
  </div>;
};

const Send: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s} height={s} viewBox="0 0 24 24"><path d="M3 11.5 L21 3 L13.5 21 L11 13 Z" fill="#fff" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
);

export const QuizEnd: React.FC<{ ch: string; bg: string; vo: string }> = ({ ch, bg, vo }) => {
  const fr = useCurrentFrame();
  const ACC = CFG[ch].acc, W = CFG[ch].W;
  const RGB = ACC === "#168AFF" ? "22,138,255" : "229,50,45";
  useFonts();
  // background: frozen last frame, blurred + darkened, slow push
  const k = interpolate(fr, [0, 12], [0, 1], { ...clamp, easing: outCubic });
  const push = interpolate(fr, [0, QUIZ_FRAMES], [1, 1.05], clamp);

  // card
  const C0 = 4;
  const cs = sp(fr - C0, 16, 170, 0.9, false);
  const cardOp = interpolate(fr - C0, [0, 6], [0, 1], { ...clamp, easing: outQuad });
  const ent = (at: number) => { const s = sp(fr - at, 26, 200); return { opacity: interpolate(fr - at, [0, 7], [0, 1], { ...clamp, easing: outQuad }), transform: `translateY(${(18 * (1 - s)).toFixed(2)}px)` }; };
  const CX = 110, CW = 860, CY = 600, CH = 600;

  // comment box: focus at "Comment", type QUIZ while "quiz" is said, send pops, press, sent
  const fFocus = wf(W[7][1]) - 2, fType0 = wf(W[8][1]) - 2, fType1 = wf(W[8][2]) + 2, fSend = fType1 + 2, fPress = fSend + 8, fSent = fPress + 4;
  const focus = interpolate(fr, [fFocus, fFocus + 6], [0, 1], { ...clamp, easing: outQuad });
  const nType = Math.max(0, Math.min(4, Math.floor(interpolate(fr, [fType0, fType1], [0, 4.999], clamp))));
  const typed = "QUIZ".slice(0, fr >= fSent ? 4 : nType);
  const caret = fr >= fFocus && fr < fSent && Math.floor(fr / 8) % 2 === 0;
  const sendS = interpolate(fr, [fType1, fType1 + 8], [0, 1], clamp);
  const press = interpolate(fr, [fPress - 2, fPress, fPress + 5], [0, 1, 0], { ...clamp, easing: ioQuad });
  const sentK = interpolate(fr, [fSent, fSent + 6], [0, 1], { ...clamp, easing: outCubic });
  // the typed word flies up out of the box as a posted comment bubble
  const ring = interpolate(fr, [fPress, fPress + 14], [0, 1], { ...clamp, easing: outCubic });

  // DM notification from the top (lands on "send it")
  const fDM = wf(W[11][1]) - 4;
  const dm = sp(fr - fDM, 15, 150, 0.9, false);
  const dmY = -260 + (300 + 260) * dm;           // rests at y 300 (inside the y 250 safe line)
  const dmBtn = interpolate(fr, [fDM + 16, fDM + 24], [0, 1], { ...clamp, easing: outQuad });
  const shine = interpolate(fr, [fDM + 26, fDM + 44], [-0.3, 1.3], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  // captions
  const cur = W.findIndex(([, s, e], i) => fr >= wf(s) && fr < (i + 1 < W.length ? wf(W[i + 1][1]) : wf(e) + 40));
  const chunk = CHUNKS.find((c) => c.includes(cur));

  return <AbsoluteFill style={{ background: "#08080a", overflow: "hidden" }}>
    <AbsoluteFill style={{ transform: `scale(${push})`, filter: `blur(${(24 * k).toFixed(2)}px) saturate(${(1 - 0.85 * k).toFixed(3)})` }}>
      <Img src={staticFile(bg)} style={{ width: 1080, height: 1920 }} />
    </AbsoluteFill>
    <AbsoluteFill style={{ background: `rgba(6,6,8,${(0.62 * k).toFixed(3)})` }} />
    <AbsoluteFill style={{ opacity: k, background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 40%, rgba(0,0,0,.45) 100%)" }} />
    <Audio src={staticFile(vo)} startFrom={0} />

    {/* card */}
    <div style={{ position: "absolute", left: CX, top: CY, width: CW, height: CH, opacity: cardOp, transform: `scale(${(0.9 + 0.1 * cs).toFixed(4)})`, transformOrigin: "50% 50%" }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 40, boxShadow: "0 22px 60px rgba(0,0,0,.5), 0 4px 14px rgba(0,0,0,.35)",
        background: "linear-gradient(180deg, rgba(22,22,26,.88) 0%, rgba(10,10,12,.86) 100%)", border: "1.5px solid rgba(255,255,255,.08)" }} />
      <div style={{ position: "absolute", left: CW / 2 - 75, top: 44, width: 150, height: 150, borderRadius: 18, overflow: "hidden", boxShadow: "0 0 0 3px rgba(255,255,255,.92), 0 6px 18px rgba(0,0,0,.35)", ...ent(C0 + 2) }}>
        <Logo t={fr - C0 - 2} size={150} id="lg1" />
      </div>
      <div style={{ position: "absolute", left: 0, width: CW, top: 222, textAlign: "center", fontFamily: ARCH, fontWeight: 900, fontSize: 64, lineHeight: "76px", color: "#fff", ...ent(C0 + 6) }}>Want today's quiz?</div>
      <div style={{ position: "absolute", left: 0, width: CW, top: 304, textAlign: "center", fontFamily: ARCH, fontWeight: 900, fontSize: 34, lineHeight: "44px", color: "#BDBDBD", ...ent(C0 + 9) }}>Free, and it takes a minute</div>

      {/* comment field */}
      <div style={{ position: "absolute", left: 60, top: 400, width: CW - 120, height: 128, ...ent(C0 + 12) }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 64, background: "#fff",
          boxShadow: `0 0 0 ${(4 * focus).toFixed(2)}px ${ACC}, 0 0 ${(34 * focus).toFixed(1)}px rgba(${RGB},${(0.55 * focus).toFixed(3)}), 0 8px 22px rgba(0,0,0,.35)` }} />
        <div style={{ position: "absolute", left: 44, top: 0, height: 128, display: "flex", alignItems: "center", fontFamily: UI, fontSize: 46, fontWeight: typed ? 800 : 500, color: typed ? "#111" : "#9A9A9A", letterSpacing: typed ? 2 : 0 }}>
          {typed || (fr < fFocus ? "Add a comment..." : "")}
          {caret && <span style={{ display: "inline-block", width: 4, height: 54, background: ACC, marginLeft: 4 }} />}
        </div>
        {/* send button: grey while empty, turns red and pops when QUIZ is typed, plane flies off on send, a tick draws in */}
        <div style={{ position: "absolute", right: 14, top: 14, width: 100, height: 100, borderRadius: 50, display: "flex", alignItems: "center", justifyContent: "center",
          background: fr >= fType1 ? ACC : "#D5D5D5", transform: `scale(${((fr >= fType1 ? 1 + 0.18 * (1 - sendS) * Math.sin(Math.PI * Math.min(1, sendS)) : 1) * (1 - 0.12 * press)).toFixed(4)})`,
          boxShadow: fr >= fType1 ? `0 6px 16px rgba(${RGB},.45)` : "none" }}>
          <div style={{ position: "absolute", transform: `translate(${(70 * Easing.in(Easing.cubic)(sentK)).toFixed(1)}px, ${(-70 * Easing.in(Easing.cubic)(sentK)).toFixed(1)}px)`, opacity: 1 - sentK }}><Send s={50} /></div>
          <svg width="56" height="56" viewBox="0 0 24 24" style={{ position: "absolute" }}><path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray="24" strokeDashoffset={(24 * (1 - interpolate(fr, [fSent + 4, fSent + 12], [0, 1], { ...clamp, easing: outCubic }))).toFixed(2)} /></svg>
        </div>
        {fr >= fPress && <div style={{ position: "absolute", right: 14, top: 14, width: 100, height: 100, borderRadius: 999, border: `4px solid ${ACC}`, opacity: 1 - ring, transform: `scale(${(1 + 1.2 * ring).toFixed(3)})` }} />}
      </div>
      <div style={{ position: "absolute", left: 0, width: CW, top: 548, textAlign: "center", fontFamily: ARCH, fontWeight: 900, fontSize: 30, color: "#C8C8C8",
        opacity: interpolate(fr, [fSent + 2, fSent + 10], [0, 1], clamp) }}>Comment sent</div>
    </div>

    {/* DM notification */}
    <div style={{ position: "absolute", left: 90, width: 900, top: dmY, height: 200, opacity: fr >= fDM ? 1 : 0 }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 44, background: "rgba(250,246,238,.97)", boxShadow: "0 18px 50px rgba(0,0,0,.55)" }} />
      <div style={{ position: "absolute", left: 30, top: 30, width: 96, height: 96, borderRadius: 22, overflow: "hidden", boxShadow: "0 0 0 2px rgba(0,0,0,.08)" }}>
        <Logo t={fr - fDM - 2} size={96} id="lg2" />
      </div>
      <div style={{ position: "absolute", left: 150, top: 30, fontFamily: UI, fontWeight: 800, fontSize: 36, color: "#16171C" }}>The Morning Replay</div>
      <div style={{ position: "absolute", right: 34, top: 34, fontFamily: UI, fontWeight: 500, fontSize: 28, color: "#8A8578" }}>now</div>
      <div style={{ position: "absolute", left: 150, top: 80, fontFamily: UI, fontWeight: 500, fontSize: 34, color: "#3A3C42" }}>Here's today's quiz. Tap to play.</div>
      <div style={{ position: "absolute", left: 150, top: 132, height: 46, padding: "0 26px", borderRadius: 23, background: ACC, color: "#fff", fontFamily: UI, fontWeight: 800, fontSize: 26,
        display: "flex", alignItems: "center", overflow: "hidden", opacity: dmBtn, transform: `scale(${(0.85 + 0.15 * dmBtn).toFixed(3)})`, transformOrigin: "0 50%" }}>
        Take the quiz
        <div style={{ position: "absolute", top: -10, bottom: -10, width: 70, left: `${(shine * 100).toFixed(1)}%`, transform: "skewX(-18deg)",
          background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.55), rgba(255,255,255,0))" }} />
      </div>
    </div>

    {/* captions, Short style */}
    {chunk && <div style={{ position: "absolute", left: 120, width: 840, top: 1330, textAlign: "center", fontFamily: ANTON, fontSize: 92, lineHeight: "108px", textTransform: "uppercase",
      WebkitTextStroke: "0px", textShadow: "0 4px 0 rgba(0,0,0,.55), 0 0 18px rgba(0,0,0,.6)" }}>
      {chunk.map((i) => <span key={i} style={{ color: i === cur ? ACC : "#fff", marginRight: 22 }}>{W[i][0]}</span>)}
    </div>}
  </AbsoluteFill>;
};
