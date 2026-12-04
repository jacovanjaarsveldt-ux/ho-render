import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition } from "remotion";
import TL from "./timeline.json";
// Generic film probe (sr8 builder): each page = grid tiles of server-side archive.org clips (?t=T/T+1) or 9:16 crops.
// page: {url, w, h, cols, rows, crop?: bool, cx?: number[] (crop centre 0-1 per tile), ch?: crop height px, ts: number[]}
const Tile: React.FC<{ url: string; t: number; fw: number; fh: number; x: number; y: number; w: number; h: number; crop?: boolean; cx?: number; ch?: number }> = ({ url, t, fw, fh, x, y, w, h, crop, cx, ch }) => {
  let k: number, left: number, top: number;
  if (crop) { const c = ch ?? fh; k = h / c; const cw = c * 9 / 16; const x0 = Math.max(0, Math.min(fw - cw, (cx ?? 0.5) * fw - cw / 2)); left = -x0 * k; top = -((fh - c) / 2) * k; }
  else { k = Math.min(w / fw, h / fh); left = 0; top = 0; }
  const src = url.includes("archive.org") ? `${url}?t=${t.toFixed(1)}/${(t + 1).toFixed(1)}` : url;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", background: "#000" }}>
    <OffthreadVideo src={src} muted delayRenderTimeoutInMilliseconds={240000} delayRenderRetries={2} startFrom={url.includes("archive.org") ? 0 : Math.round(t * 30)} style={{ position: "absolute", left, top, width: fw * k, height: fh * k, maxWidth: "none" }} />
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 30, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{(t + 0.5).toFixed(1)}</div>
  </div>;
};
const Page: React.FC<{ p: any }> = ({ p }) => {
  const W = 1080 / p.cols, H = 1920 / p.rows;
  return <AbsoluteFill style={{ background: "#222" }}>{(p.ts as number[]).map((t, i) => <Tile key={i} url={p.url} t={t} fw={p.w} fh={p.h} x={(i % p.cols) * W} y={Math.floor(i / p.cols) * H} w={W - 4} h={H - 4} crop={p.crop} cx={p.cx ? p.cx[i] : 0.5} ch={p.ch} />)}</AbsoluteFill>;
};
const P: React.FC = () => <AbsoluteFill>{(TL as any).pages.map((p: any, i: number) => <Sequence key={i} from={i * 30} durationInFrames={30}><Page p={p} /></Sequence>)}</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={30 * (TL as any).pages.length} fps={30} width={1080} height={1920} />);
