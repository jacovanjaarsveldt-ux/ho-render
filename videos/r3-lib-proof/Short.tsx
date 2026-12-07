// lib-desk proof (7 Dec 2026). Comp "Short": the 3 s Rewind proof the spec asks for (Freeze time-remap on a URL film).
// Comp "Lib": 4 s smoke test of the other components (Desk, Pair, RoundCard, PhotoArrive, labels, captions, ProjectorStart, FilmGate freeze).
import React from "react";
import { AbsoluteFill, Composition, registerRoot, Sequence } from "remotion";
import { AccentMark, Captions, Desk, FilmGate, GradeLayer, Grain, HookLabel, loadFonts, Pair, PhotoArrive, ProjectorStart, Rewind, RoundCard, Slug, Tag } from "./lib-desk";

loadFonts("sr");
const URL = "https://archive.org/download/JackJohnsonVsStanleyKetchel/JackJohnsonVsStanleyKetchel.avi";
const film = (fs: number, rate = 1, c = [0.5, 0.5]) => ({ url: URL, w: 704, h: 528, fs, rate, ch: 528, c, cy: 0.5 });

const Proof: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  <GradeLayer ch="sr">
    <Rewind ch="sr" film={film(613.4, 1, [0.5, 0.5])} playS={1.3} back={1.0} counter="RD 12 / 20" hot markFrom={0.3}>
      <AccentMark ch="sr" kind="ring" pts={[600, 760, 120, 95]} />
    </Rewind>
  </GradeLayer>
  <Grain />
</AbsoluteFill>;

const Lib: React.FC = () => <AbsoluteFill style={{ background: "#000" }}>
  <Sequence from={0} durationInFrames={30}>
    <GradeLayer ch="sr"><FilmGate ch="sr" film={film(616.25, 0.45, [0.45, 0.45])} dur={1} counter="RD 12 / 20" freezeAt={0.5} /></GradeLayer>
    <HookLabel ch="sr" t="CHAMPION DOWN" />
    <AccentMark ch="sr" kind="arrow" pts={[900, 700, 560, 980]} draw={0} />
    <Tag ch="sr" t="Colma, California, 1909" />
  </Sequence>
  <Sequence from={30} durationInFrames={30}>
    <GradeLayer ch="sr"><FilmGate ch="sr" film={film(50)} dur={1} counter="RD 1 / 20" /></GradeLayer>
    <ProjectorStart />
    <Slug ch="sr" t="REPORTED DEAL" />
  </Sequence>
  <Sequence from={60} durationInFrames={30}>
    <Desk surface="canvas">
      <GradeLayer ch="sr"><Pair ch="sr" a={{ src: "k.jpg", name: "Stanley Ketchel", role: "middleweight champion", date: "1909", cx: 300, cy: 760, w: 330, imgH: 439, at: 0 }}
        b={{ src: "j.jpg", name: "Jack Johnson", role: "heavyweight champion", date: "1909", cx: 760, cy: 820, w: 400, imgH: 433, at: 0.2 }}
        gap="MUCH SMALLER" bracket={[540, 560, 1000]} gapAt={0.5} gx={540} gy={1080} /></GradeLayer>
    </Desk>
  </Sequence>
  <Sequence from={90} durationInFrames={30}>
    <Desk surface="canvas"><RoundCard ch="sr" title="JOHNSON v KETCHEL" sub="Colma, 16 Oct 1909" rows={20} entries={{ 1: "TAME", 4: "TAME", 12: "KO" }} ring={12} ringAt={0.2} struck={[13, 20]} strikeAt={0.5} /></Desk>
  </Sequence>
  <Sequence from={120} durationInFrames={30}>
    <GradeLayer ch="sr"><PhotoArrive src="j.jpg" dur={1} frame="print" box={[540, 860, 700]} push={[1, 1.2, 540, 700, 0.3]} /></GradeLayer>
  </Sequence>
  <Captions ch="sr" end={5} words={[{ w: "Johnson", s: 0.1, e: 0.5, br: true }, { w: "gets", s: 0.5, e: 0.7 }, { w: "up.", s: 0.7, e: 1.0, key: true },
    { w: "twelve", s: 2.1, e: 2.6, br: true }]} />
  <Grain />
</AbsoluteFill>;

registerRoot(() => <>
  <Composition id="Short" component={Proof} durationInFrames={90} fps={30} width={1080} height={1920} />
  <Composition id="Lib" component={Lib} durationInFrames={150} fps={30} width={1080} height={1920} />
</>);
