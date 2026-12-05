import React from "react";
import * as RR from "remotion";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition, staticFile } from "remotion";
const H5: any = (RR as any).Html5Video ?? (RR as any).Video; // Chrome range requests on the 3.1 GB file (no server cut)
import TL from "./timeline.json";
// SR batch-1 probe (5 Dec, zero local ffmpeg). Pages of 1 s (30 frames); stills.mjs grabs frame 15 of each page, so startFrom = (fs - 0.5) s.
// grid page: 2x4 whole-frame tiles 540x405 with 9:16 guide boxes (bx = [[cx, cy, ch], ...] in source px fractions/px).
// crop page: 2x2 real 9:16 crops 540x960 (cx, cy as 0-1 centre, ch = crop height in source px).
type T = { u: string; fs: number; fw: number; fh: number; cx?: number; cy?: number; ch?: number; lab: string; bx?: number[][] };
const src = (u: string) => (u.startsWith("clips/") ? staticFile(u) : u);
const Grid: React.FC<{ s: T; x: number; y: number }> = ({ s, x, y }) => {
  const w = 540, h = 405, k = Math.min(w / s.fw, h / s.fh), vw = s.fw * k, vh = s.fh * k;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", background: "#000" }}>
    {(s as any).h5 === false ? <OffthreadVideo src={src(s.u)} muted startFrom={Math.max(0, Math.round((s.fs - 0.5) * 30))} style={{ position: "absolute", left: (w - vw) / 2, top: (h - vh) / 2, width: vw, height: vh, maxWidth: "none" }} /> : <H5 delayRenderTimeoutInMilliseconds={120000} delayRenderRetries={3} src={src(s.u)} muted startFrom={Math.max(0, Math.round((s.fs - 0.5) * 30))} style={{ position: "absolute", left: (w - vw) / 2, top: (h - vh) / 2, width: vw, height: vh, maxWidth: "none" }} />}
    {(s.bx ?? []).map((b, i) => { const ch = b[2] * k, cw = ch * 9 / 16; return <div key={i} style={{ position: "absolute", left: (w - vw) / 2 + b[0] * vw - cw / 2, top: (h - vh) / 2 + b[1] * vh - ch / 2, width: cw, height: ch, border: `2px solid ${i ? "#0ff" : "#f0f"}` }} />; })}
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 26, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{s.lab}</div>
  </div>;
};
const Crop: React.FC<{ s: T; x: number; y: number }> = ({ s, x, y }) => {
  const w = 540, h = 960, ch = s.ch ?? s.fh, k = h / ch, vw = s.fw * k, vh = s.fh * k;
  const left = -Math.max(0, Math.min(vw - w, (s.cx ?? 0.5) * vw - w / 2));
  const top = -Math.max(0, Math.min(vh - h, (s.cy ?? 0.5) * vh - h / 2));
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", background: "#000" }}>
    {(s as any).h5 ? <H5 src={src(s.u)} muted delayRenderTimeoutInMilliseconds={120000} delayRenderRetries={3} startFrom={Math.max(0, Math.round((s.fs - 0.5) * 30))} style={{ position: "absolute", left, top, width: vw, height: vh, maxWidth: "none", filter: "contrast(1.1)" }} /> : <OffthreadVideo src={src(s.u)} muted startFrom={Math.max(0, Math.round((s.fs - 0.5) * 30))} style={{ position: "absolute", left, top, width: vw, height: vh, maxWidth: "none", filter: "contrast(1.1)" }} />}
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 26, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{s.lab}</div>
  </div>;
};
const Page: React.FC<{ p: any }> = ({ p }) => <AbsoluteFill style={{ background: "#222" }}>
  {p.kind === "grid" ? p.tiles.map((s: T, i: number) => <Grid key={i} s={s} x={(i % 2) * 540} y={Math.floor(i / 2) * 480} />)
    : p.tiles.map((s: T, i: number) => <Crop key={i} s={s} x={(i % 2) * 540} y={Math.floor(i / 2) * 960} />)}
</AbsoluteFill>;
const P: React.FC = () => <AbsoluteFill>{(TL as any).pages.map((p: any, i: number) => <Sequence key={i} from={i * 30} durationInFrames={30}><Page p={p} /></Sequence>)}</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={30 * (TL as any).pages.length} fps={30} width={1080} height={1920} />);
