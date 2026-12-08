// Long-form video (16:9, 1920x1080) in the "Desk" house style (archive-edit-style, 7 Dec 2026). Same idea as Short.tsx: this file only reads
// timeline.json (written by the long's build.py) and places lib-desk components. Copy it next to timeline.json, with ./lib-desk beside it.
//
// timeline.json (all times in seconds on the video's clock):
//   ch "sr" | "ho", end, desk (default surface), chapters [{id, a, b}]   -> compositions "Long" and one "C<id>" per chapter (cloud matrix)
//   shots   [{a, b, kind, ch?, desk?, ...}] the footage layer, one at a time. kinds and their fields:
//     film      film {url,w,h,fs,rate,ch,c,cy,z}, counter, hot, freezeAt, projStart, countdown {label,from,to,unit,steps,pos}
//     rewind    film, playS, back, scrubFrames, replayRate, counter, hot, markFrom, holdFrom, mark {kind, pts, ...} (pencil, screen px)
//     photo     src, frame (bleed|print), box, push, hard
//     doc       DocumentCrop props: src, w, h, edge, cam, tilt, marks, lit, strip, negative, sig {x,y,label,fillWith,fillAt,at,fs} (our typed slip laid on the page, page px)
//     cutting   NewspaperCutting props (same as doc). The round card replacement: the real cutting plus the red pencil ring.
//     map       MapPrint props: src, w, h, cam, route, routeAt, routeDraw, x, xAt
//     board     Board props: items, links, cam, surface, map
//     wordmatch crops, startFrames, endFrames, wordH
//     footnote  sentence, marks [{word, n, at}], note, noteN, source, revealAt
//     casefile  fileLine, mode (tab|pull), src, w, h, pullAt
//     typecard  t, on (black|card), under, underAt
//     missing   t, counter {from, to, fmt}
//     countdown CountdownCard full: label, from, to, unit, steps
//     pair      Pair props (lib-desk Prints)
//     black     nothing (the hard silence picture)
//   Every shot time inside a shot's own props (at, cam[].at, marks[].at, ...) is in seconds FROM THE SHOT'S START.
//   marks   [{a, b, kind, pts, seed, w, draw, white}]  pencil over the frame (screen px), b = when it goes
//   tags    [{a, b, src, w, h, pos, kind}]               ChannelTag PNGs made by paper.py (tape; stamp only for hedges)
//   chips   [{a, b, t}]                                  SourceTag (paper, date) for documents
//   slugs   [{a, b, t, pos}]                             typed paper Slug (TRAINING, NOT THE FLIGHT PANEL)
//   bars    [{a, b, amount?}]                            BlackBars, serious beats only
//   spot    [{a, b, box}]                                Spotlight in screen px
//   words   caption words (Captions v2: one size, one position, at most one key word), hide [[a, b]]
//   text [], extra []                                    QA still picks (scripts/stills.mjs)
import React from "react";
import { AbsoluteFill, Composition, registerRoot, Sequence, staticFile, useCurrentFrame } from "remotion";
import TL from "./timeline.json";
import {
  BlackBars, Board, Captions, HookLabel, CaseFile, ChannelTag, CountdownCard, Desk, DocumentCrop, f, FilmGate, Footnote, GradeLayer, Grain, MapPrint,
  MissingFilm, Counter, NewspaperCutting, RoundCardDesk, NoteCard, ReelStrip, Exhibit, Pair, PhotoArrive, ProjectorStart, RedPencil, Rewind, SignatureLine, Slug, SourceTag, Spotlight, TypeCard, WordMatch, loadFontsAll,
} from "./lib-desk";

const tl = TL as any;
type C = "sr" | "ho";
loadFontsAll();  // loads both typewriter faces; this long shows only Special Elite (SR)

// burns-1908: film urls that are not http are files the cloud runner downloaded into public/ before the render (films.json)
const fu = (x: any) => (x && x.url && !String(x.url).startsWith("http") ? { ...x, url: staticFile(x.url) } : x);
const Shot: React.FC<{ s: any }> = ({ s: s0 }) => {
  const s = { ...s0, film: fu(s0.film) };
  const ch = (s.ch ?? tl.ch ?? "sr") as C;
  const desk = s.desk ?? tl.desk ?? (ch === "sr" ? "wood" : "manila");
  const dur = s.b - s.a;
  switch (s.kind) {
    case "film": return <>
      <GradeLayer ch={ch} mode={s.faded ? "faded" : "mono"}><FilmGate ch={ch} film={s.film} dur={dur} counter={s.counter ?? null} hot={s.hot} freezeAt={s.freezeAt ?? null} /></GradeLayer>
      {s.countdown && <CountdownCard ch={ch} dur={dur} {...s.countdown} pos="corner" />}
      {s.projStart && <ProjectorStart />}
    </>;
    case "rewind": return <Rewind ch={ch} film={s.film} playS={s.playS} back={s.back} scrubFrames={s.scrubFrames ?? 10} replayRate={s.replayRate ?? 0.5} counter={s.counter} hot={s.hot}
        markFrom={s.markFrom ?? 0.1} holdFrom={s.holdFrom ?? null} grade>{s.mark ? <RedPencil ch={ch} {...s.mark} /> : null}</Rewind>;
    case "photo": return <GradeLayer ch={ch}><PhotoArrive src={s.src} dur={s.pushDur ?? dur} frame={s.frame ?? "bleed"} box={s.box} push={s.push ?? null} hard={s.hard} /></GradeLayer>;
    case "doc": return <Desk surface={desk}><DocumentCrop ch={ch} {...s}>{s.sig ? <SignatureLine ch={ch} {...s.sig} /> : null}</DocumentCrop></Desk>; // sig in PAGE px: the slip lies on the page and moves with it
    case "cutting": return <Desk surface={desk}><NewspaperCutting ch={ch} {...s} /></Desk>;
    case "map": return <Desk surface={desk}><MapPrint ch={ch} {...s} /></Desk>;
    case "board": return <Board ch={ch} surface={desk} {...s} />;
    case "wordmatch": return <Desk surface={desk}><WordMatch ch={ch} {...s} /></Desk>;
    case "footnote": return <Desk surface={desk}><Footnote ch={ch} {...s} /></Desk>;
    case "casefile": return <Desk surface={desk}><CaseFile ch={ch} {...s} /></Desk>;
    case "typecard": return s.on === "card" ? <Desk surface={desk}><TypeCard ch={ch} {...s} /></Desk> : <TypeCard ch={ch} {...s} />;
    case "missing": return <MissingFilm ch={ch} dur={dur} {...s} />;
    case "countdown": return <CountdownCard ch={ch} dur={dur} {...s} pos="full" />;
    case "roundcard": return <Desk surface={desk}><RoundCardDesk ch={ch} {...s} /></Desk>;
    case "note": return <Desk surface={desk}><NoteCard ch={ch} {...s} /></Desk>;
    case "reel": return <Desk surface={desk}><ReelStrip ch={ch} {...s} /></Desk>;
    case "exhibit": return <Desk surface={desk}><Exhibit ch={ch} {...s} /></Desk>;
    case "print": return <Desk surface={desk}><GradeLayer ch={ch}><PhotoArrive src={s.src} dur={dur} frame="print" box={s.box} rot={s.rot ?? -1.2} push={s.push ?? null} hard={s.hard} /></GradeLayer></Desk>;
    case "pair": return <Desk surface={desk}><Pair ch={ch} {...s.pair} /></Desk>;
    default: return <AbsoluteFill style={{ background: "#050403" }} />;
  }
};

const SpotScreen: React.FC<{ box: number[]; dim?: number }> = ({ box, dim }) => { const fr = useCurrentFrame(); return <AbsoluteFill><Spotlight box={box} t={fr / 30} a={0} dim={dim} /></AbsoluteFill>; };

const seq = (arr: any[] | undefined, key: string, render: (x: any) => React.ReactNode) =>
  (arr ?? []).map((x, i) => <Sequence key={`${key}${i}`} from={f(x.a)} durationInFrames={Math.max(1, f(x.b) - f(x.a))}>{render(x)}</Sequence>);

// the video's own running time as a tape counter (7.25: "you've almost spent that long on this fight")
const Clock: React.FC<{ a: number }> = ({ a }) => { const fr = useCurrentFrame(); const t = a + fr / 30;
  return <Counter ch={(tl.ch ?? "sr") as C} t={`THIS VIDEO ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`} />; };
const Reel: React.FC = () => {
  const ch = (tl.ch ?? "sr") as C;
  return <AbsoluteFill style={{ background: "#0b0906" }}>
    {seq(tl.shots, "s", (s) => <Shot s={s} />)}
    {seq(tl.spot, "sp", (x) => <SpotScreen box={x.box} dim={x.dim} />)}
    {seq(tl.marks, "m", (m) => <RedPencil ch={(m.ch ?? ch) as C} {...m} />)}
    {seq(tl.tags, "g", (x) => <ChannelTag {...x} />)}
    {seq(tl.slugs, "l", (x) => <Slug ch={(x.ch ?? ch) as C} t={x.t} pos={x.pos} />)}
    {seq(tl.chips, "c", (x) => <SourceTag ch={(x.ch ?? ch) as C} t={x.t} />)}
    {seq(tl.bars, "b", (x) => <BlackBars amount={x.amount} />)}
    {seq(tl.clock, "k", (x) => <Clock a={x.a} />)}
    {seq(tl.hooks, "h", (x) => <HookLabel ch={ch} t={x.t} fs={64} y={110} />)}
    {tl.words && <Captions ch={ch} words={tl.words} end={tl.end} hideDuring={tl.hide ?? []} />}
    <Grain opacity={0.1} />
  </AbsoluteFill>;
};

// one composition per chapter for the cloud matrix: the same reel, shifted so the chapter starts at frame 0
const Chapter: React.FC<{ a: number }> = ({ a }) => <Sequence from={-f(a)}><Reel /></Sequence>;

registerRoot(() => <>
  <Composition id="Long" component={Reel} durationInFrames={f(tl.end)} fps={30} width={1920} height={1080} />
  {(tl.chapters ?? []).map((c: any) => <Composition key={c.id} id={`C${c.id}`} component={() => <Chapter a={c.a} />} durationInFrames={Math.max(1, f(c.b) - f(c.a))}
    fps={30} width={1920} height={1080} />)}
</>);
