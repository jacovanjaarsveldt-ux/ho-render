// Burns 1908 long, 60-90 s sample in the new style (8 Dec 2026). Footage and photos lead; real pages only in Jaco's picked styles
// (09 microfilm, 10 masthead, 12 shallow focus, 01 anchor word, 03 spotlight). No burned-in captions. Reads timeline.json (build_tl.py).
import React from "react";
import { AbsoluteFill, Audio, Composition, Easing, Freeze, Img, interpolate, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame, random } from "remotion";
import TL from "./timeline.json";

const FPS = 30;
const tl = TL as any;
const W = 1920, H = 1080;
const ease = Easing.bezier(0.45, 0, 0.25, 1);
const anton = new FontFace("Anton", `url(${staticFile("Anton.woff2")})`);
if (typeof document !== "undefined") { anton.load().then((f) => (document as any).fonts.add(f)); }

const lerpCam = (t: number, cam: number[][]) => {
  // cam: [[t, scale, cx, cy], ...] in source px
  if (t <= cam[0][0]) return cam[0].slice(1);
  for (let i = 0; i < cam.length - 1; i++) {
    const [t0, ...a] = cam[i], [t1, ...b] = cam[i + 1];
    if (t <= t1) { const k = ease((t - t0) / (t1 - t0)); return a.map((v, j) => v + (b[j] - v) * k); }
  }
  return cam[cam.length - 1].slice(1);
};

const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "overlay", opacity: 0.22 }}>
    <svg width={W} height={H}><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 12} /><feColorMatrix type="saturate" values="0" /></filter>
      <rect width={W} height={H} filter="url(#g)" /></svg>
  </AbsoluteFill>;
};
const Vignette: React.FC<{ s?: number }> = ({ s = 0.55 }) =>
  <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,${s}) 100%)` }} />;

const FILMGRADE = "grayscale(1) sepia(0.22) contrast(1.12) brightness(0.98)";
const Film: React.FC<{ at: number; dur: number }> = ({ at, dur }) => {
  const f = useCurrentFrame();
  const flick = 1 + (random(`fl${f}`) - 0.5) * 0.05;
  return <AbsoluteFill style={{ background: "#000" }}>
    <OffthreadVideo src={staticFile("film/burns.mp4")} startFrom={Math.round(at * FPS)} muted
      style={{ position: "absolute", height: H, width: 1440, left: 240, top: 0, filter: `${FILMGRADE} brightness(${flick})` }} />
    <Vignette s={0.7} />
  </AbsoluteFill>;
};
const FreezeShot: React.FC<{ at: number; dur: number; fadeOut: number }> = ({ at, dur, fadeOut }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const o = interpolate(t, [dur - fadeOut - 1.0, dur - 1.0], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const z = interpolate(t, [0, dur], [1, 1.06]);
  return <AbsoluteFill style={{ background: "#000" }}>
    <AbsoluteFill style={{ opacity: o, transform: `scale(${z})` }}>
      <Freeze frame={0}><OffthreadVideo src={staticFile("film/burns.mp4")} startFrom={Math.round(at * FPS)} muted
        style={{ position: "absolute", height: H, width: 1440, left: 240, top: 0, filter: FILMGRADE }} /></Freeze>
    </AbsoluteFill>
    <Vignette s={0.75} />
  </AbsoluteFill>;
};

const Push: React.FC<{ src: string; dur: number; z: number[]; o?: number[] }> = ({ src, dur, z, o = [0.5, 0.5] }) => {
  const t = useCurrentFrame() / FPS;
  const s = interpolate(t, [0, dur], z, { easing: ease });
  return <AbsoluteFill style={{ background: "#0c0b0a", overflow: "hidden" }}>
    <Img src={staticFile(src)} style={{ width: W, height: H, transform: `scale(${s})`, transformOrigin: `${o[0] * 100}% ${o[1] * 100}%` }} />
  </AbsoluteFill>;
};

const Cam: React.FC<{ src: string; w: number; h: number; cam: number[][]; filter?: string; children?: React.ReactNode }> = ({ src, w, h, cam, filter, children }) => {
  const t = useCurrentFrame() / FPS;
  const [s, cx, cy] = lerpCam(t, cam);
  return <AbsoluteFill style={{ background: "#0c0b0a", overflow: "hidden" }}>
    <div style={{ position: "absolute", left: W / 2 - cx * s, top: H / 2 - cy * s, width: w * s, height: h * s }}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", filter }} />
      {children ? <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, transform: `scale(${s})`, transformOrigin: "0 0" }}>{children}</div> : null}
    </div>
  </AbsoluteFill>;
};

const MapShot: React.FC<{ s: any; dur: number }> = ({ s }) => {
  const t = useCurrentFrame() / FPS;
  const [sc] = lerpCam(t, s.cam);
  const pinT = t - 1.7;
  const drop = interpolate(pinT, [0, 0.25], [-60, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(2)) });
  const ring = pinT > 0.2 ? ((pinT - 0.2) % 1.2) / 1.2 : 0;
  const r = 9 / sc;  // pin radius in map px, so it is 9 screen px
  return <Cam src={s.src} w={s.w} h={s.h} cam={s.cam} filter="sepia(0.15) contrast(1.05) brightness(0.95)">
    {pinT > 0 && <svg width={s.w} height={s.h} style={{ position: "absolute", overflow: "visible" }}>
      <circle cx={s.pin[0]} cy={s.pin[1]} r={r * (1 + 4 * ring)} fill="none" stroke="#e8231f" strokeWidth={2.5 / sc} opacity={1 - ring} />
      <circle cx={s.pin[0]} cy={s.pin[1] + drop / sc} r={r} fill="#e8231f" stroke="#2a0606" strokeWidth={1.5 / sc} />
    </svg>}
  </Cam>;
};

const Clash: React.FC<{ impact: number; dur: number }> = ({ impact, dur }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const inE = Easing.out(Easing.cubic);
  // x of each figure's left edge: enter, square off, lunge, rebound
  const bx = t < impact - 0.32 ? interpolate(t, [0, 0.55, impact - 0.32], [-700, 250, 300], { easing: inE, extrapolateRight: "clamp" })
    : t < impact ? interpolate(t, [impact - 0.32, impact], [300, 455], { easing: Easing.in(Easing.quad) })
    : interpolate(t, [impact, impact + 0.5], [455, 400], { easing: inE, extrapolateRight: "clamp" });
  const jx = t < impact - 0.32 ? interpolate(t, [0, 0.55, impact - 0.32], [2100, 1190, 1150], { easing: inE, extrapolateRight: "clamp" })
    : t < impact ? interpolate(t, [impact - 0.32, impact], [1150, 975], { easing: Easing.in(Easing.quad) })
    : interpolate(t, [impact, impact + 0.5], [975, 1040], { easing: inE, extrapolateRight: "clamp" });
  const since = f - Math.round(impact * FPS);
  const shake = since >= 0 && since < 10 ? (10 - since) * 1.6 : 0;
  const sx = shake * (random(`sx${f}`) - 0.5) * 2, sy = shake * (random(`sy${f}`) - 0.5) * 2;
  const flash = since >= 0 && since < 4 ? [0.75, 0.45, 0.2, 0.05][since] : 0;
  const z = interpolate(t, [impact, dur], [1.0, 1.06], { extrapolateLeft: "clamp" });
  const sh = "drop-shadow(0 28px 34px rgba(0,0,0,0.65))";
  return <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
    <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px) scale(${z})` }}>
      <Img src={staticFile("img/clash_bg.jpg")} style={{ width: W, height: H }} />
      <Img src={staticFile("img/burns_cut.png")} style={{ position: "absolute", height: 880, left: bx, top: 150, filter: `grayscale(1) contrast(1.05) brightness(0.9) ${sh}` }} />
      <Img src={staticFile("img/johnson_cut.png")} style={{ position: "absolute", height: 960, left: jx, top: 100, filter: `grayscale(1) contrast(1.3) brightness(1.02) ${sh}` }} />
    </AbsoluteFill>
    <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
    <Vignette s={0.6} />
  </AbsoluteFill>;
};

const Spot: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const t = useCurrentFrame() / FPS;
  const z = interpolate(t, [0, dur], s.z, { easing: ease });
  const lit = interpolate(t, [s.litAt - 0.1, s.litAt + 0.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const st = { width: W, height: H, position: "absolute" as const, transform: `scale(${z})`, transformOrigin: "50% 46%" };
  return <AbsoluteFill style={{ background: "#0c0b0a", overflow: "hidden" }}>
    <Img src={staticFile(s.plain)} style={st} />
    <Img src={staticFile(s.lit)} style={{ ...st, opacity: lit }} />
  </AbsoluteFill>;
};

const Anchor: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const t = useCurrentFrame() / FPS;
  const k = s.za + (s.zb - s.za) * (t / dur);   // one continuous push across all pages, centred on the word
  const z = 1 + 0.12 * k;
  return <AbsoluteFill style={{ background: "#0c0b0a", overflow: "hidden" }}>
    <Img src={staticFile(s.src)} style={{ width: W, height: H, transform: `scale(${z})`, transformOrigin: "50% 50%" }} />
  </AbsoluteFill>;
};

const Microfilm: React.FC<{ src: string; dur: number }> = ({ src, dur }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const y = interpolate(t, [0, 0.5, dur], [70, 0, -40], { easing: ease });   // the reel winds in, then creeps
  const fl = 1 + (random(`m${Math.floor(f / 2)}`) - 0.5) * 0.04;
  return <AbsoluteFill style={{ background: "#050706", overflow: "hidden" }}>
    <Img src={staticFile(src)} style={{ width: W, height: H, transform: `translateY(${y}px) scale(1.06)`, filter: `brightness(${fl})` }} />
  </AbsoluteFill>;
};

const End: React.FC<{ subAt: number; dur: number }> = ({ subAt, dur }) => {
  const t = useCurrentFrame() / FPS;
  const wm = interpolate(t, [0.5, 1.1, subAt - 0.2, subAt + 0.3], [0, 1, 1, 0.35], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const u = t - subAt;
  const up = interpolate(u, [0, 0.35], [140, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.6)) });
  const click = u > 1.45;
  const cx = interpolate(u, [0.5, 1.35], [1050, 455], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const cy = interpolate(u, [0.5, 1.35], [1100, 960], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const press = u > 1.38 && u < 1.52 ? 0.94 : 1;
  const out = interpolate(t, [dur - 0.5, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#000", opacity: out }}>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: wm }}>
      <div style={{ fontFamily: "Anton", fontSize: 64, letterSpacing: 6, color: "#f2efe8" }}>SPORTS<span style={{ color: "#e8231f" }}>ROOM</span></div>
    </AbsoluteFill>
    {u > 0 && <div style={{ position: "absolute", left: 300, top: 920 + up, display: "flex", alignItems: "center", gap: 18, transform: `scale(${press})`, transformOrigin: "left center" }}>
      <div style={{ background: click ? "#3a3a3a" : "#e8231f", color: "#fff", fontFamily: "Anton", fontSize: 34, letterSpacing: 2, padding: "12px 30px", borderRadius: 40 }}>{click ? "SUBSCRIBED" : "SUBSCRIBE"}</div>
      {click && <svg width="40" height="40" viewBox="0 0 24 24" style={{ transform: `rotate(${Math.sin((u - 1.45) * 30) * 18 * Math.max(0, 1 - (u - 1.45) * 2)}deg)` }}>
        <path fill="#f2efe8" d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 0 0-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1l-2-2z" /></svg>}
    </div>}
    {u > 0.5 && u < 2.6 && <svg width="34" height="46" viewBox="0 0 17 23" style={{ position: "absolute", left: cx, top: cy }}>
      <path d="M1 1 L1 18 L5.5 14 L8.5 21 L11 20 L8 13 L14 13 Z" fill="#fff" stroke="#000" strokeWidth="1.2" /></svg>}
  </AbsoluteFill>;
};

const Shot: React.FC<{ s: any }> = ({ s }) => {
  const dur = s.b - s.a;
  switch (s.kind) {
    case "film": return <Film at={s.at} dur={dur} />;
    case "freeze": return <FreezeShot at={s.at} dur={dur} fadeOut={s.fadeOut} />;
    case "map": return <MapShot s={s} dur={dur} />;
    case "clash": return <Clash impact={s.impact} dur={dur} />;
    case "img": return <Push src={s.src} dur={dur} z={s.z} o={s.o} />;
    case "spot": return <Spot s={s} dur={dur} />;
    case "pano": return <Cam src={s.src} w={s.w} h={s.h} cam={s.cam} filter="sepia(0.2) contrast(1.06)" />;
    case "anchor": return <Anchor s={s} dur={dur} />;
    case "microfilm": return <Microfilm src={s.src} dur={dur} />;
    case "end": return <End subAt={s.subAt} dur={dur} />;
    default: return <AbsoluteFill style={{ background: "#000" }} />;
  }
};

const Sample: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  {tl.shots.map((s: any, i: number) => (
    <Sequence key={i} from={Math.round(s.a * FPS)} durationInFrames={Math.max(1, Math.round(s.b * FPS) - Math.round(s.a * FPS))}><Shot s={s} /></Sequence>
  ))}
  <Grain />
  <Audio src={staticFile("mix.wav")} />
</AbsoluteFill>;

const Root: React.FC = () => <Composition id="Sample" component={Sample} durationInFrames={Math.round(tl.end * FPS)} fps={FPS} width={W} height={H} />;
registerRoot(Root);
