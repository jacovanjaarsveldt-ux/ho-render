// SportsRoom Short in the "Desk" house style (archive-edit-style, 7 Dec 2026). All look and devices come from ./lib-desk (shared library);
// this file only reads timeline.json (written by build.py) and places the components. Reuse it as-is for the next Desk-style Short.
import React from "react";
import { AbsoluteFill, Composition, registerRoot, Sequence } from "remotion";
import TL from "./timeline.json";
import { AccentMark, Captions, Desk, f, FilmGate, GradeLayer, Grain, HookLabel, loadFonts, Pair, PhotoArrive, ProjectorStart, Rewind, RoundCard, Slug, Tag } from "./lib-desk";

const tl = TL as any;
const ch = (tl.ch ?? "sr") as "sr" | "ho";
loadFonts(ch);

const Shot: React.FC<{ s: any }> = ({ s }) => {
  const dur = s.b - s.a;
  const mark = s.mark ? <AccentMark ch={ch} {...s.mark} /> : null;
  if (s.kind === "film") return <>
    <GradeLayer ch={ch}><FilmGate ch={ch} film={s.film} dur={dur} counter={s.counter ?? null} hot={s.hot} freezeAt={s.freezeAt ?? null} /></GradeLayer>
    {s.projStart && <ProjectorStart />}
  </>;
  if (s.kind === "rewind") return <GradeLayer ch={ch}>
    <Rewind ch={ch} film={s.film} playS={s.playS} back={s.back} scrubFrames={s.scrubFrames ?? 10} replayRate={s.replayRate ?? 0.5} counter={s.counter} hot={s.hot} markFrom={s.markFrom ?? 0.1} holdFrom={s.holdFrom ?? null}>{mark}</Rewind>
  </GradeLayer>;
  if (s.kind === "pair") return <Desk surface={tl.desk ?? "canvas"}><Pair ch={ch} {...s.pair} /></Desk>; // prints are graded in PIL (prep.mono): no GradeLayer here, it would grey the accent
  if (s.kind === "card") return <Desk surface={tl.desk ?? "canvas"}><RoundCard ch={ch} {...s.card} /></Desk>;
  if (s.kind === "photo") return <GradeLayer ch={ch}><PhotoArrive src={s.src} dur={s.pushDur ?? dur} frame={s.frame ?? "bleed"} box={s.box} push={s.push ?? null} hard={s.hard} /></GradeLayer>;
  return <AbsoluteFill style={{ background: "#050403" }} />;
};

const Reel: React.FC = () => <AbsoluteFill style={{ background: "#0b0906" }}>
  {(tl.shots as any[]).map((s, i) => <Sequence key={`s${i}`} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}><Shot s={s} /></Sequence>)}
  {(tl.marks ?? []).map((m: any, i: number) => <Sequence key={`m${i}`} from={f(m.a)} durationInFrames={f(m.b) - f(m.a)}><AccentMark ch={ch} {...m} /></Sequence>)}
  {(tl.slugs ?? []).map((x: any, i: number) => <Sequence key={`l${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Slug ch={ch} t={x.t} pos={x.pos} /></Sequence>)}
  {(tl.tags ?? []).map((x: any, i: number) => <Sequence key={`g${i}`} from={f(x.a)} durationInFrames={f(x.b) - f(x.a)}><Tag ch={ch} t={x.t} pos={x.pos} /></Sequence>)}
  {tl.label && <Sequence from={0} durationInFrames={f(tl.label.until)}><HookLabel ch={ch} t={tl.label.t} fs={tl.label.fs} dx={tl.label.dx ?? 0} dy={tl.label.dy ?? 0} /></Sequence>}
  <Captions ch={ch} words={tl.words} end={tl.end} hideDuring={tl.hide ?? []} />
  <Grain opacity={0.1} />
</AbsoluteFill>;

registerRoot(() => <>
  <Composition id="Short" component={Reel} durationInFrames={f(tl.end)} fps={30} width={1080} height={1920} />
  <Composition id="First3" component={Reel} durationInFrames={90} fps={30} width={1080} height={1920} />
</>);
