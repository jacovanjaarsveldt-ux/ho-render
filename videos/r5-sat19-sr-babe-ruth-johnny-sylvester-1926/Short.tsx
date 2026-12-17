import React from "react";
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, spring,
  Easing, continueRender, delayRender, registerRoot, Composition, Freeze, random,
} from "remotion";
import TL from "./timeline.json";

// r5 Shorts kit (14 Dec 2026). Rulebook: /Users/Shared/YouTube-Archive-Channels/pipeline/docs/SHORTS-RULES.md.
// Built from the r4 Fri 18 kit plus the longs' look (ho-demon-core, ho-area51, sr-dempsey, sr-burns-1908 sample-v2), in 9:16:
//   one archive look on every picture (grain + FILMGRADE + gate flicker, vignette 0.5-0.7; none of it on maps),
//   page = the real printed line lit on the spoken word, the rest of the page blurred and darkened (longs' Spot / Page),
//   film = FilmFrame (crop out logos and timecode, eased push, enlargement capped about 1.6x; low-res film is framed, not blown up),
//   freeze = a held film frame with a push, map = real map print with a camera move and a pin, cam = keyframed camera over a big image,
//   marks = rough hand-drawn strokes in the channel colour (ring, underline, arrow), at most 1 per shot.
// Removed from r4: caption mode "type" (paper strip) and cardFont "type" (both now fall back to Archivo), the smooth vector ring.
// r4 timelines still render: every r4 key and shot kind (img, clip) is read the same way.
//
// timeline.json keys (r4 + r5):
//   end, words[{w,s,e}], shots[], text[] (big cards, max 2), tags[] (small name/date/source tags), marks[], capFrom, capoff[], capup[], capband[], capbreak[], keyw[]
//   accent  : channel colour (HO blue #168AFF, SR red #E5322D)
//   cap     : "anton" | "lower" | "box" | "none"   ("type" is read as "lower")
//   hi      : "karaoke" | "key"
//   cardFont: "anton" | "archivo"   ("type" is read as "archivo")
//   look    : "ho" (cool grey) | "sr" (grey with a little sepia). Default from the accent colour. filmgrade: CSS filter string to override, "none" = off
//   grade   : optional extra CSS filter on every picture (r4 key, kept)
//   grain   : grain strength (default 0.20, 0 = off). stillFlicker: brightness flicker on stills (default 0.02; film always 0.05)
// shot kinds (every shot: a, b, kind, src; optional vig = vignette 0.5-0.7, color = keep colour (muted), grain = false):
//   img   r4 still: src=img/.., mv push|pull|zoomf|zoomk|panx|pany|hold|left|right|up|down, k, o, pos, z, fit ('contain' = over a blur of itself), filter
//   clip  r4 film: src=clips/.. or URL, from, rate, pos, zoom, push, bg, filter
//   film  src, at (source s), srcW, srcH (native px, REQUIRED for the cap), crop [x,y,w,h] fractions, z [z0,z1], o [ox,oy], rate, fit 'fill'|'frame', cap (1.6), fy (frame centre y, px)
//   freeze same keys as film; holds the frame at 'at' with a push (z default [1, 1.06]); fadeOut s
//   page  src (a real page scan, NOT upscaled), w, h (its px), line [x0,y0,x1,y1] (px of the printed line), litAt (s into the shot, default 0.5),
//         sc (screen px per page px; default fits the line to 920 px, max 2.0), z [z0,z1], dy (line centre offset from screen centre, default -80),
//         blur0 (before lit, 5), blur (after, 12), dim (0.28), pad (8 px around the line)
//   spot  longs-style pair made in Python: src (= plain), plain, lit, litAt, z
//   cam   src, w, h, cam [[t, scale, cx, cy], ...] (t in s into the shot, cx/cy in image px)
//   map   cam keys + pin [x, y] (image px), pinAt (s). No grain, no flicker.
// marks: {a, b, ring:[cx,cy,rx,ry]} | {a, b, underline:[x0,y,x1]} | {a, b, arrow:[x0,y0,x1,y1]} (r4 SVG path strings still draw), seed
// newsletter CTA (15 Dec 2026, The Morning Replay): cta "popup" | "endcard" | "none" (default none = the Short renders exactly as before), ch "ho" | "sr",
//   ctaFx "envelope" (default) | "cursor" (fallback: a cursor clicks the button).
//   Set it with `python3 ../r5-common/cta.py popup|endcard|none ho|sr mid|late|end` in the build folder (or bt.finish(..., cta=, ch=, cta_slot=)): it plans the pop-up
//   window (ctaWin, ctaSlot; 5.5 s, at least 4.0 s; moved or skipped when a top-of-frame card, tag, mark or raised caption is on screen; logged to cta.log and ctaLog), and copies
//   NewsletterCta.tsx + public/cta/morning-replay-logo.jpg into the build. endcard adds 5.0 s after "end" (mix.py pads the mix to match).
//   Composition "Tail" = the last tailSec (default 9) s, for CTA previews.
const FPS = 30;
const W = 1080, H = 1920;
const f = (s: number) => Math.round(s * FPS);
const INK = "#0c0b0a";
const tl = TL as any;
const ACC = tl.accent ?? "#168AFF";
const LOOK = tl.look ?? (/^#e/i.test(ACC) ? "sr" : "ho");
const FILMGRADE = tl.filmgrade === "none" ? "" : (tl.filmgrade ?? (LOOK === "sr" ? "grayscale(1) sepia(0.22) contrast(1.12) brightness(0.98)" : "grayscale(1) contrast(1.12) brightness(0.97)"));
const PAGETONE = LOOK === "sr" ? "grayscale(1) sepia(0.3) contrast(1.15) brightness(0.96)" : "grayscale(1) contrast(1.15) brightness(0.96)";
const COLORGRADE = "saturate(0.55) contrast(1.05)";
const XGRADE = tl.grade && tl.grade !== "none" ? tl.grade : "";
const ANTON = "Anton, Impact, sans-serif", TYPE = "'Special Elite', 'Courier New', monospace", ARCH = "Archivo, 'Arial Black', sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.45, 0, 0.25, 1);
const hf = delayRender("fonts");
Promise.all([
  ["Anton", "Anton.woff2", "400"], ["Special Elite", "SpecialElite-Regular.ttf", "400"], ["Archivo", "Archivo-900.woff2", "900"],
].map(([n, file, w]) => new FontFace(n, `url(${staticFile(file)})`, { weight: w }).load().then((ff) => (document.fonts as any).add(ff)))).then(() => continueRender(hf));

type Shot = { a: number; b: number; kind: string; src: string; mv?: string };
type Wd = { w: string; s: number; e: number };
const words = tl.words as Wd[];
const END = tl.end as number;
const NOTEX = new Set(["map", "counter"]);  // no grain, no flicker, light vignette

const look = (x: any, flick = 1) => `${x.color ? COLORGRADE : FILMGRADE} ${XGRADE} ${x.filter ?? ""} brightness(${flick.toFixed(4)})`.replace(/\s+/g, " ").trim();
const useFlicker = (amt: number) => { const fr = useCurrentFrame(); return 1 + (random(`fl${fr}`) - 0.5) * amt; };
const STILLFL = tl.stillFlicker ?? 0.02;

const Vignette: React.FC<{ s?: number }> = ({ s = 0.55 }) =>
  <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 52%, rgba(0,0,0,${s}) 100%)` }} />;

const Grain: React.FC = () => {
  const fr = useCurrentFrame(); const t = fr / FPS;
  const sh = (tl.shots as any[]).find((s) => t >= s.a && t < s.b);
  const amt = tl.grain ?? 0.2;
  if (!amt || (sh && (NOTEX.has(sh.kind) || sh.grain === false))) return null;
  return <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "overlay", opacity: amt }}>
    <svg width={W} height={H}><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={fr % 12} /><feColorMatrix type="saturate" values="0" /></filter>
      <rect width={W} height={H} filter="url(#g)" /></svg>
  </AbsoluteFill>;
};

// r4 still, with the r5 look
const Still: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame(); const x: any = s; const D = f(s.b - s.a);
  const fl = useFlicker(STILLFL);
  const t = interpolate(fr, [0, D], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const tl0 = interpolate(fr, [0, D], [0, 1], clamp);
  const mv = s.mv ?? "push"; const o = x.o ?? "50% 47%";
  const scl = mv === "hold" ? 1.0 : mv === "zoomk" ? 1.0 + (x.k ?? 0.14) * Math.sqrt(tl0) : mv === "zoomf" ? 1.0 + 0.36 * Math.sqrt(tl0) : mv === "zoom" ? 1.0 + 0.30 * t : mv === "pull" ? 1.12 - 0.10 * t : mv === "push" ? 1.0 + (x.k ?? 0.10) * t : 1.06 + 0.04 * t;
  const dx = mv === "left" ? 30 - 60 * t : mv === "right" ? -30 + 60 * t : 0;
  const dy = mv === "up" ? 40 - 80 * t : mv === "down" ? -40 + 80 * t : 0;
  const vig = <Vignette s={x.vig ?? 0.55} />;
  if (mv === "panx" || mv === "pany") {
    const wide = mv === "panx"; const iw = wide ? H * x.ar : W; const ih = wide ? H : W / x.ar;
    const ov = wide ? iw - W : ih - H;
    const k = interpolate(fr, [0, f(x.pd ?? (s.b - s.a))], [0, 1], { ...clamp, easing: x.pe === "linear" ? Easing.linear : Easing.inOut(Easing.sin) });
    const off = ov * (x.p0 + (x.p1 - x.p0) * k); const z = 1 + (x.pz ?? 0.04) * tl0;
    const tr = wide ? `translateX(${-off}px) scale(${z})` : `translateY(${-off}px) scale(${z})`;
    const org = wide ? `${off + W / 2}px ${x.poy ?? "50%"}` : `50% ${off + H / 2}px`;
    return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
      <Img src={staticFile(s.src)} style={{ position: "absolute", top: 0, left: 0, height: ih, width: iw, transformOrigin: org, transform: tr, filter: look(x, fl) }} />
      {vig}
    </AbsoluteFill>;
  }
  const z0 = x.z ?? 1;
  return <AbsoluteFill style={{ overflow: "hidden", background: INK }}>
    {x.fit === "contain" && <Img src={staticFile(s.src)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: `${look(x)} blur(30px) brightness(.42)`, transform: "scale(1.15)" }} />}
    <Img src={staticFile(s.src)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: x.fit ?? "cover", objectPosition: x.pos ?? "50% 50%", transformOrigin: o, transform: `translate(${dx}px, ${dy}px) scale(${scl * z0})`, filter: look(x, fl) }} />
    {vig}
  </AbsoluteFill>;
};

// r4 clip, with the r5 look (film flicker and a light gate weave)
const Clip: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame(); const x = s as any;
  const fl = useFlicker(0.05);
  const t = interpolate(fr, [0, f(s.b - s.a)], [0, 1], clamp);
  const sc = (x.zoom ?? 1) * (1 + (x.push ?? 0.04) * t);
  const wx = (random(`wx${fr}`) - 0.5) * 2, wy = (random(`wy${fr}`) - 0.5) * 2;
  const src = s.src.startsWith("http") ? s.src : staticFile(s.src);
  const st: any = { width: "100%", height: "100%", objectFit: x.fit ?? "cover", objectPosition: x.pos ?? "50% 50%", filter: look({ ...x, filter: x.filter ?? "contrast(1.04)" }, fl), transformOrigin: x.o ?? "50% 50%", transform: `translate(${wx}px, ${wy}px) scale(${sc})` };
  const rate = x.rate ?? 1;
  return <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
    {x.bg && <OffthreadVideo src={src} startFrom={f(x.from ?? 0)} muted playbackRate={rate} style={{ ...st, objectFit: "cover", filter: `${look(x)} blur(28px) brightness(.45)`, transform: "scale(1.2)" }} />}
    <AbsoluteFill><OffthreadVideo src={src} startFrom={f(x.from ?? 0)} muted playbackRate={rate} style={st} /></AbsoluteFill>
    <Vignette s={x.vig ?? 0.7} />
  </AbsoluteFill>;
};

// FilmFrame (sr-dempsey) in 9:16. crop = [x, y, w, h] fractions of the source frame (keeps logos, captions and timecode out).
// fill: the crop covers the whole 1080x1920 frame. frame: the crop sits in a window over a dark blur of itself.
// Enlargement cap: screen px per source px never above cap (1.6). A fill that would pass it is shown framed instead.
const filmLayout = (s: any) => {
  const [cx, cy, cw, ch] = s.crop ?? [0, 0, 1, 1];
  const z1 = Math.max(...(s.z ?? [1, 1.04]));
  const cap = s.cap ?? 1.6;
  const pw = cw * (s.srcW ?? 1920), ph = ch * (s.srcH ?? 1080);
  const fillK = Math.max(W / pw, H / ph);
  const mode = s.fit === "frame" || (s.fit !== "fill" && fillK * z1 > cap) ? "frame" : "fill";
  if (mode === "fill") return { mode, k: fillK, bw: W, bh: H, bx: 0, by: 0 };
  const k = Math.min(W / pw, (H * 0.8) / ph, cap / z1);
  const bw = pw * k, bh = ph * k;
  return { mode, k, bw, bh, bx: (W - bw) / 2, by: (s.fy ?? H * 0.46) - bh / 2 };
};
const FilmFrame: React.FC<{ s: any; dur: number; still?: boolean }> = ({ s, dur, still }) => {
  const fr = useCurrentFrame(), t = fr / FPS;
  const L = filmLayout(s);
  const [cx, cy, cw, ch] = s.crop ?? [0, 0, 1, 1];
  const vw = (s.srcW ?? 1920) * L.k, vh = (s.srcH ?? 1080) * L.k;
  const z = interpolate(t, [0, dur], s.z ?? (still ? [1, 1.06] : [1, 1.04]), { ...clamp, easing: ease });
  const fl = useFlicker(still ? STILLFL : 0.05);
  const wx = still ? 0 : (random(`wx${fr}`) - 0.5) * 2, wy = still ? 0 : (random(`wy${fr}`) - 0.5) * 2;
  const src = String(s.src).startsWith("http") ? s.src : staticFile(s.src);
  // the crop centred in its box, then the push about o (fractions of the box)
  const left = (L.bw - cw * vw) / 2 - cx * vw, top = (L.bh - ch * vh) / 2 - cy * vh;
  const vid = (filter: string, extra?: any) => <OffthreadVideo src={src} startFrom={f(s.at ?? 0)} playbackRate={s.rate ?? 1} muted
    style={{ position: "absolute", left, top, width: vw, height: vh, maxWidth: "none", filter, ...extra }} />;
  const v = still ? <Freeze frame={0}>{vid(look(s, fl))}</Freeze> : vid(look(s, fl));
  const o = s.o ?? [0.5, 0.5];
  const out = s.fadeOut ? interpolate(t, [dur - s.fadeOut, dur], [1, 0], clamp) : 1;
  return <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
    <AbsoluteFill style={{ opacity: out }}>
      {L.mode === "frame" && <AbsoluteFill style={{ transform: "scale(1.25)" }}>
        <div style={{ position: "absolute", left: L.bx, top: L.by, width: L.bw, height: L.bh, transform: `scale(${H / L.bh})`, transformOrigin: "50% 50%" }}>
          <Freeze frame={0}>{vid(`${look(s)} blur(14px) brightness(0.32)`)}</Freeze>
        </div>
      </AbsoluteFill>}
      <div style={{ position: "absolute", left: L.bx, top: L.by, width: L.bw, height: L.bh, overflow: "hidden", boxShadow: L.mode === "frame" ? "0 0 50px rgba(0,0,0,.7)" : undefined }}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${wx}px, ${wy}px) scale(${z})`, transformOrigin: `${o[0] * 100}% ${o[1] * 100}%` }}>{v}</div>
      </div>
    </AbsoluteFill>
    <Vignette s={s.vig ?? 0.7} />
  </AbsoluteFill>;
};

// Page (longs' Spot / Page): a real page scan. The camera sits on ONE printed line; on the spoken word (litAt) that line stays sharp
// and bright while the rest of the page blurs past reading and darkens. Nothing is typed or redrawn: it is the scan itself.
const Page: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const t = useCurrentFrame() / FPS;
  const [x0, y0, x1, y1] = s.line;
  const sc = s.sc ?? Math.min(2.0, 920 / Math.max(1, x1 - x0));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const ay = H / 2 + (s.dy ?? -80);
  const z = interpolate(t, [0, dur], s.z ?? [1, 1.05], { ...clamp, easing: ease });
  const litAt = s.litAt ?? 0.5;
  const lit = interpolate(t, [litAt - 0.1, litAt + 0.45], [0, 1], { ...clamp, easing: ease });
  const fade = 1;  // this build: hard cut into a page (the 0.2 s fade showed a near-black frame)
  const fl = useFlicker(STILLFL);
  const box = { position: "absolute" as const, left: W / 2 - cx * sc, top: ay - cy * sc, width: s.w * sc, height: s.h * sc };
  const pad = s.pad ?? 8;
  const Y0 = ay + (y0 - cy) * sc - pad, Y1 = ay + (y1 - cy) * sc + pad;
  const X0 = W / 2 + (x0 - cx) * sc - pad * 1.5, X1 = W / 2 + (x1 - cx) * sc + pad * 1.5;
  const soft = 10;
  const vmask = `linear-gradient(to bottom, transparent ${Y0 - soft}px, #000 ${Y0 + soft * 0.4}px, #000 ${Y1 - soft * 0.4}px, transparent ${Y1 + soft}px)`;
  const blur = interpolate(lit, [0, 1], [s.blur0 ?? 5, s.blur ?? 12]);
  const bright = interpolate(lit, [0, 1], [0.62, s.dim ?? 0.28]);
  const tone = `${PAGETONE} ${XGRADE} brightness(${fl.toFixed(4)})`;
  return <AbsoluteFill style={{ background: INK, overflow: "hidden", opacity: fade }}>
    <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: `${W / 2}px ${ay}px` }}>
      <div style={box}><Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", filter: `${tone} blur(${blur.toFixed(2)}px) brightness(${bright.toFixed(3)})` }} /></div>
      <AbsoluteFill style={{ WebkitMaskImage: vmask, maskImage: vmask, clipPath: `inset(0px ${Math.max(0, W - X1)}px 0px ${Math.max(0, X0)}px)` }}>
        <div style={box}><Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", filter: `${tone} brightness(${interpolate(lit, [0, 1], [1, 1.06]).toFixed(3)})` }} /></div>
      </AbsoluteFill>
    </AbsoluteFill>
    <Vignette s={s.vig ?? 0.6} />
  </AbsoluteFill>;
};

// Spot made in Python the longs' way (plain + lit images of the same real page)
const Spot: React.FC<{ s: any; dur: number }> = ({ s, dur }) => {
  const t = useCurrentFrame() / FPS;
  const z = interpolate(t, [0, dur], s.z ?? [1, 1.05], { ...clamp, easing: ease });
  const lit = interpolate(t, [(s.litAt ?? 0.5) - 0.1, (s.litAt ?? 0.5) + 0.45], [0, 1], { ...clamp, easing: ease });
  const st = { width: W, height: H, position: "absolute" as const, transform: `scale(${z})`, transformOrigin: "50% 46%" };
  return <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
    <Img src={staticFile(s.plain ?? s.src)} style={st} />
    <Img src={staticFile(s.lit)} style={{ ...st, opacity: lit }} />
    <Vignette s={s.vig ?? 0.55} />
  </AbsoluteFill>;
};

const lerpCam = (t: number, cam: number[][]) => {
  if (t <= cam[0][0]) return cam[0].slice(1);
  for (let i = 0; i < cam.length - 1; i++) {
    const [t0, ...a] = cam[i], [t1, ...b] = cam[i + 1];
    if (t <= t1) { const k = ease((t - t0) / Math.max(0.001, t1 - t0)); return a.map((v, j) => v + (b[j] - v) * k); }
  }
  return cam[cam.length - 1].slice(1);
};
const Cam: React.FC<{ s: any; filter?: string; vig?: number; children?: React.ReactNode }> = ({ s, filter, vig, children }) => {
  const t = useCurrentFrame() / FPS;
  const [sc, cx, cy] = lerpCam(t, s.cam);
  return <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: W / 2 - cx * sc, top: H / 2 - cy * sc, width: s.w * sc, height: s.h * sc }}>
      <Img src={staticFile(s.src)} style={{ width: "100%", height: "100%", filter }} />
      {children}
    </div>
    <Vignette s={vig ?? s.vig ?? 0.55} />
  </AbsoluteFill>;
};
const CamShot: React.FC<{ s: any }> = ({ s }) => { const fl = useFlicker(STILLFL); return <Cam s={s} filter={look(s, fl)} />; };

// MapShot (sr-dempsey / Sample.tsx): a real map print, camera move, pin drop and a pulse ring in the channel colour. No grain, no flicker.
const MapShot: React.FC<{ s: any }> = ({ s }) => {
  const t = useCurrentFrame() / FPS;
  const [sc] = lerpCam(t, s.cam);
  const pinT = t - (s.pinAt ?? 1.2);
  const drop = interpolate(pinT, [0, 0.25], [-60, 0], { ...clamp, easing: Easing.out(Easing.back(2)) });
  const ring = pinT > 0.2 ? ((pinT - 0.2) % 1.2) / 1.2 : 0;
  const r = (s.pinR ?? 16) / sc;
  return <Cam s={s} vig={s.vig ?? 0.5} filter={s.filter ?? "sepia(0.15) contrast(1.05) brightness(0.95)"}>
    {s.pin && pinT > 0 && <svg width={s.w} height={s.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `scale(${sc})`, transformOrigin: "0 0" }}>
      <circle cx={s.pin[0]} cy={s.pin[1]} r={r * (1 + 4 * ring)} fill="none" stroke={ACC} strokeWidth={3 / sc} opacity={1 - ring} />
      <circle cx={s.pin[0]} cy={s.pin[1] + drop / sc} r={r} fill={ACC} stroke="#1a0606" strokeWidth={2 / sc} />
    </svg>}
  </Cam>;
};

// cards: Anton or Archivo only (cardFont "type" is gone: a typewriter card reads as an invented document)
const cardFont = tl.cardFont === "archivo" || tl.cardFont === "type" ? ARCH : ANTON;
const Big: React.FC<{ x: any; dur: number }> = ({ x, dur }) => {
  const fr = useCurrentFrame();
  const sp = spring({ frame: fr, fps: FPS, config: { damping: 14, stiffness: 200 } });
  const out = interpolate(fr, [dur - 6, dur], [1, 0], clamp);
  const now = !!x.now; const fs = x.fs ?? 112;
  return <AbsoluteFill style={{ alignItems: "center", paddingTop: x.y ?? 320 }}>
    {x.shade && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: (x.y ?? 320) + fs * 3, background: `linear-gradient(rgba(0,0,0,${x.shade}), rgba(0,0,0,0))` }} />}
    <div style={{ whiteSpace: "pre-line", fontFamily: cardFont, fontWeight: 900, textTransform: "uppercase", fontSize: fs, lineHeight: 0.98, textAlign: "center", maxWidth: 960, color: x.color ?? "#fff", opacity: (now ? 1 : Math.min(1, fr / 3)) * out, transform: `scale(${now ? 1 : interpolate(sp, [0, 1], [1.25, 1])}) rotate(${x.rot ?? -1.5}deg)`, WebkitTextStroke: "7px #15110C", paintOrder: "stroke fill", textShadow: "0 7px 0 rgba(0,0,0,.6), 0 0 30px rgba(0,0,0,.5)" }}>
      {String(x.t).split("|").map((p: string, i: number) => <span key={i} style={{ color: i % 2 === 1 ? ACC : undefined }}>{p}</span>)}
    </div>
  </AbsoluteFill>;
};

// rough hand-drawn mark (lib-desk Marks.tsx AccentMark): a seeded wobble so every render is the same, drawn on in about 10 frames
const rnd = (seed: number) => { const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
function wobblePath(pts: number[][], seed: number, amp: number, steps = 6) {
  const out: number[][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [xa, ya] = pts[i], [xb, yb] = pts[i + 1];
    for (let k = 0; k < steps; k++) {
      const t = k / steps; const j = (rnd(seed + i * 7 + k) - 0.5) * 2 * amp;
      const nx = -(yb - ya), ny = xb - xa, L = Math.hypot(nx, ny) || 1;
      out.push([xa + (xb - xa) * t + nx / L * j, ya + (yb - ya) * t + ny / L * j]);
    }
  }
  out.push(pts[pts.length - 1]);
  return "M " + out.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ");
}
function ringPath(cx: number, cy: number, rx: number, ry: number, seed: number) {
  const n = 40, pts: number[][] = [], a0 = -2.2 + rnd(seed) * 0.4, rot = -0.14;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * Math.PI * 2.18; const k = 1 + (rnd(seed + i) - 0.5) * 0.05 + (i / n) * 0.06;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k; const c = Math.cos(rot), sn = Math.sin(rot);
    pts.push([cx + x * c - y * sn, cy + x * sn + y * c]);
  }
  return "M " + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ");
}
const Mark: React.FC<{ m: any; dur: number; i: number }> = ({ m, dur, i }) => {
  const fr = useCurrentFrame();
  const p = interpolate(fr, [0, m.draw ?? 10], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const out = interpolate(fr, [dur - 6, dur], [1, 0], clamp);
  const seed = m.seed ?? 3 + i * 17;
  const paths: string[] = [];
  if (m.ring) paths.push(ringPath(m.ring[0], m.ring[1], m.ring[2], m.ring[3], seed));
  if (m.underline) paths.push(wobblePath([[m.underline[0], m.underline[1]], [m.underline[2], m.underline[1] + 4]], seed, 2.5));
  if (Array.isArray(m.arrow)) {
    const [xa, ya, xb, yb] = m.arrow; const mx = (xa + xb) / 2 + (yb - ya) * 0.18, my = (ya + yb) / 2 - (xb - xa) * 0.18;
    const cv: number[][] = []; for (let k = 0; k <= 12; k++) { const t = k / 12; cv.push([(1 - t) ** 2 * xa + 2 * (1 - t) * t * mx + t * t * xb, (1 - t) ** 2 * ya + 2 * (1 - t) * t * my + t * t * yb]); }
    paths.push(wobblePath(cv, seed, 1.5, 2));
    const ang = Math.atan2(yb - cv[10][1], xb - cv[10][0]), L = 48;
    paths.push(`M ${xb - L * Math.cos(ang - 0.5)} ${yb - L * Math.sin(ang - 0.5)} L ${xb} ${yb} L ${xb - L * Math.cos(ang + 0.5)} ${yb - L * Math.sin(ang + 0.5)}`);
  } else if (typeof m.arrow === "string") paths.push(m.arrow);
  const n = paths.length;
  return <AbsoluteFill style={{ opacity: out, pointerEvents: "none" }}>
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 3px 2px rgba(0,0,0,.55))" }}>
      {paths.map((d, k) => { const q = Math.max(0, Math.min(1, p * n - k)); return <path key={k} d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - q} fill="none" stroke={ACC} strokeWidth={m.w ?? 11} strokeLinecap="round" strokeLinejoin="round" />; })}
    </svg>
  </AbsoluteFill>;
};

// small tag (name, date, place, source, "stand-in"): dark chip, typewriter type is allowed here only
type Tag = { a: number; b: number; top: string; bottom: string; x?: number; y?: number; now?: boolean };
const TagC: React.FC<{ g: Tag }> = ({ g }) => {
  const fr = useCurrentFrame(); const dur = f(g.b - g.a); const a = g.now ? 9999 : Math.floor(fr * 2.8);
  const p = g.top.slice(0, a); const w = g.bottom.slice(0, Math.max(0, a - (g.top === "" ? 0 : g.top.length + 2)));
  const op = g.now ? interpolate(fr, [dur - 8, dur], [1, 0], clamp) : interpolate(fr, [0, 3, dur - 8, dur], [0, 1, 1, 0], clamp);
  const sh = "0 1px 1px rgba(0,0,0,.95), 0 0 8px rgba(0,0,0,.8)";
  return <div style={{ position: "absolute", left: (g.x ?? 120) - 18, top: (g.y ?? 1170) - 12, padding: "10px 16px", borderRadius: 6, background: "rgba(12,9,5,.62)", opacity: op, fontFamily: TYPE, color: "rgba(246,239,222,.98)", textShadow: sh, maxWidth: 860, whiteSpace: "nowrap" }}>
    {g.top !== "" && <div style={{ fontSize: 26, letterSpacing: "0.18em", textTransform: "uppercase" }}>{p}</div>}
    {g.top !== "" && <div style={{ width: Math.min(1, a / Math.max(1, g.top.length)) * 46, height: 2, background: ACC, margin: "7px 0 6px" }} />}
    <div style={{ fontSize: 34 }}>{w}</div>
  </div>;
};

const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const mode = tl.cap === "type" ? "lower" : (tl.cap ?? "anton");
  if (mode === "none") return null;
  if (t < (tl.capFrom ?? 0)) return null;
  if ((tl.text as any[]).some((x) => t >= x.a && t < x.b && !x.keepcap)) return null;
  if (((tl.capoff ?? []) as any[]).some((x) => t >= x.a && t < x.b)) return null;
  const maxw = mode === "anton" ? 3 : mode === "box" ? 4 : 5;
  const groups: { w: Wd; i: number }[][] = []; let cur: { w: Wd; i: number }[] = [];
  const brk = new Set<number>((tl.capbreak ?? []) as number[]);
  words.forEach((w, i) => { if (brk.has(i) && cur.length) { groups.push(cur); cur = []; } cur.push({ w, i }); if (cur.length >= maxw || /[.,!?…:]$/.test(w.w)) { groups.push(cur); cur = []; } });
  if (cur.length) groups.push(cur);
  const gi = groups.findIndex((gr, i) => t >= gr[0].w.s - 0.08 && t < Math.min(groups[i + 1]?.[0].w.s ?? 1e9, gr[gr.length - 1].w.e + 0.5));
  if (gi < 0) return null; const g = groups[gi];
  const up = ((tl.capup ?? []) as any[]).some((c) => t >= c.a && t < c.b);
  const bx = mode === "box" || ((tl.capband ?? []) as any[]).some((c) => t >= c.a && t < c.b);
  const keys = new Set<number>((tl.keyw ?? []) as number[]);
  const on = (w: Wd, i: number) => tl.hi === "key" ? keys.has(i) : (t >= w.s - 0.03 && t < w.e + 0.05);
  const word = (w: Wd, i: number, k: number) =>
    <span key={k} style={{ display: "inline-block", color: on(w, i) ? ACC : "#fff", WebkitTextStroke: mode === "box" ? "0" : "6px #000", paintOrder: "stroke fill", textShadow: mode === "box" ? "none" : "0 4px 0 #000, 0 0 14px rgba(0,0,0,.9)", marginRight: mode === "anton" ? 14 : 12 }}>{w.w}</span>;
  const pb = up ? 1340 : (tl.capY ?? (mode === "lower" ? 470 : 440));
  const style: any = mode === "anton" ? { fontFamily: ANTON, textTransform: "uppercase", fontSize: 66, lineHeight: 1.1 }
    : mode === "lower" ? { fontFamily: ARCH, fontWeight: 900, fontSize: 56, lineHeight: 1.12 }
    : { fontFamily: ARCH, fontWeight: 900, fontSize: 54, lineHeight: 1.15 };
  return <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: pb }}>
    <div style={{ ...style, textAlign: "center", maxWidth: 900, ...(bx ? { background: "rgba(10,8,6,.78)", padding: "8px 8px 12px 22px", borderRadius: 12 } : {}) }}>
      {g.map((x, k) => word(x.w, x.i, k))}
    </div>
  </AbsoluteFill>;
};

const ShotView: React.FC<{ s: any }> = ({ s }) => {
  const dur = s.b - s.a;
  switch (s.kind) {
    case "clip": return <Clip s={s} />;
    case "film": return <FilmFrame s={s} dur={dur} />;
    case "freeze": return <FilmFrame s={s} dur={dur} still />;
    case "page": return <Page s={s} dur={dur} />;
    case "spot": return <Spot s={s} dur={dur} />;
    case "cam": return <CamShot s={s} />;
    case "map": return <MapShot s={s} />;
    default: return <Still s={s} />;
  }
};

// at most 1 mark per shot: a second mark that starts inside the same shot is not drawn
const SHOTS = tl.shots as any[];
const shotAt = (t: number) => SHOTS.findIndex((s) => t >= s.a && t < s.b);
const MARKS = (() => { const seen = new Set<number>(); return ((tl.marks ?? []) as any[]).filter((m) => { const i = shotAt(m.a + 0.01); if (seen.has(i)) return false; seen.add(i); return true; }); })();

const Reel: React.FC<{ bare?: boolean }> = ({ bare }) => <AbsoluteFill style={{ background: INK }}>
  {SHOTS.map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}><ShotView s={s} /></Sequence>)}
  <Grain />
  {MARKS.map((m, i) => <Sequence key={`m${i}`} from={f(m.a)} durationInFrames={Math.max(1, f(m.b) - f(m.a))}><Mark m={m} i={i} dur={f(m.b) - f(m.a)} /></Sequence>)}
  {!bare && (tl.tags as Tag[]).map((g, i) => <Sequence key={`g${i}`} from={f(g.a)} durationInFrames={Math.max(1, f(g.b) - f(g.a))}><TagC g={g} /></Sequence>)}
  {!bare && (tl.text as any[]).map((x, i) => <Sequence key={`t${i}`} from={f(x.a)} durationInFrames={Math.max(1, f(x.b) - f(x.a))}><Big x={x} dur={f(x.b) - f(x.a)} /></Sequence>)}
  {!bare && <Captions />}
</AbsoluteFill>;

// ---- newsletter CTA switch (optional module: without NewsletterCta.tsx next to this file the Short still bundles; cta must then be "none")
declare const require: any;
const CTACTX = require.context(".", false, /NewsletterCta\.tsx$/);
const CTAMOD: any = CTACTX.keys().length ? CTACTX(CTACTX.keys()[0]) : null;
const CTA: string = tl.ctaSkip ? "none" : (tl.cta ?? "none");
if (CTA !== "none" && !CTAMOD) throw new Error(`timeline cta "${CTA}" but NewsletterCta.tsx is not in the build folder (run ../r5-common/cta.py)`);
const CH = tl.ch ?? (LOOK === "sr" ? "sr" : "ho");
const ENDF = f(END);
const XF = CTA === "endcard" ? CTAMOD.END_FRAMES : 0;
const TOTALF = ENDF + XF;
const WIN: number[] = tl.ctaWin ?? [Math.max(0, END - (CTAMOD?.POP_FRAMES ?? 165) / FPS), END];
const Root: React.FC = () => CTA === "none" ? <Reel /> : <AbsoluteFill style={{ background: INK }}>
  <Sequence durationInFrames={ENDF}><Reel /></Sequence>
  {CTA === "popup" && <Sequence from={f(WIN[0])} durationInFrames={Math.max(1, Math.min(ENDF, f(WIN[1])) - f(WIN[0]))}><CTAMOD.NewsletterPopup ch={CH} fx={tl.ctaFx ?? "envelope"} /></Sequence>}
  {CTA === "endcard" && <Sequence from={ENDF} durationInFrames={XF}><CTAMOD.NewsletterEndCard ch={CH} fx={tl.ctaFx ?? "envelope"} bg={<Freeze frame={ENDF - 1}><Reel bare /></Freeze>} /></Sequence>}
</AbsoluteFill>;
const TAILF = Math.min(TOTALF - 1, Math.max(0, TOTALF - f(tl.tailSec ?? 9)));
const Tail: React.FC = () => <Sequence from={-TAILF}><Root /></Sequence>;

registerRoot(() => <>
  <Composition id="Short" component={Root} durationInFrames={TOTALF} fps={FPS} width={W} height={H} />
  <Composition id="First3" component={Root} durationInFrames={90} fps={FPS} width={W} height={H} />
  <Composition id="Tail" component={Tail} durationInFrames={TOTALF - TAILF} fps={FPS} width={W} height={H} />
</>);
