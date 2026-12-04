import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition } from "remotion";
import TL from "./timeline.json";
// Probe pages (no local ffmpeg). page = {url, fw, fh, kind: "grid"|"crop", ts: number[], cx?: number[]}
// grid: 3x6 whole-frame tiles; crop: 2x2 real 9:16 crops (full film height) centred at cx (0..1).
const Tile: React.FC<{ u: string; fw: number; fh: number; t: number; x: number; y: number; w: number; h: number; crop?: boolean; cx?: number }> = ({ u, fw, fh, t, x, y, w, h, crop, cx }) => {
  const k = crop ? h / fh : w / fw; const vw = fw * k, vh = fh * k;
  const left = crop ? -Math.max(0, Math.min(vw - w, (cx ?? 0.5) * vw - w / 2)) : 0;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", background: "#000" }}>
    <OffthreadVideo src={u} muted delayRenderTimeoutInMilliseconds={900000} startFrom={Math.max(0, Math.round(t * 30))} style={{ position: "absolute", left, top: 0, width: vw, height: vh, maxWidth: "none" }} />
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 30, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{t.toFixed(1)}</div>
  </div>;
};
const Page: React.FC<{ p: any }> = ({ p }) => {
  if (p.kind === "grid") return <AbsoluteFill style={{ background: "#222" }}>{p.ts.map((t: number, i: number) => { const w = 360, h = Math.round(360 * p.fh / p.fw); return <Tile key={i} u={p.url} fw={p.fw} fh={p.fh} t={t} x={(i % 3) * 360} y={Math.floor(i / 3) * (h + 4)} w={w} h={h} />; })}</AbsoluteFill>;
  return <AbsoluteFill style={{ background: "#222" }}>{p.ts.map((t: number, i: number) => <Tile key={i} u={p.url} fw={p.fw} fh={p.fh} t={t} x={(i % 2) * 540} y={Math.floor(i / 2) * 960} w={540} h={960} crop cx={p.cx?.[i]} />)}</AbsoluteFill>;
};
const P: React.FC = () => <AbsoluteFill>{(TL as any).pages.map((p: any, i: number) => <Sequence key={i} from={i * 30} durationInFrames={30}><Page p={p} /></Sequence>)}</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={30 * (TL as any).pages.length} fps={30} width={1080} height={1920} />);
