import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition } from "remotion";
import TL from "./timeline.json";
// Probe grid (archive.org server-side clip ?t=a/b, 1 s each, so nothing big is downloaded): each 1 s shot shows 36 tiles (6x6) of the source film at 36 sample times (stills.mjs grabs the middle = T + 0.5 s).
const URL = "https://archive.org/download/1900-1910-Multi-reel-films-and-anthologies/The%20Joe%20Gans%20vs%20Battling%20Nelson%20Fight%20(1906)/The%20Joe%20Gans%20vs%20Battling%20Nelson%20Fight%20(1906).ia.mp4";
const P: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  {(TL as any).shots.map((s: any, i: number) => <Sequence key={i} from={i * 30} durationInFrames={30}>
    {s.Ts.map((T: number, k: number) => <div key={k} style={{ position: "absolute", left: (k % 3) * 610, top: Math.floor(k / 3) * 480, width: 610, height: 480 }}>
      <OffthreadVideo src={URL + "?t=" + T + "/" + (T + 1)} muted style={{ width: 610, height: 480 }} />
      <div style={{ position: "absolute", left: 4, top: 2, color: "#ff0", fontSize: 22, fontFamily: "monospace", textShadow: "0 0 4px #000" }}>{T}</div>
    </div>)}
  </Sequence>)}
</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={(TL as any).shots.length * 30} fps={30} width={1830} height={1440} />);
