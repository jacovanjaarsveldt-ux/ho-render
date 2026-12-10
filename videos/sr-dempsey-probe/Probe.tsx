// sr-dempsey probe: 4x3 grid of film frames per 1 s page; films fetched onto the runner by films.json. QA stills only.
import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition, staticFile, Freeze } from "remotion";
import TL from "./timeline.json";
const P: any[] = (TL as any).pages;
const Page: React.FC<{ p: any }> = ({ p }) => <AbsoluteFill style={{ background: "#222" }}>
  {p.t.map((t: number, i: number) => <div key={i} style={{ position: "absolute", left: (i % 4) * 480, top: Math.floor(i / 4) * 360, width: 480, height: 360, overflow: "hidden", background: "#000" }}>
    <Freeze frame={0}><OffthreadVideo src={staticFile(`film/${p.f}.mp4`)} muted startFrom={Math.round(t * 30)} delayRenderTimeoutInMilliseconds={600000} style={{ width: 480, height: 360, objectFit: "fill" }} /></Freeze>
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 26, fontFamily: "monospace", textShadow: "0 0 4px #000, 0 0 2px #000" }}>{p.f} {t.toFixed(1)}</div>
  </div>)}
</AbsoluteFill>;
const Probe: React.FC = () => <AbsoluteFill>{P.map((p, i) => <Sequence key={i} from={i * 30} durationInFrames={30}><Page p={p} /></Sequence>)}</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={Probe} durationInFrames={30 * P.length} fps={30} width={1920} height={1080} />);
