// SR long: Jack Dempsey (Dec 2026). Built from sr-burns-1908/sample-v2/Sample.tsx (the approved style): real film, photos, the Bellows
// painting and at most 6 real newspaper moments. Nothing typed on screen except the HISTORY OUTSCALED end card and the subscribe button.
// Reads timeline.json (build_tl.py). Films are fetched onto the render runner by films.json (scripts/fetch-films.mjs).
import React from "react";
import { AbsoluteFill, Composition, Easing, Freeze, Img, interpolate, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame, random } from "remotion";
import TL from "./timeline.json";

const FPS = 30;
const tl = TL as any;
const W = 1920, H = 1080;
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
  return <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "overlay", opacity: 0.22 }}>
    <svg width={W} height={H}><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 12} /><feColorMatrix type="saturate" values="0" /></filter>
      <rect width={W} height={H} filter="url(#g)" /></svg>
  </AbsoluteFill>;
};
const Vignette: React.FC<{ s?: number }> = ({ s = 0.55 }) =>
  <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,${s}) 100%)` }} />;

const FILMGRADE = "grayscale(1) sepia(0.22) contrast(1.12) brightness(0.98)";
// film frame: crop = [x, y, w, h] as fractions of the source frame (keeps logos, captions and timecode strips out); the crop fills a
// 1440x1080 window (4:3) centred and pillarboxed. z = [z0, z1] slow push over the shot. rate = playback rate (slow motion < 1).
const FilmFrame: React.FC<{ s: any; dur: number; still?: boolean }> = ({ s, dur, still }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const [cx, cy, cw, ch] = s.crop ?? [0, 0, 1, 1];
  const BW = 1440, BH = 1080;
  const vw = BW / cw, vh = BH / ch;
  const z = s.z ? interpolate(t, [0, dur], s.z, { easing: ease }) : 1;
  const flick = still ? 1 : 1 + (random(`fl${f}`) - 0.5) * 0.05;
  const v = <OffthreadVideo src={staticFile(`film/${s.film}.mp4`)} startFrom={Math.round(s.at * FPS)} playbackRate={s.rate ?? 1} muted
    style={{ position: "absolute", left: -cx * vw, top: -cy * vh, width: vw, height: vh, maxWidth: "none", filter: `${FILMGRADE} brightness(${flick})` }} />;
  return <AbsoluteFill style={{ background: "#000" }}>
    <div style={{ position: "absolute", left: (W - BW) / 2, top: 0, width: BW, height: BH, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${z})`, transformOrigin: `${(s.o ?? [0.5, 0.5])[0] * 100}% ${(s.o ?? [0.5, 0.5])[1] * 100}%` }}>
        {still ? <Freeze frame={0}>{v}</Freeze> : v}
      </div>
    </div>
    <Vignette s={0.7} />
  </AbsoluteFill>;
};
const FreezeShot: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const t = useCurrentFrame() / FPS;
  const o = s.fadeOut ? interpolate(t, [dur - s.fadeOut, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  return <AbsoluteFill style={{ background: "#000" }}><AbsoluteFill style={{ opacity: o }}><FilmFrame s={{ ...s, z: s.z ?? [1, 1.06] }} dur={dur} still /></AbsoluteFill></AbsoluteFill>;
};

// photo or painting of any shape: fitted whole over a dark blurred copy of itself, slow push to o
const Photo: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const t = useCurrentFrame() / FPS;
  const z = interpolate(t, [0, dur], s.z ?? [1, 1.08], { easing: ease });
  const o = s.o ?? [0.5, 0.5];
  const filt = s.color ? "contrast(1.04)" : "grayscale(1) sepia(0.2) contrast(1.08)";
  return <AbsoluteFill style={{ background: "#0c0b0a", overflow: "hidden" }}>
    <Img src={staticFile(s.src)} style={{ position: "absolute", width: W, height: H, objectFit: "cover", filter: `${filt} blur(38px) brightness(0.35)`, transform: "scale(1.15)" }} />
    <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: `${o[0] * 100}% ${o[1] * 100}%` }}>
      <Img src={staticFile(s.src)} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, objectFit: s.fill ? "cover" : "contain", objectPosition: s.pos ?? "50% 50%", filter: filt }} />
    </AbsoluteFill>
    <Vignette s={0.55} />
  </AbsoluteFill>;
};

// camera over a large image in its own pixels: cam = [[t, scale, cx, cy], ...]
const Cam: React.FC<{ s: any; filter?: string; children?: React.ReactNode }> = ({ s, filter, children }) => {
  const t = useCurrentFrame() / FPS;
  const [sc, cx, cy] = lerpCam(t, s.cam);
  return <AbsoluteFill style={{ background: "#0c0b0a", overflow: "hidden" }}>
    <div style={{ position: "absolute", left: W / 2 - cx * sc, top: H / 2 - cy * sc, width: s.w * sc, height: s.h * sc }}>
      <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", filter: filter ?? (s.color ? "contrast(1.04)" : "grayscale(1) sepia(0.2) contrast(1.08)") }} />
      {children}
    </div>
    <Vignette s={0.55} />
  </AbsoluteFill>;
};

// real newspaper page: shallow focus. The camera sits on one headline; everything outside the sharp band is blurred past reading and darkened.
const Page: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const t = useCurrentFrame() / FPS;
  const [sc, cx, cy] = lerpCam(t, s.cam);
  const box = { position: "absolute" as const, left: W / 2 - cx * sc, top: H / 2 - cy * sc, width: s.w * sc, height: s.h * sc };
  const tone = "grayscale(1) sepia(0.35) contrast(1.15) brightness(0.96)";
  const band = s.band ?? [0.5, 0.5, 0.42, 0.16];   // sharp ellipse centre x, y and radii, as fractions of the frame
  const mask = `radial-gradient(ellipse ${band[2] * 100}% ${band[3] * 100}% at ${band[0] * 100}% ${band[1] * 100}%, #000 55%, transparent 100%)`;
  const inT = interpolate(t, [0, 0.35], [0, 1], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#0c0b0a", overflow: "hidden", opacity: inT }}>
    <div style={box}><Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", filter: `${tone} blur(${s.blur ?? 9}px) brightness(0.55)` }} /></div>
    <AbsoluteFill style={{ WebkitMaskImage: mask, maskImage: mask }}>
      <div style={box}><Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", filter: tone }} /></div>
    </AbsoluteFill>
    <Vignette s={0.6} />
  </AbsoluteFill>;
};

const MapShot: React.FC<{ s: any }> = ({ s }) => {
  const t = useCurrentFrame() / FPS;
  const [sc] = lerpCam(t, s.cam);
  const pinT = t - (s.pinAt ?? 1.7);
  const drop = interpolate(pinT, [0, 0.25], [-60, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(2)) });
  const ring = pinT > 0.2 ? ((pinT - 0.2) % 1.2) / 1.2 : 0;
  const r = 9 / sc;
  return <Cam s={s} filter="sepia(0.15) contrast(1.05) brightness(0.95)">
    {pinT > 0 && <svg width={s.w} height={s.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `scale(${sc})`, transformOrigin: "0 0" }}>
      <circle cx={s.pin[0]} cy={s.pin[1]} r={r * (1 + 4 * ring)} fill="none" stroke="#e8231f" strokeWidth={2.5 / sc} opacity={1 - ring} />
      <circle cx={s.pin[0]} cy={s.pin[1] + drop / sc} r={r} fill="#e8231f" stroke="#2a0606" strokeWidth={1.5 / sc} />
    </svg>}
  </Cam>;
};

const SubButton: React.FC<{ u: number; x: number; y: number }> = ({ u, x, y }) => {
  const up = interpolate(u, [0, 0.35], [140, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.6)) });
  const click = u > 1.45;
  const cx = interpolate(u, [0.5, 1.35], [x + 750, x + 155], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const cy = interpolate(u, [0.5, 1.35], [y + 180, y + 40], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const press = u > 1.38 && u < 1.52 ? 0.94 : 1;
  return <>
    <div style={{ position: "absolute", left: x, top: y + up, display: "flex", alignItems: "center", gap: 18, transform: `scale(${press})`, transformOrigin: "left center" }}>
      <div style={{ background: click ? "#3a3a3a" : "#e8231f", color: "#fff", fontFamily: "Anton", fontSize: 34, letterSpacing: 2, padding: "12px 30px", borderRadius: 40, boxShadow: "0 6px 24px rgba(0,0,0,0.5)" }}>{click ? "SUBSCRIBED" : "SUBSCRIBE"}</div>
      {click && <svg width="40" height="40" viewBox="0 0 24 24" style={{ transform: `rotate(${Math.sin((u - 1.45) * 30) * 18 * Math.max(0, 1 - (u - 1.45) * 2)}deg)` }}>
        <path fill="#f2efe8" d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 0 0-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1l-2-2z" /></svg>}
    </div>
    {u > 0.5 && u < 2.6 && <svg width="34" height="46" viewBox="0 0 17 23" style={{ position: "absolute", left: cx, top: cy }}>
      <path d="M1 1 L1 18 L5.5 14 L8.5 21 L11 20 L8 13 L14 13 Z" fill="#fff" stroke="#000" strokeWidth="1.2" /></svg>}
  </>;
};

// mid-video subscribe pop-in: the end card's button, bottom left, over the picture, about 3.6 s, then drops away
const SubPop: React.FC<{ dur: number }> = ({ dur }) => {
  const t = useCurrentFrame() / FPS;
  const out = interpolate(t, [dur - 0.4, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: out }}><SubButton u={t} x={120} y={930} /></AbsoluteFill>;
};

const End: React.FC<{ subAt: number; dur: number }> = ({ subAt, dur }) => {
  const t = useCurrentFrame() / FPS;
  const wm = interpolate(t, [0.5, 1.1, subAt - 0.2, subAt + 0.3], [0, 1, 1, 0.35], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const u = t - subAt;
  const out = interpolate(t, [dur - 0.5, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#000", opacity: out }}>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: wm }}>
      <div style={{ fontFamily: "Anton", fontSize: 64, letterSpacing: 6, color: "#f2efe8" }}>HISTORY <span style={{ color: "#168AFF" }}>OUTSCALED</span></div>
    </AbsoluteFill>
    {u > 0 && <SubButton u={u} x={300} y={920} />}
  </AbsoluteFill>;
};

// cold-open channel line: the name small on black
const Name: React.FC<{ dur: number }> = ({ dur }) => {
  const t = useCurrentFrame() / FPS;
  const o = interpolate(t, [0.2, 0.7, dur - 0.5, dur], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#000", alignItems: "center", justifyContent: "center", opacity: o }}>
    <div style={{ fontFamily: "Anton", fontSize: 44, letterSpacing: 5, color: "#f2efe8" }}>HISTORY <span style={{ color: "#168AFF" }}>OUTSCALED</span></div>
  </AbsoluteFill>;
};

const Shot: React.FC<{ s: any }> = ({ s }) => {
  const dur = s.b - s.a;
  switch (s.kind) {
    case "film": return <FilmFrame s={s} dur={dur} />;
    case "freeze": return <FreezeShot s={s} dur={dur} />;
    case "photo": return <Photo s={s} dur={dur} />;
    case "cam": return <Cam s={s} />;
    case "page": return <Page s={s} dur={dur} />;
    case "map": return <MapShot s={s} />;
    case "name": return <Name dur={dur} />;
    case "end": return <End subAt={s.subAt} dur={dur} />;
    default: return <AbsoluteFill style={{ background: "#000" }} />;
  }
};

const Long: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  {tl.shots.map((s: any, i: number) => (
    <Sequence key={i} from={Math.round(s.a * FPS)} durationInFrames={Math.max(1, Math.round(s.b * FPS) - Math.round(s.a * FPS))}><Shot s={s} /></Sequence>
  ))}
  <Grain />
  {(tl.subpops ?? []).map((p: any, i: number) => <Sequence key={`sp${i}`} from={Math.round(p.a * FPS)} durationInFrames={Math.round((p.b - p.a) * FPS)}><SubPop dur={p.b - p.a} /></Sequence>)}
</AbsoluteFill>;

const Root: React.FC = () => <Composition id="Long" component={Long} durationInFrames={Math.round(tl.end * FPS)} fps={FPS} width={W} height={H} />;
registerRoot(Root);
