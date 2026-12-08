// Burns 1908 long (8 Dec 2026): the parts this long needs that lib-desk did not have. Built in this video's own copy of lib-desk.
//   RoundCardDesk  the SR spine for a long: a ringside card on the desk, 14 rows, FILM SHOWS | PAPERS PRINTED. Papers rows are strips of
//                  real cuttings; the film side is typed (ON OUR COPY) or struck in pencil (LOST). Camera keys and pencil marks in card px.
//   NoteCard       the narrator's typed transcription on an index card, with the source typed at the head. Used where the record is a
//                  quote we could not screen as a scan (Trove sits behind a bot check). It is plainly a typed note, never dressed as a cutting.
//   ReelStrip      a strip of 35 mm film on the desk carrying real frames of our copy (frozen OffthreadVideo frames), sprockets both sides.
//   Exhibit        a print on the desk with typed name and lines typed one by one (the McIntosh card: PROMOTER, ALSO THE REFEREE, ...).
import React from "react";
import { AbsoluteFill, Freeze, Img, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { Typed } from "./Cards";
import { Cam, land, PageMarks, PaperMark } from "./Paper";
import { Ch, f, FPS, keyed, theme, typeFace, useBox } from "./theme";
import { Pencil } from "./RedPencil";

const src = (s: string) => (s.startsWith("http") ? s : staticFile(s));

// a camera over a flat object of size w x h (object px). cam keys as in DocumentCrop.
const CamBox: React.FC<{ w: number; h: number; cam: Cam[]; tilt?: number; arrive?: boolean; children: React.ReactNode }> = ({ w, h, cam, tilt = -0.8, arrive = true, children }) => {
  const fr = useCurrentFrame(); const { W, H } = useBox(); const t = fr / FPS;
  const c = keyed(cam, t, ["cx", "cy", "z"]) as { cx: number; cy: number; z: number };
  const a = land(fr, arrive);
  return <AbsoluteFill style={{ overflow: "hidden" }}>
    <AbsoluteFill style={{ transform: `translateY(${a.dy}px) rotate(${tilt}deg) scale(${a.s})`, opacity: a.o, filter: a.b > 0.2 ? `blur(${a.b}px)` : undefined }}>
      <div style={{ position: "absolute", left: W / 2 - c.cx * c.z, top: H / 2 - c.cy * c.z, width: w, height: h, transform: `scale(${c.z})`, transformOrigin: "0 0" }}>
        {children}
      </div>
    </AbsoluteFill>
  </AbsoluteFill>;
};
const useZ = (cam: Cam[]) => { const t = useCurrentFrame() / FPS; return (keyed(cam, t, ["cx", "cy", "z"]) as any).z as number; };

// ---------- Round Card ----------
export const RC = { W: 1400, H: 1360, x0: 60, xFilm: 230, xPap: 610, x1: 1340, y0: 310, rowH: 70 };
export const rcRowY = (n: number) => RC.y0 + (n - 1) * RC.rowH;
export type RcFilm = { k: "typed" | "blank"; t?: string; at?: number };
export type RcPaper = { src: string; w: number; h: number; at?: number };
export const RoundCardDesk: React.FC<{ ch: Ch; rows?: number; title: string; sub?: string; film?: Record<string, RcFilm>; papers?: Record<string, RcPaper>;
  marks?: PaperMark[]; cam?: Cam[]; arrive?: boolean }> =
  ({ ch, rows = 14, title, sub, film = {}, papers = {}, marks = [], cam, arrive = true }) => {
    const th = theme(ch); const fr0 = useCurrentFrame(); const t = fr0 / FPS;
    const keys = cam ?? [{ at: 0, cx: RC.W / 2, cy: RC.H / 2, z: 0.74 }];
    const z = useZ(keys);
    const ink = th.ink;
    return <CamBox w={RC.W} h={RC.H} cam={keys} arrive={arrive}>
      <div style={{ position: "absolute", inset: 0, background: th.paper, borderRadius: 6, boxShadow: `0 ${22 / z}px ${50 / z}px rgba(0,0,0,.6)`,
        backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.22), rgba(0,0,0,.08)), radial-gradient(ellipse at 30% 20%, rgba(255,255,255,.12), rgba(0,0,0,.06))" }} />
      <div style={{ position: "absolute", left: 0, width: RC.W, top: 60, textAlign: "center", fontFamily: typeFace(ch), color: ink }}>
        <div style={{ fontSize: 62, letterSpacing: "0.05em" }}>{title}</div>
        {sub && <div style={{ fontSize: 38, marginTop: 10, opacity: 0.85 }}>{sub}</div>}
      </div>
      {[["RD", RC.x0 + 20], ["FILM SHOWS", RC.xFilm + 10], ["PAPERS PRINTED", RC.xPap + 10]].map(([l, x]) =>
        <div key={l as string} style={{ position: "absolute", left: x as number, top: RC.y0 - 66, fontFamily: typeFace(ch), fontSize: 34, color: ink, letterSpacing: "0.06em" }}>{l}</div>)}
      <div style={{ position: "absolute", left: RC.x0, top: RC.y0 - 14, width: RC.x1 - RC.x0, borderTop: `4px solid ${ink}`, opacity: 0.75 }} />
      {[RC.xFilm - 12, RC.xPap - 12].map((x) => <div key={x} style={{ position: "absolute", left: x, top: RC.y0 - 74, height: rows * RC.rowH + 74, borderLeft: `2px solid rgba(21,17,12,.35)` }} />)}
      {Array.from({ length: rows }, (_, i) => i + 1).map((n) => {
        const y = rcRowY(n); const fm = film[String(n)]; const pp = papers[String(n)];
        return <React.Fragment key={n}>
          <div style={{ position: "absolute", left: RC.x0, top: y, width: RC.x1 - RC.x0, height: RC.rowH, borderBottom: "2px solid rgba(21,17,12,.25)" }} />
          <div style={{ position: "absolute", left: RC.x0 + 22, top: y + 14, fontFamily: typeFace(ch), fontSize: 40, color: ink }}>{String(n).padStart(2, " ")}</div>
          {fm && fm.k === "typed" && t >= (fm.at ?? 0) && <div style={{ position: "absolute", left: RC.xFilm + 8, top: y + 18 }}>
            <Typed ch={ch} t={fm.t ?? ""} fs={34} color={ink} typeFrames={8} start={f(fm.at ?? 0)} seed={n * 3} /></div>}
          {pp && t >= (pp.at ?? 0) && (() => {
            const hh = RC.rowH - 12, ww = Math.min(RC.x1 - RC.xPap - 10, pp.w * hh / pp.h);
            const a = land(fr0 - f(pp.at ?? 0), true);
            return <Img src={staticFile(pp.src)} style={{ position: "absolute", left: RC.xPap, top: y + 6 + a.dy * 0.5, width: ww, height: hh, opacity: a.o,
              transform: `rotate(${((n * 37) % 7 - 3) * 0.25}deg)`, filter: `drop-shadow(0 ${3 / z}px ${4 / z}px rgba(0,0,0,.45))` }} />;
          })()}
        </React.Fragment>;
      })}
      <PageMarks ch={ch} marks={marks} w={RC.W} h={RC.H} t={t} z={z} />
    </CamBox>;
  };

// ---------- NoteCard ----------
export const NoteCard: React.FC<{ ch: Ch; head: string; quote: string; foot?: string; w?: number; fs?: number; typeFrames?: number; marks?: PaperMark[]; cam?: Cam[]; tilt?: number; arrive?: boolean }> =
  ({ ch, head, quote, foot, w = 1500, fs = 58, typeFrames = 0, marks = [], cam, tilt = -1.0, arrive = true }) => {
    const th = theme(ch); const t = useCurrentFrame() / FPS;
    const lines = Math.ceil((quote.length * fs * 0.56) / (w - 200)) + 1;
    const h = 210 + lines * fs * 1.42 + (foot ? 90 : 40);
    const keys = cam ?? [{ at: 0, cx: w / 2, cy: h / 2, z: Math.min(1, 1500 / w, 820 / h) }];
    const z = useZ(keys);
    return <CamBox w={w} h={h} cam={keys} tilt={tilt} arrive={arrive}>
      <div style={{ position: "absolute", inset: 0, background: "#F2EBDA", borderRadius: 4, boxShadow: `0 ${18 / z}px ${40 / z}px rgba(0,0,0,.55)`,
        backgroundImage: `repeating-linear-gradient(180deg, transparent 0 ${fs * 1.42 - 2}px, rgba(90,80,70,.16) ${fs * 1.42 - 2}px ${fs * 1.42}px), linear-gradient(180deg, rgba(255,255,255,.2), rgba(0,0,0,.07))`,
        backgroundPosition: `0 ${150 + fs * 0.2}px, 0 0` }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 120, borderBottom: "3px solid rgba(21,17,12,.45)" }} />
      <div style={{ position: "absolute", left: 90, top: 44, fontFamily: typeFace(ch), fontSize: 40, color: th.ink, letterSpacing: "0.05em", whiteSpace: "pre" }}>{head}</div>
      <div style={{ position: "absolute", left: 100, right: 100, top: 160, fontFamily: typeFace(ch), fontSize: fs, color: th.ink, lineHeight: 1.42 }}>
        {(() => { let pos = 0; return quote.split(" ").map((wd, i) => { const s0 = pos; pos += wd.length + 1;  // wrap on words only (build.py mirrors this wrap for its marks)
          return <React.Fragment key={i}><span style={{ display: "inline-block", whiteSpace: "nowrap" }}>
            <Typed ch={ch} t={wd} fs={fs} color={th.ink} typeFrames={typeFrames <= 0 ? 0 : Math.max(1, Math.round(typeFrames * wd.length / quote.length))}
              start={typeFrames <= 0 ? 0 : Math.round(typeFrames * s0 / quote.length)} seed={9 + i * 3} /></span>{" "}</React.Fragment>; }); })()}
      </div>
      {foot && <div style={{ position: "absolute", left: 100, bottom: 34, fontFamily: typeFace(ch), fontSize: 32, color: th.ink, opacity: 0.8 }}>{foot}</div>}
      <PageMarks ch={ch} marks={marks} w={w} h={h} t={t} z={z} />
    </CamBox>;
  };

// ---------- ReelStrip ----------
export const ReelStrip: React.FC<{ ch: Ch; film: { url: string; w: number; h: number }; times: number[]; tilt?: number; y?: number; scale?: number; cut?: boolean }> =
  ({ ch, film, times, tilt = -2.5, y, scale = 1, cut }) => {
    const fr = useCurrentFrame(); const { W, H } = useBox(); const a = land(fr, true);
    const fw = 440, fh = 330, gap = 46, pad = 70;
    const sw = times.length * (fw + gap) + gap + (cut ? 160 : 0), sh = fh + pad * 2;
    return <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", left: W / 2 - sw / 2, top: (y ?? H / 2) - sh / 2 + a.dy, width: sw, height: sh, opacity: a.o,
        transform: `rotate(${tilt}deg) scale(${scale * a.s})`, filter: `${a.b > 0.2 ? `blur(${a.b}px) ` : ""}drop-shadow(0 16px 22px rgba(0,0,0,.6))` }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: cut ? sw - 160 : sw, height: sh, background: "#16120e", borderRadius: 3,
          backgroundImage: "repeating-linear-gradient(90deg, transparent 0 26px, #d8d0bf 26px 50px, transparent 50px 76px)", backgroundSize: "76px 30px",
          backgroundRepeat: "repeat-x", backgroundPosition: "0 18px" }} />
        <div style={{ position: "absolute", left: 0, bottom: 18, width: cut ? sw - 160 : sw, height: 30,
          backgroundImage: "repeating-linear-gradient(90deg, transparent 0 26px, #d8d0bf 26px 50px, transparent 50px 76px)" }} />
        {times.map((s, i) => <div key={i} style={{ position: "absolute", left: gap + i * (fw + gap), top: pad, width: fw, height: fh, overflow: "hidden", background: "#000",
          filter: `grayscale(1) sepia(${theme(ch).warmth}) contrast(1.1)` }}>
          <Freeze frame={0}><OffthreadVideo src={film.url} muted startFrom={Math.round(s * FPS)} style={{ width: fw, height: fh, objectFit: "cover" }} /></Freeze>
        </div>)}
        {cut && <div style={{ position: "absolute", right: 0, top: 0, width: 160, height: sh, background: "#16120e", opacity: 0.9,
          clipPath: "polygon(0 0, 60% 6%, 35% 22%, 70% 40%, 30% 58%, 65% 77%, 25% 92%, 0 100%)" }} />}
      </div>
    </AbsoluteFill>;
  };

// ---------- Exhibit (print + typed lines) ----------
export type ExLine = { t: string; at: number; ring?: number; tick?: number; strike?: number };
export const Exhibit: React.FC<{ ch: Ch; src: string; imgW: number; imgH: number; name: string; date?: string; lines?: ExLine[]; px?: number; py?: number; pw?: number; arrive?: boolean; lx?: number; ly?: number }> =
  ({ ch, src: s, imgW, imgH, name, date, lines = [], px = 640, py = 520, pw = 460, arrive = true, lx = 1010, ly = 300 }) => {
    const fr = useCurrentFrame(); const t = fr / FPS; const th = theme(ch); const { W, H } = useBox();
    const a = land(fr, arrive); const ph = pw * imgH / imgW;
    const lh = 84;
    return <AbsoluteFill>
      <div style={{ position: "absolute", left: px - pw / 2 - 18, top: py - ph / 2 - 18 + a.dy, width: pw + 36, opacity: a.o, transform: `rotate(-1.6deg) scale(${a.s})`,
        filter: a.b > 0.2 ? `blur(${a.b}px)` : undefined }}>
        <div style={{ background: "#F3EEE2", padding: 18, borderRadius: 10, boxShadow: "0 18px 40px rgba(0,0,0,.55), 0 3px 6px rgba(0,0,0,.4)", position: "relative" }}>
          <Img src={staticFile(s)} style={{ width: pw, height: ph, display: "block", borderRadius: 3, filter: `grayscale(1) sepia(${th.warmth}) contrast(1.1)` }} />
          {date && <div style={{ position: "absolute", right: -4, bottom: 28, transformOrigin: "100% 100%", transform: "rotate(-90deg) translate(100%, 0)", fontFamily: typeFace(ch), fontSize: 26, color: th.ink, opacity: 0.85, whiteSpace: "nowrap" }}>{date}</div>}
        </div>
      </div>
      <div style={{ position: "absolute", left: lx, top: ly, fontFamily: typeFace(ch), color: th.paper, textShadow: "0 2px 5px rgba(0,0,0,.9)" }}>
        <div style={{ fontSize: 52, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{name}</div>
        {lines.map((l, i) => t >= l.at ? <div key={i} style={{ position: "absolute", top: 96 + i * lh, whiteSpace: "nowrap" }}>
          <Typed ch={ch} t={l.t} fs={46} color={th.paper} typeFrames={8} start={f(l.at)} seed={20 + i * 4} style={{ whiteSpace: "pre" }} /></div> : null)}
      </div>
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {lines.map((l, i) => {
          const y = ly + 96 + i * lh + 28; const x0 = lx; const wpx = l.t.length * 46 * 0.56;
          const out: React.ReactNode[] = [];
          const pr = (at?: number) => at == null ? 0 : Math.max(0, Math.min(1, (t - at) * FPS / 9));
          if (l.tick != null && pr(l.tick) > 0) out.push(<Pencil key={`t${i}`} kind="tick" pts={[x0 - 50, y, 34]} seed={40 + i} w={10} prog={pr(l.tick)} col={th.accent} width={W} height={H} />);
          if (l.ring != null && pr(l.ring) > 0) out.push(<Pencil key={`r${i}`} kind="ring" pts={[x0 + wpx / 2, y, wpx / 2 + 34, 44]} seed={50 + i} w={11} prog={pr(l.ring)} col={th.accent} width={W} height={H} />);
          if (l.strike != null && pr(l.strike) > 0) out.push(<Pencil key={`s${i}`} kind="strike" pts={[x0 - 10, y, x0 + wpx + 10]} seed={60 + i} w={10} prog={pr(l.strike)} col={th.accent} width={W} height={H} />);
          return out;
        })}
      </AbsoluteFill>
    </AbsoluteFill>;
  };
