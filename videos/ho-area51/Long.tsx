// History Outscaled long: The Real Secret of Area 51 Was Worse Than Aliens (10 Dec 2026). Built from sr-burns-1908/sample-v2/Sample.tsx.
// Real archive only: film, photos, maps, at most 6 page moments (spotlight on the real printed line). No typed cards, no captions.
// Reads timeline.json (build_tl.py). Only typed text: the channel name and the subscribe button.
import React from "react";
import { AbsoluteFill, Audio, Composition, Easing, Img, interpolate, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame, random } from "remotion";
import TL from "./timeline.json";

const FPS = 30;
const tl = TL as any;
const W = 1920, H = 1080;
const BLUE = "#168AFF";
const ease = Easing.bezier(0.45, 0, 0.25, 1);
const anton = new FontFace("Anton", `url(${staticFile("Anton.woff2")})`);
if (typeof document !== "undefined") { anton.load().then((f) => (document as any).fonts.add(f)); }

const lerpCam = (t: number, cam: number[][]) => {
  if (t <= cam[0][0]) return cam[0].slice(1);
  for (let i = 0; i < cam.length - 1; i++) {
    const [t0, ...a] = cam[i], [t1, ...b] = cam[i + 1];
    if (t <= t1) { const k = ease((t - t0) / (t1 - t0)); return a.map((v, j) => v + (b[j] - v) * k); }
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

const FILMGRADE = "grayscale(1) contrast(1.12) brightness(0.98)";
const Film: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const flick = 1 + (random(`fl${f}`) - 0.5) * 0.04;
  const fw = Math.min(W, Math.round(H * s.ar));
  const z = s.z ? interpolate(t, [0, dur], s.z) : 1;            // slow push on a film shot (never past its sharpness)
  const grade = s.color ? `saturate(0.55) contrast(1.05) brightness(${flick})` : `${FILMGRADE} brightness(${flick})`;
  return <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
    <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: s.o ? `${s.o[0] * 100}% ${s.o[1] * 100}%` : "50% 50%" }}>
      <OffthreadVideo src={staticFile(s.src)} startFrom={Math.round(s.at * FPS)} muted playbackRate={s.rate || 1}
        style={{ position: "absolute", height: H, width: fw, left: (W - fw) / 2, top: 0, objectFit: "cover", filter: grade }} />
    </AbsoluteFill>
    <Vignette s={0.7} />
  </AbsoluteFill>;
};

const Photo: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const [sc, cx, cy] = lerpCam(t, s.cam);
  const shake = s.shake && f < 10 ? (10 - f) * 1.4 : 0;
  const sx = shake * (random(`sx${f}`) - 0.5) * 2, sy = shake * (random(`sy${f}`) - 0.5) * 2;
  const flash = s.flash && f < 4 ? [0.7, 0.4, 0.18, 0.05][f] : 0;
  const fin = s.fadeIn ? interpolate(t, [0, s.fadeIn], [0, 1], { extrapolateRight: "clamp" }) : 1;
  return <AbsoluteFill style={{ background: "#0a0c10", overflow: "hidden" }}>
    <Img src={staticFile(s.bg)} style={{ position: "absolute", width: W, height: H }} />
    <div style={{ position: "absolute", left: W / 2 - cx * sc + sx, top: H / 2 - cy * sc + sy, width: s.w * sc, height: s.h * sc, opacity: fin,
      filter: s.dark ? "brightness(0.8)" : undefined }}>
      <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%" }} />
    </div>
    <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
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

const Button: React.FC<{ u: number; x: number; y: number }> = ({ u, x, y }) => {
  // u: seconds since the button appeared. Rises in, a cursor comes up and clicks it, it turns grey with a ringing bell.
  const up = interpolate(u, [0, 0.35], [140, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.6)) });
  const click = u > 1.45;
  const cx = interpolate(u, [0.5, 1.35], [x + 750, x + 155], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const cy = interpolate(u, [0.5, 1.35], [y + 180, y + 40], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const press = u > 1.38 && u < 1.52 ? 0.94 : 1;
  return <>
    <div style={{ position: "absolute", left: x, top: y + up, display: "flex", alignItems: "center", gap: 18, transform: `scale(${press})`, transformOrigin: "left center" }}>
      <div style={{ background: click ? "#3a3a3a" : BLUE, color: "#fff", fontFamily: "Anton", fontSize: 34, letterSpacing: 2, padding: "12px 30px", borderRadius: 40, boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}>{click ? "SUBSCRIBED" : "SUBSCRIBE"}</div>
      {click && <svg width="40" height="40" viewBox="0 0 24 24" style={{ transform: `rotate(${Math.sin((u - 1.45) * 30) * 18 * Math.max(0, 1 - (u - 1.45) * 2)}deg)` }}>
        <path fill="#f2efe8" d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 0 0-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1l-2-2z" /></svg>}
    </div>
    {u > 0.5 && u < 2.6 && <svg width="34" height="46" viewBox="0 0 17 23" style={{ position: "absolute", left: cx, top: cy }}>
      <path d="M1 1 L1 18 L5.5 14 L8.5 21 L11 20 L8 13 L14 13 Z" fill="#fff" stroke="#000" strokeWidth="1.2" /></svg>}
  </>;
};

const SubPop: React.FC<{ dur: number }> = ({ dur }) => {
  const t = useCurrentFrame() / FPS;
  const out = interpolate(t, [dur - 0.4, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: out, pointerEvents: "none" }}><Button u={t} x={110} y={900} /></AbsoluteFill>;
};

const End: React.FC<{ subAt: number; dur: number }> = ({ subAt, dur }) => {
  const t = useCurrentFrame() / FPS;
  const wm = interpolate(t, [0.5, 1.1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const u = t - subAt;
  const out = interpolate(t, [dur - 0.5, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#000", opacity: out }}>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: wm }}>
      <div style={{ fontFamily: "Anton", fontSize: 72, letterSpacing: 6, color: "#f2efe8", marginTop: -80 }}>HISTORY <span style={{ color: BLUE }}>OUTSCALED</span></div>
    </AbsoluteFill>
    {u > 0 && <Button u={u} x={W / 2 - 150} y={600} />}
  </AbsoluteFill>;
};

const Shot: React.FC<{ s: any }> = ({ s }) => {
  const dur = s.b - s.a;
  switch (s.kind) {
    case "film": return <Film s={s} dur={dur} />;
    case "photo": return <Photo s={s} dur={dur} />;
    case "spot": return <Spot s={s} dur={dur} />;
    case "end": return <End subAt={s.subAt} dur={dur} />;
    default: return <AbsoluteFill style={{ background: "#000" }} />;
  }
};

const fr = (x: number) => Math.round(x * FPS);
const Long: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  {tl.shots.map((s: any, i: number) => (
    <Sequence key={i} from={fr(s.a)} durationInFrames={Math.max(1, fr(s.b) - fr(s.a))}><Shot s={s} /></Sequence>
  ))}
  <Grain />
  {tl.sub && <Sequence from={fr(tl.sub.t)} durationInFrames={fr(tl.sub.dur)}><SubPop dur={tl.sub.dur} /></Sequence>}
  <Audio src={staticFile("mix.wav")} />
</AbsoluteFill>;

const Root: React.FC = () => <>
  <Composition id="Long" component={Long} durationInFrames={fr(tl.end)} fps={FPS} width={W} height={H} />
</>;
registerRoot(Root);
