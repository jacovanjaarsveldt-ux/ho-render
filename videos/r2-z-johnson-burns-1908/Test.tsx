import React from "react";
import { AbsoluteFill, OffthreadVideo, registerRoot, Composition } from "remotion";
const U = "https://archive.org/download/JackJohnsonVsTommyBurns/";
const P: React.FC = () => <AbsoluteFill style={{ background: "#222" }}>
  <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 640, overflow: "hidden" }}><OffthreadVideo src={U + "JackJohnsonVsTommyBurns.avi"} muted startFrom={30 * 600} style={{ width: 1080, height: 640, objectFit: "contain" }} /></div>
  <div style={{ position: "absolute", top: 640, left: 0, width: 1080, height: 640, overflow: "hidden" }}><OffthreadVideo src={U + "JackJohnsonVsTommyBurns.ogv"} muted startFrom={30 * 600} style={{ width: 1080, height: 640, objectFit: "contain" }} /></div>
  <div style={{ position: "absolute", top: 1280, left: 0, width: 1080, height: 640, overflow: "hidden" }}><OffthreadVideo src={U + "JackJohnsonVsTommyBurns_512kb.mp4"} muted startFrom={30 * 600} style={{ width: 1080, height: 640, objectFit: "contain" }} /></div>
</AbsoluteFill>;
registerRoot(() => <Composition id="Test" component={P} durationInFrames={60} fps={30} width={1080} height={1920} />);
