import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition } from "remotion";
import TL from "./timeline.json";
// Probe grid (no local ffmpeg): pages 0-3 = 3x6 tiles of the whole 4:3 frame every STEP s; page 4+ = 2x2 real 9:16 crops at chosen times.
const URL = "https://upload.wikimedia.org/wikipedia/commons/6/63/The_Corbett%E2%80%93_Fitzsimmons_Fight_%281897%29.webm";
const STEP = 2.5, FW = 1440, FH = 1080;
const Tile: React.FC<{ t: number; x: number; y: number; w: number; h: number; crop?: boolean }> = ({ t, x, y, w, h, crop }) => {
  const k = crop ? h / FH : w / FW; const vw = FW * k, vh = FH * k;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", background: "#000" }}>
    <OffthreadVideo src={URL} muted startFrom={Math.max(0, Math.round(t * 30) - 15)} style={{ position: "absolute", left: crop ? -(vw - w) / 2 : 0, top: 0, width: vw, height: vh, maxWidth: "none" }} />
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 30, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{t.toFixed(1)}</div>
  </div>;
};
const Page: React.FC<{ p: number }> = ({ p }) => {
  const crops = (TL as any).crops as number[];
  if (p < 4) {
    const tiles = []; for (let i = 0; i < 18; i++) { const t = (p * 18 + i) * STEP; if (t < 174) tiles.push(<Tile key={i} t={t} x={(i % 3) * 360} y={Math.floor(i / 3) * 320} w={360} h={270} />); }
    return <AbsoluteFill style={{ background: "#222" }}>{tiles}</AbsoluteFill>;
  }
  const cs = crops.slice((p - 4) * 4, (p - 4) * 4 + 4);
  return <AbsoluteFill style={{ background: "#222" }}>{cs.map((t, i) => <Tile key={i} t={t} x={(i % 2) * 540} y={Math.floor(i / 2) * 960} w={540} h={960} crop />)}</AbsoluteFill>;
};
const P: React.FC = () => <AbsoluteFill>{(TL as any).shots.map((s: any, i: number) => <Sequence key={i} from={i * 30} durationInFrames={30}><Page p={i} /></Sequence>)}</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={30 * (TL as any).shots.length} fps={30} width={1080} height={1920} />);
