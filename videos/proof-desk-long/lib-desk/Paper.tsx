// Paper objects for the longs (7 Dec 2026): DocumentCrop, NewspaperCutting (the new round card, option A), MapPrint, Spotlight, WordMatch.
// Everything is a real scan prepared by paper.py (PIL): the component only places it on the desk, moves the camera and lets the
// narrator's pencil mark it. Marks, spotlights and children are given in PAGE pixels (the prepared file's own pixels), so they stay
// glued to the paper whatever the camera does.
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Pencil, PencilKind } from "./RedPencil";
import { Ch, clamp01, FPS, keyed, theme, typeFace, useBox } from "./theme";

export type Cam = { at: number; cx: number; cy: number; z: number };           // at s: page point (cx, cy) sits at frame centre, z = screen px per page px
export type PaperMark = { kind: PencilKind; pts: number[]; at: number; seed?: number; w?: number; draw?: number; white?: boolean; text?: string };
export type Lit = { box: number[]; a: number; b?: number; dim?: number; feather?: number }; // Spotlight in page px [x, y, w, h], from a to b s

// default camera: the whole page fits 84 percent of the frame
export function fitCam(W: number, H: number, w: number, h: number, k = 0.84): Cam[] {
  return [{ at: 0, cx: w / 2, cy: h / 2, z: Math.min((W * k) / w, (H * k) / h) }];
}

// landing: 7 frames from 40 px low, blur clearing, steep ease-out (same curve as PhotoArrive)
export function land(fr: number, on = true) {
  if (!on) return { dy: 0, b: 0, o: 1, s: 1 };
  const t = interpolate(fr, [0, 7], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return { dy: (1 - t) * 40, b: (1 - t) * 18, o: Math.min(1, fr / 2 + 0.35), s: 1.03 - 0.03 * t };
}

// Marks drawn in page px. Shared by DocumentCrop, Board items and MapPrint.
export const PageMarks: React.FC<{ ch: Ch; marks: PaperMark[]; w: number; h: number; t: number; z: number }> = ({ ch, marks, w, h, t, z }) => <>
  {marks.map((m, i) => {
    const draw = m.draw ?? 9;
    const prog = clamp01((t - m.at) * FPS / Math.max(1, draw));
    if (t < m.at) return null;
    const eased = 1 - (1 - prog) * (1 - prog);
    // pencil width is set in screen px; divide by the camera zoom so the stroke looks the same at any zoom
    return <Pencil key={i} kind={m.kind} pts={m.pts} seed={m.seed ?? 3 + i} w={(m.w ?? 11) / Math.max(0.2, z)} prog={eased}
      col={m.white ? "#F4F1EA" : theme(ch).accent} width={w} height={h} text={m.text} />;
  })}
</>;

// Spotlight: everything outside the box goes dark (one soft-edged hole). In page px when used inside a paper, or screen px alone.
export const Spotlight: React.FC<{ box: number[]; t: number; a: number; b?: number; dim?: number; feather?: number; scale?: number }> =
  ({ box, t, a, b = 1e9, dim = 0.42, feather = 120, scale = 1 }) => {
    // a lamp, not a highlighter: one big dim layer with a soft oval hole (CSS mask), no edges, no bright box
    const o = clamp01(Math.min((t - a) * FPS / 8, (b - t) * FPS / 6));
    if (o <= 0) return null;
    const [x, y, w, h] = box; const f = feather / scale; const P = 6000 / scale;
    const cx = x + w / 2 + P, cy = y + h / 2 + P, rx = w / 2 + f, ry = h / 2 + f;
    const mask = `radial-gradient(${rx}px ${ry}px at ${cx}px ${cy}px, transparent 0%, transparent ${Math.round(100 * (w / 2) / rx)}%, black 100%)`;
    return <div style={{ position: "absolute", left: -P, top: -P, width: P * 2 + x + w + 4000 / scale, height: P * 2 + y + h + 4000 / scale, pointerEvents: "none",
      background: `rgba(4,3,2,${dim * o})`, WebkitMaskImage: mask, maskImage: mask }} />;
  };

export type DocProps = {
  ch: Ch; src: string; w: number; h: number;                       // the prepared file and its pixel size
  edge?: "sheet" | "cutting" | "print";                            // sheet = typed page (shadow, paper), cutting = alpha PNG with scissor edge, print = map or photo print with border
  cam?: Cam[]; tilt?: number[];                                    // tilt [rotX, rotY, rotZ] deg, a page lying on the desk
  marks?: PaperMark[]; lit?: Lit[];
  strip?: { src: string; w: number; h: number; x: number; y: number; rot?: number }; // a second cutting (masthead or date line) laid on top, in page px
  arrive?: boolean; negative?: boolean; children?: React.ReactNode; // children: extra overlays in page px (SignatureLine, Footnote numbers)
};

// DocumentCrop: the real page, cropped by the camera to the sentence, tilted on the desk, highlighted by the pencil or a Spotlight.
// "Read it again" (HO) = a second camera key that pushes to one phrase while an underline draws.
export const DocumentCrop: React.FC<DocProps> = ({ ch, src, w, h, edge = "sheet", cam, tilt = [0, 0, -0.6], marks = [], lit = [], strip, arrive = true, negative, children }) => {
  const fr = useCurrentFrame(); const { W, H } = useBox(); const t = fr / FPS;
  const keys = cam && cam.length ? cam : fitCam(W, H, w, h);
  const c = keyed(keys, t, ["cx", "cy", "z"]) as { cx: number; cy: number; z: number };
  const a = land(fr, arrive);
  const paper: React.CSSProperties = edge === "cutting"
    ? { filter: `drop-shadow(0 ${10 / c.z}px ${12 / c.z}px rgba(0,0,0,.55))${negative ? " invert(1)" : ""}` }
    : { boxShadow: `0 ${16 / c.z}px ${40 / c.z}px rgba(0,0,0,.55), 0 ${2 / c.z}px ${5 / c.z}px rgba(0,0,0,.4)`, filter: negative ? "invert(1)" : undefined,
        ...(edge === "print" ? { background: "#EFE9DC", padding: 18, margin: -18, borderRadius: 4 } : {}) };
  return <AbsoluteFill style={{ perspective: 2400, overflow: "hidden" }}>
    <AbsoluteFill style={{ transform: `translateY(${a.dy}px) rotateX(${tilt[0]}deg) rotateY(${tilt[1]}deg) rotateZ(${tilt[2]}deg) scale(${a.s})`, opacity: a.o,
      filter: a.b > 0.2 ? `blur(${a.b}px)` : undefined, transformOrigin: "50% 50%" }}>
      <div style={{ position: "absolute", left: W / 2 - c.cx * c.z, top: H / 2 - c.cy * c.z, width: w, height: h, transform: `scale(${c.z})`, transformOrigin: "0 0" }}>
        <div style={{ position: "absolute", inset: 0, ...paper }}>
          <Img src={staticFile(src)} style={{ width: w, height: h, display: "block" }} />
        </div>
        {strip && <Img src={staticFile(strip.src)} style={{ position: "absolute", left: strip.x, top: strip.y, width: strip.w, height: strip.h,
          transform: `rotate(${strip.rot ?? 1.2}deg)`, filter: `drop-shadow(0 ${7 / c.z}px ${8 / c.z}px rgba(0,0,0,.5))` }} />}
        {lit.map((l, i) => <Spotlight key={i} box={l.box} t={t} a={l.a} b={l.b} dim={l.dim} feather={l.feather} scale={c.z} />)}
        <PageMarks ch={ch} marks={marks} w={w} h={h} t={t} z={c.z} />
        {children}
      </div>
    </AbsoluteFill>
  </AbsoluteFill>;
};

// NewspaperCutting: the replacement for the clean RoundCard oval (Jaco 7 Dec, designer option A): a real period cutting with a
// scissor edge, its date line strip laid over the top, and one uneven red pencil ring on the words that matter.
export const NewspaperCutting: React.FC<Omit<DocProps, "edge">> = (p) => <DocumentCrop {...p} edge="cutting" tilt={p.tilt ?? [0, 0, -1.4]} />;

// MapPrint: a real period map print tilted on the desk, one pencil route, one X, then a push to the X (camera keys).
export const MapPrint: React.FC<Omit<DocProps, "edge"> & { route?: number[]; routeAt?: number; routeDraw?: number; x?: number[]; xAt?: number }> =
  ({ route, routeAt = 0.6, routeDraw = 30, x, xAt = 2, marks = [], ...p }) => {
    const mk: PaperMark[] = [...marks];
    if (route) mk.push({ kind: "route", pts: route, at: routeAt, draw: routeDraw, seed: 31, w: 9 });
    if (x) mk.push({ kind: "x", pts: x, at: xAt, draw: 8, seed: 33, w: 11 });
    return <DocumentCrop {...p} edge="print" tilt={p.tilt ?? [8, 0, -2]} marks={mk} />;
  };

// WordMatch: "Everybody was saying this." One word held dead centre across several cuttings; each crop is shorter than the last
// (startFrames down to endFrames). Hard cuts, no transition.
export type WordCrop = { src: string; w: number; h: number; word: number[]; rot?: number };   // word = [x, y, w, h] in page px
export const WordMatch: React.FC<{ ch: Ch; crops: WordCrop[]; startFrames?: number; endFrames?: number; wordH?: number }> =
  ({ crops, startFrames = 8, endFrames = 2, wordH = 150 }) => {
    const fr = useCurrentFrame(); const { W, H } = useBox();
    const n = crops.length; const durs = crops.map((_, i) => Math.max(endFrames, Math.round(startFrames * Math.pow(endFrames / startFrames, n > 1 ? i / (n - 1) : 0))));
    let i = 0, acc = 0; while (i < n - 1 && fr >= acc + durs[i]) { acc += durs[i]; i++; }
    const c = crops[i]; const z = wordH / c.word[3];
    const cx = c.word[0] + c.word[2] / 2, cy = c.word[1] + c.word[3] / 2;
    return <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", left: W / 2 - cx, top: H / 2 - cy, width: c.w, height: c.h, transform: `scale(${z}) rotate(${c.rot ?? 0}deg)`,
        transformOrigin: `${cx}px ${cy}px`, filter: `drop-shadow(0 ${8 / z}px ${10 / z}px rgba(0,0,0,.55))` }}>
        <Img src={staticFile(c.src)} style={{ width: c.w, height: c.h, display: "block" }} />
      </div>
    </AbsoluteFill>;
  };

// Source tag for documents: typed on a paper chip, bottom left (paper, date). Names and dates only.
export const SourceTag: React.FC<{ ch: Ch; t: string }> = ({ ch, t }) => {
  const th = theme(ch); const bx = useBox();
  return <div style={{ position: "absolute", ...bx.bl, bottom: bx.long ? 110 : 640, fontFamily: typeFace(ch), fontSize: bx.long ? 30 : 34, color: th.ink, background: th.paper,
    padding: "6px 14px 3px", borderRadius: 2, transform: "rotate(-0.8deg)", boxShadow: "0 4px 10px rgba(0,0,0,.5)", whiteSpace: "pre",
    backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.2), rgba(0,0,0,.08))" }}>{t}</div>;
};
