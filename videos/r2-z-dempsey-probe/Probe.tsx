import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition } from "remotion";
import TL from "./timeline.json";
// Dempsey-Sharkey probe (no local ffmpeg). Each page = 1 s. Page kinds: g = 3x6 grid of full 4:3 frames, c = 2x2 real 9:16 crops (2x), f = one full-size 1080x1920 crop (4x).
// src "mp4": archive.org server-side clip ?t=T/T+1 of the 640x480 derivative; src "mpg": the 704x528 original, whole file.
const B = "https://archive.org/download/JackDempseyVsJackSharkey/JackDempseyVsJackSharkey";
const Tile: React.FC<{ t: number; x: number; y: number; w: number; h: number; crop?: boolean; src: string; cx?: number }> = ({ t, x, y, w, h, crop, src, cx }) => {
  const FW = src === "mpg" ? 704 : 640, FH = src === "mpg" ? 528 : 480;
  const k = crop ? h / FH : w / FW; const vw = FW * k, vh = FH * k;
  const left = crop ? -Math.max(0, Math.min(vw - w, (cx ?? 0.5) * vw - w / 2)) : 0;
  const v = src === "mp4w"
    ? <OffthreadVideo src={`${B}.mp4`} muted startFrom={Math.max(0, Math.round(t * 30) - 15)} delayRenderTimeoutInMilliseconds={1200000} style={{ position: "absolute", left, top: 0, width: vw, height: vh, maxWidth: "none" }} />
    : src === "mpg"
    ? <OffthreadVideo src={`${B}.mpg`} muted startFrom={Math.max(0, Math.round(t * 30) - 15)} delayRenderTimeoutInMilliseconds={1200000} style={{ position: "absolute", left, top: 0, width: vw, height: vh, maxWidth: "none" }} />
    : <OffthreadVideo src={`${B}.mp4?t=${(t - 0.5).toFixed(2)}/${(t + 1).toFixed(2)}`} muted delayRenderTimeoutInMilliseconds={300000} style={{ position: "absolute", left, top: 0, width: vw, height: vh, maxWidth: "none" }} />;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", background: "#000" }}>
    {v}
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 30, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{src} {t.toFixed(1)}</div>
  </div>;
};
const Page: React.FC<{ p: any; src: string }> = ({ p, src }) => {
  if (p.k === "g") return <AbsoluteFill style={{ background: "#222" }}>{(p.t as number[]).map((t, i) => <Tile key={i} src={src} t={t} x={(i % 3) * 360} y={Math.floor(i / 3) * 320} w={360} h={270} />)}</AbsoluteFill>;
  if (p.k === "c") return <AbsoluteFill style={{ background: "#222" }}>{(p.t as number[]).map((t, i) => <Tile key={i} src={src} t={t} cx={p.cx?.[i]} x={(i % 2) * 540} y={Math.floor(i / 2) * 960} w={540} h={960} crop />)}</AbsoluteFill>;
  return <AbsoluteFill style={{ background: "#222" }}><Tile src={src} t={p.t[0]} cx={p.cx?.[0]} x={0} y={0} w={1080} h={1920} crop /></AbsoluteFill>;
};
const mk = (key: string, src: string): React.FC => () => <AbsoluteFill>{(TL as any)[key].map((p: any, i: number) => <Sequence key={i} from={i * 30} durationInFrames={30}><Page p={p} src={src} /></Sequence>)}</AbsoluteFill>;
registerRoot(() => <>
  <Composition id="ProbeMp4" component={mk("mp4", "mp4")} durationInFrames={30 * (TL as any).mp4.length} fps={30} width={1080} height={1920} />
  <Composition id="ProbeW" component={mk("w", "mp4w")} durationInFrames={30 * (TL as any).w.length} fps={30} width={1080} height={1920} />
  <Composition id="ProbeMpg" component={mk("mpg", "mpg")} durationInFrames={30 * (TL as any).mpg.length} fps={30} width={1080} height={1920} />
</>);
