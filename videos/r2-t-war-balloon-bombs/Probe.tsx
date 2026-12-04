import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, registerRoot, Composition } from "remotion";
import TL from "./timeline.json";
// Cloud probe (4 Dec): US Navy film "Japanese Paper Balloon" (NARA 80-MN-5083, archive.org gov.archives.arc.13084, PD), 512kb mp4 cut server-side with ?t=,
// shown at the real 9:16 crop, one film time per balloon-timeline shot so stills.mjs samples each. Looking for a sharp balloon-in-flight frame.
const FPS = 30; const f = (s: number) => Math.round(s * FPS);
const U = "https://archive.org/download/gov.archives.arc.13084/gov.archives.arc.13084_512kb.mp4";
const T = [56, 58, 60, 62, 64, 66, 68, 1250, 1254, 1258, 1262, 1266, 1270];
const tl = TL as any;
const P: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  {(tl.shots as any[]).map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}>
    <OffthreadVideo src={`${U}?t=${T[i % T.length]}/${T[i % T.length] + 8}`} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    <div style={{ position: "absolute", top: 20, left: 20, color: "#ff0", fontSize: 60 }}>{T[i % T.length]}s</div>
  </Sequence>)}
</AbsoluteFill>;
registerRoot(() => <Composition id="Probe" component={P} durationInFrames={f(tl.end)} fps={FPS} width={1080} height={1920} />);
