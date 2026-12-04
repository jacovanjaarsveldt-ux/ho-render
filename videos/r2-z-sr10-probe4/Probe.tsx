import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition, staticFile } from "remotion";
import TL from "./timeline.json";
// Thu 10 Dec SR probe (no local ffmpeg). Each page: grid of 3x6 whole-frame tiles, or 2x2 real 9:16 crops (cx = crop centre 0-1).
// tile = {u: url, fs: start s in that url, t: label s, fw, fh, cx?}
type T = { u: string; fs: number; t: number; fw: number; fh: number; cx?: number; lab?: string };
const Tile: React.FC<{ s: T; x: number; y: number; w: number; h: number; crop: boolean }> = ({ s, x, y, w, h, crop }) => {
  const k = crop ? h / s.fh : w / s.fw; const vw = s.fw * k, vh = s.fh * k;
  const left = crop ? -Math.max(0, Math.min(vw - w, (s.cx ?? 0.5) * vw - w / 2)) : 0;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", background: "#000" }}>
    <OffthreadVideo src={s.u.startsWith("clips/") ? staticFile(s.u) : s.u} muted startFrom={Math.max(0, Math.round(s.fs * 30))} style={{ position: "absolute", left, top: 0, width: vw, height: vh, maxWidth: "none" }} />
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 28, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{s.lab ?? s.t.toFixed(1)}</div>
  </div>;
};
const Page: React.FC<{ p: any }> = ({ p }) => {
  if (p.kind === "grid") return <AbsoluteFill style={{ background: "#222" }}>{p.tiles.map((s: T, i: number) => <Tile key={i} s={s} x={(i % 3) * 360} y={Math.floor(i / 3) * 320} w={360} h={270} crop={false} />)}</AbsoluteFill>;
  return <AbsoluteFill style={{ background: "#222" }}>{p.tiles.map((s: T, i: number) => <Tile key={i} s={s} x={(i % 2) * 540} y={Math.floor(i / 2) * 960} w={540} h={960} crop />)}</AbsoluteFill>;
};
const P: React.FC = () => <AbsoluteFill>{(TL as any).pages.map((p: any, i: number) => <Sequence key={i} from={i * 30} durationInFrames={30}><Page p={p} /></Sequence>)}</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={30 * (TL as any).pages.length} fps={30} width={1080} height={1920} />);
