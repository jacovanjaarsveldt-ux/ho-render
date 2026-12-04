import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition } from "remotion";
import TL from "./timeline.json";
// Probe: one 1 s shot per sample time T, showing the source film from T (stills.mjs grabs the middle of each shot = T + 0.5 s).
const URL = "https://archive.org/download/1900-1910-Multi-reel-films-and-anthologies/The%20Joe%20Gans%20vs%20Battling%20Nelson%20Fight%20(1906)/The%20Joe%20Gans%20vs%20Battling%20Nelson%20Fight%20(1906).ia.mp4";
const P: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  {(TL as any).shots.map((s: any, i: number) => <Sequence key={i} from={i * 30} durationInFrames={30}>
    <OffthreadVideo src={URL} muted startFrom={Math.round(s.T * 30)} />
    <div style={{ position: "absolute", left: 6, top: 4, color: "#ff0", fontSize: 26, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{s.T}</div>
  </Sequence>)}
</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={(TL as any).shots.length * 30} fps={30} width={610} height={480} />);
