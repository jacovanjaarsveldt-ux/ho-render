import React from "react";
import * as R from "remotion";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition } from "remotion";
import TL from "./timeline.json";
// Tue 8 Dec HO builder: cloud picture-gate probe. Each shot = one page. kind full = real 9:16 cover crop; kind grid = 3x3 contain tiles of several in-points.
const V: any = (R as any).Html5Video ?? (R as any).Video;
const FPS = 30; const f = (s: number) => Math.round(s * FPS);
const tl = TL as any;
const Tile: React.FC<{ src: string; t: number; off: boolean; fit: string; pos?: string }> = ({ src, t, off, fit, pos }) =>
  off ? <OffthreadVideo src={src} startFrom={f(t)} muted style={{ width: "100%", height: "100%", objectFit: fit as any, objectPosition: pos ?? "50% 50%" }} />
      : <V src={src} startFrom={f(t)} muted style={{ width: "100%", height: "100%", objectFit: fit, objectPosition: pos ?? "50% 50%" }} />;
const Page: React.FC<{ s: any }> = ({ s }) => {
  if (s.kind === "full") return <AbsoluteFill style={{ background: "#000" }}><Tile src={s.src} t={s.t} off={!!s.off} fit="cover" pos={s.pos} />
    <div style={{ position: "absolute", top: 20, left: 20, color: "#ff0", fontSize: 44, textShadow: "0 0 6px #000" }}>{s.label}</div></AbsoluteFill>;
  return <AbsoluteFill style={{ background: "#222", flexDirection: "row", flexWrap: "wrap" }}>
    {(s.ts as number[]).map((t, i) => <div key={i} style={{ width: 360, height: 640, position: "relative", overflow: "hidden" }}>
      <Tile src={s.src} t={t} off={!!s.off} fit="contain" />
      <div style={{ position: "absolute", top: 8, left: 8, color: "#ff0", fontSize: 40, textShadow: "0 0 6px #000" }}>{t}s</div></div>)}
  </AbsoluteFill>;
};
const P: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  {(tl.shots as any[]).map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}><Page s={s} /></Sequence>)}
</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={f(tl.end)} fps={FPS} width={1080} height={1920} />);
