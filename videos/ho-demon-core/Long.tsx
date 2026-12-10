// History Outscaled long: The Demon Core (10 Dec 2026). Built from sr-burns-1908/sample-v2/Sample.tsx (the approved style).
// Real archive only: LANL recreation stills, portraits, documents (spotlight on the real line), DOE / US Army / Universal film.
// No typed cards, no burned captions. The only typed text is the channel name and the subscribe button. Reads timeline.json (build_tl.py).
import React from "react";
import { AbsoluteFill, Audio, Composition, Easing, Img, interpolate, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame, random } from "remotion";
import TL from "./timeline.json";

const FPS = 30;
const tl = TL as any;
const W = 1920, H = 1080;
const BLUE = "#2b8cff";
const ease = Easing.bezier(0.45, 0, 0.25, 1);
const anton = new FontFace("Anton", `url(${staticFile("Anton.woff2")})`);
if (typeof document !== "undefined") { anton.load().then((f) => (document as any).fonts.add(f)); }

const lerpCam = (t: number, cam: number[][]) => {
  if (t <= cam[0][0]) return cam[0].slice(1);
  for (let i = 0; i < cam.length - 1; i++) {
    const [t0, ...a] = cam[i], [t1, ...b] = cam[i + 1];
    if (t <= t1) { const k = ease((t - t0) / Math.max(0.001, t1 - t0)); return a.map((v, j) => v + (b[j] - v) * k); }
  }
  return cam[cam.length - 1].slice(1);
};

const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "overlay", opacity: 0.2 }}>
    <svg width={W} height={H}><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 12} /><feColorMatrix type="saturate" values="0" /></filter>
      <rect width={W} height={H} filter="url(#g)" /></svg>
  </AbsoluteFill>;
};
const Vignette: React.FC<{ s?: number }> = ({ s = 0.55 }) =>
  <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,${s}) 100%)` }} />;

const FILMGRADE = "grayscale(1) contrast(1.12) brightness(0.97)";
const Film: React.FC<{ s: any }> = ({ s }) => {
  const f = useCurrentFrame();
  const flick = 1 + (random(`fl${f}`) - 0.5) * 0.05;
  const fw = Math.round(H * s.ar), left = Math.round((W - fw) / 2);
  return <AbsoluteFill style={{ background: "#000" }}>
    <OffthreadVideo src={staticFile(s.src)} startFrom={Math.round(s.at * FPS)} muted
      style={{ position: "absolute", height: H, width: fw, left, top: 0, filter: `${FILMGRADE} brightness(${flick})` }} />
    <Vignette s={0.65} />
  </AbsoluteFill>;
};

const Photo: React.FC<{ s: any }> = ({ s }) => {
  const t = useCurrentFrame() / FPS;
  const [sc, cx, cy] = lerpCam(t, s.cam);
  return <AbsoluteFill style={{ background: "#07080a", overflow: "hidden", filter: s.dark ? "brightness(0.72)" : undefined }}>
    <Img src={staticFile(s.bg)} style={{ width: W, height: H, position: "absolute" }} />
    <div style={{ position: "absolute", left: W / 2 - cx * sc, top: H / 2 - cy * sc, width: s.w * sc, height: s.h * sc, boxShadow: "0 0 60px rgba(0,0,0,0.6)" }}>
      <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%" }} />
    </div>
    <Vignette s={0.5} />
  </AbsoluteFill>;
};

const Spot: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const t = useCurrentFrame() / FPS;
  const z = interpolate(t, [0, dur], s.z, { easing: ease });
  const lit = interpolate(t, [s.litAt - 0.1, s.litAt + 0.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const st = { width: W, height: H, position: "absolute" as const, transform: `scale(${z})`, transformOrigin: "50% 50%" };
  return <AbsoluteFill style={{ background: "#0c0b0a", overflow: "hidden" }}>
    <Img src={staticFile(s.plain)} style={st} />
    <Img src={staticFile(s.lit)} style={{ ...st, opacity: lit }} />
  </AbsoluteFill>;
};

const SubButton: React.FC<{ u: number }> = ({ u }) => {
  // u: seconds since the button appeared
  const up = interpolate(u, [0, 0.35], [140, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.6)) });
  const click = u > 1.45;
  const cx = interpolate(u, [0.5, 1.35], [1050, 455], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const cy = interpolate(u, [0.5, 1.35], [1100, 960], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const press = u > 1.38 && u < 1.52 ? 0.94 : 1;
  return <>
    <div style={{ position: "absolute", left: 300, top: 920 + up, display: "flex", alignItems: "center", gap: 18, transform: `scale(${press})`, transformOrigin: "left center" }}>
      <div style={{ background: click ? "#3a3a3a" : BLUE, color: "#fff", fontFamily: "Anton", fontSize: 34, letterSpacing: 2, padding: "12px 30px", borderRadius: 40, boxShadow: "0 6px 24px rgba(0,0,0,0.5)" }}>{click ? "SUBSCRIBED" : "SUBSCRIBE"}</div>
      {click && <svg width="40" height="40" viewBox="0 0 24 24" style={{ transform: `rotate(${Math.sin((u - 1.45) * 30) * 18 * Math.max(0, 1 - (u - 1.45) * 2)}deg)` }}>
        <path fill="#f2efe8" d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 0 0-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1l-2-2z" /></svg>}
    </div>
    {u > 0.5 && u < 2.6 && <svg width="34" height="46" viewBox="0 0 17 23" style={{ position: "absolute", left: cx, top: cy }}>
      <path d="M1 1 L1 18 L5.5 14 L8.5 21 L11 20 L8 13 L14 13 Z" fill="#fff" stroke="#000" strokeWidth="1.2" /></svg>}
  </>;
};

const SubPop: React.FC<{ dur: number }> = ({ dur }) => {
  const t = useCurrentFrame() / FPS;
  const o = interpolate(t, [dur - 0.4, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: o }}><SubButton u={t} /></AbsoluteFill>;
};

const End: React.FC<{ subAt: number; dur: number }> = ({ subAt, dur }) => {
  const t = useCurrentFrame() / FPS;
  const wm = interpolate(t, [0.5, 1.1, subAt - 0.2, subAt + 0.3], [0, 1, 1, 0.35], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const u = t - subAt;
  const out = interpolate(t, [dur - 0.5, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#000", opacity: out }}>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: wm }}>
      <div style={{ fontFamily: "Anton", fontSize: 64, letterSpacing: 6, color: "#f2efe8" }}>HISTORY <span style={{ color: BLUE }}>OUTSCALED</span></div>
    </AbsoluteFill>
    {u > 0 && <SubButton u={u} />}
  </AbsoluteFill>;
};

const Shot: React.FC<{ s: any }> = ({ s }) => {
  const dur = s.b - s.a;
  switch (s.kind) {
    case "film": return <Film s={s} />;
    case "photo": return <Photo s={s} />;
    case "spot": return <Spot s={s} dur={dur} />;
    case "end": return <End subAt={s.subAt} dur={dur} />;
    default: return <AbsoluteFill style={{ background: "#000" }} />;
  }
};

// the blue flash: a 4-frame blue-white flash and a short shake, locked to the spoken word
const flashAt = (f: number) => {
  for (const x of tl.flashes) { const d = f - Math.round(x * FPS); if (d >= 0 && d < 12) return d; }
  return -1;
};

const Long: React.FC = () => {
  const f = useCurrentFrame();
  const d = flashAt(f);
  const shake = d >= 0 && d < 10 ? (10 - d) * 1.4 : 0;
  const sx = shake * (random(`sx${f}`) - 0.5) * 2, sy = shake * (random(`sy${f}`) - 0.5) * 2;
  const fl = d >= 0 && d < 5 ? [0.8, 0.55, 0.3, 0.12, 0.04][d] : 0;
  const subF = Math.round(tl.sub.t * FPS);
  return <AbsoluteFill style={{ background: "#000" }}>
    <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px)` }}>
      {tl.shots.map((s: any, i: number) => (
        <Sequence key={i} from={Math.round(s.a * FPS)} durationInFrames={Math.max(1, Math.round(s.b * FPS) - Math.round(s.a * FPS))}><Shot s={s} /></Sequence>
      ))}
    </AbsoluteFill>
    <AbsoluteFill style={{ background: "#cfe4ff", opacity: fl, pointerEvents: "none" }} />
    <Grain />
    <Sequence from={subF} durationInFrames={Math.round(tl.sub.dur * FPS)}><SubPop dur={tl.sub.dur} /></Sequence>
    <Audio src={staticFile("mix.wav")} />
  </AbsoluteFill>;
};

const Root: React.FC = () => <Composition id="Long" component={Long} durationInFrames={Math.round(tl.end * FPS)} fps={FPS} width={W} height={H} />;
registerRoot(Root);
