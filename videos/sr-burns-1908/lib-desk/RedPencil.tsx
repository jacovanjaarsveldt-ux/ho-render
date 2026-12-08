// RedPencil: the narrator's wax pencil (replaces the clean-vector look of AccentMark for rings, underlines, arrows, ticks).
// Jaco 7 Dec: the smooth red ellipse "looks AI". Every mark here differs by seed: the hand drifts (low-frequency jitter),
// pressure ramps in at touch-down, wanders, and lifts off; rings overshoot their start and flick out; the wax breaks up
// on the paper tooth (SVG turbulence mask). PIL twin for stills: voice-clone/design-options/src/redpencil.py (same maths).
import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { Ch, rnd, theme, useBox } from "./theme";

type P = [number, number];

// seeded stream
function rng(seed: number) { let i = 0; return (a = 0, b = 1) => a + (b - a) * rnd(seed * 101.7 + i++ * 13.37); }

// low-frequency 1-D noise: random knots, cosine-interpolated
function smooth(r: ReturnType<typeof rng>, n: number, knots: number, amp: number) {
  const k = Array.from({ length: knots + 1 }, () => r(-1, 1));
  return Array.from({ length: n }, (_, i) => {
    const u = (i / Math.max(1, n - 1)) * knots, j = Math.min(Math.floor(u), knots - 1), t = (1 - Math.cos((u - j) * Math.PI)) / 2;
    return (k[j] * (1 - t) + k[j + 1] * t) * amp;
  });
}

export function ringPath(cx: number, cy: number, rx: number, ry: number, seed: number): P[] {
  const r = rng(seed), ov = r(0.12, 0.28), tilt = r(-0.16, 0.06), a0 = r(-2.7, -2.0), n = 140, grow = r(0.04, 0.1);
  const dr = smooth(r, n, 5, 0.06), dx = smooth(r, n, 3, rx * 0.05), dy = smooth(r, n, 3, ry * 0.06);
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = a0 + u * Math.PI * 2 * (1 + ov), k = 1 + dr[i] + u * grow;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k * (1 - 0.06 * Math.sin(a * 2)), c = Math.cos(tilt), s = Math.sin(tilt);
    pts.push([cx + x * c - y * s + dx[i], cy + x * s + y * c + dy[i]]);
  }
  let [x2, y2] = pts[n - 1]; let ang = Math.atan2(y2 - pts[n - 2][1], x2 - pts[n - 2][0]); const L = r(0.18, 0.32) * rx;
  for (let i = 1; i < 9; i++) { ang += r(0.02, 0.06); x2 += Math.cos(ang) * L / 8; y2 += Math.sin(ang) * L / 8; pts.push([x2, y2]); }
  return pts;
}

export function underlinePath(x0: number, y: number, x1: number, seed: number): P[] {
  const r = rng(seed), n = 60, dy = smooth(r, n, 3, 4), slope = r(-0.025, 0.015);
  const pts: P[] = Array.from({ length: n }, (_, i) => [x0 + ((x1 - x0) * i) / (n - 1), y + dy[i] + (slope * (x1 - x0) * i) / (n - 1)] as P);
  const [xe, ye] = pts[n - 1]; for (let i = 1; i < 6; i++) pts.push([xe + i * 4, ye - i * i * 0.6]);
  return pts;
}

export function arrowPaths(x0: number, y0: number, x1: number, y1: number, seed: number): P[][] {
  const r = rng(seed), mx = (x0 + x1) / 2 + (y1 - y0) * r(0.12, 0.22), my = (y0 + y1) / 2 - (x1 - x0) * r(0.12, 0.22), n = 50, wob = smooth(r, n, 3, 3);
  const shaft: P[] = Array.from({ length: n }, (_, i) => { const t = i / (n - 1);
    return [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1 + wob[i], (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1 - wob[i]] as P; });
  const ang = Math.atan2(y1 - shaft[n - 6][1], x1 - shaft[n - 6][0]), L = Math.hypot(x1 - x0, y1 - y0) * 0.16;
  const a1 = ang + Math.PI - r(0.4, 0.55), a2 = ang + Math.PI + r(0.4, 0.55), k = r(0.8, 1.1);
  const head: P[] = [[x1 + Math.cos(a1) * L, y1 + Math.sin(a1) * L], [x1 + r(-3, 3), y1 + r(-3, 3)], [x1 + Math.cos(a2) * L * k, y1 + Math.sin(a2) * L * k]];
  return [shaft, head];
}

export function tickPath(cx: number, cy: number, s: number, seed: number): P[] {
  const r = rng(seed); return [[cx - s * 0.5, cy - s * 0.05], [cx - s * 0.12 + r(-3, 3), cy + s * 0.42], [cx + s * 0.62, cy - s * 0.66]];
}

// touch-down ramp, wandering middle, lift-off taper
function pressure(n: number, seed: number) {
  const r = rng(seed + 0.5), drift = smooth(r, n, 9, 0.34), down = r(0.05, 0.09);
  return Array.from({ length: n }, (_, i) => { const u = i / Math.max(1, n - 1);
    return Math.max(0.15, Math.min(1.15, (0.35 + 0.65 * Math.min(1, u / down)) * (0.25 + 0.75 * Math.min(1, (1 - u) / 0.12)) * (0.88 + drift[i]))); });
}

// extra hand paths (added 7 Dec for the longs): strike, slash, x, bracket, route (a drawn line through several points)
function lineDrift(a: P, b: P, seed: number, amp = 3, n = 40): P[] {
  const r = rng(seed), wob = smooth(r, n, 3, amp), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [a[0] + (b[0] - a[0]) * t + nx * wob[i], a[1] + (b[1] - a[1]) * t + ny * wob[i]] as P; });
}
export function strikePath(x0: number, y: number, x1: number, seed: number): P[] { const r = rng(seed); return lineDrift([x0, y + r(-3, 3)], [x1, y + r(-8, 2)], seed, 2.5, 50); }
export function xPaths(cx: number, cy: number, s: number, seed: number): P[][] {
  const r = rng(seed); return [lineDrift([cx - s, cy - s * r(0.8, 1.1)], [cx + s * r(0.9, 1.1), cy + s], seed, 2, 24), lineDrift([cx + s * r(0.85, 1.05), cy - s], [cx - s, cy + s * r(0.85, 1.1)], seed + 3, 2, 24)];
}
export function bracketPath(x: number, y0: number, y1: number, seed: number): P[] {
  const d = 30, m = (y0 + y1) / 2; const pts: P[] = [[x - d, y0], [x, y0 + 8], [x, m - 12], [x + 16, m], [x, m + 12], [x, y1 - 8], [x - d, y1]];
  return pts.slice(1).flatMap((b, i) => lineDrift(pts[i], b, seed + i, 1.2, 10));
}
export function routePath(pts: number[], seed: number): P[] {
  const out: P[] = []; for (let i = 0; i + 3 < pts.length; i += 2) out.push(...lineDrift([pts[i], pts[i + 1]], [pts[i + 2], pts[i + 3]], seed + i, 4, 50));
  return out;
}

// hand-written numerals for the HO Footnote (pencilled footnote numbers): points in a 0..1 box, one stroke each
const DIGITS: Record<string, P[]> = {
  "1": [[0.3, 0.22], [0.56, 0.0], [0.54, 1.0]],
  "2": [[0.12, 0.26], [0.3, 0.03], [0.62, 0.0], [0.84, 0.2], [0.78, 0.44], [0.1, 1.0], [0.92, 0.97]],
  "3": [[0.12, 0.1], [0.5, 0.0], [0.84, 0.14], [0.72, 0.4], [0.4, 0.48], [0.8, 0.6], [0.9, 0.84], [0.5, 1.0], [0.1, 0.9]],
  "4": [[0.66, 1.0], [0.64, 0.0], [0.06, 0.68], [0.96, 0.66]],
  "5": [[0.86, 0.02], [0.22, 0.04], [0.16, 0.46], [0.55, 0.38], [0.88, 0.6], [0.8, 0.9], [0.45, 1.0], [0.1, 0.87]],
  "6": [[0.8, 0.04], [0.42, 0.16], [0.16, 0.56], [0.2, 0.9], [0.5, 1.0], [0.82, 0.82], [0.78, 0.58], [0.45, 0.5], [0.18, 0.66]],
  "7": [[0.08, 0.04], [0.92, 0.02], [0.42, 1.0]],
  "8": [[0.6, 0.0], [0.2, 0.14], [0.3, 0.4], [0.75, 0.6], [0.82, 0.88], [0.45, 1.0], [0.15, 0.85], [0.3, 0.58], [0.78, 0.36], [0.82, 0.1], [0.6, 0.0]],
  "9": [[0.82, 0.3], [0.55, 0.48], [0.2, 0.38], [0.24, 0.08], [0.55, 0.0], [0.82, 0.2], [0.8, 0.6], [0.6, 1.0]],
  "0": [[0.5, 0.0], [0.15, 0.25], [0.12, 0.7], [0.45, 1.0], [0.82, 0.75], [0.86, 0.3], [0.55, 0.0], [0.45, 0.04]],
};
// burns-1908 build: a few hand-written letters for the margin notes (4 TO 1, ?), several strokes each
const GLYPHS: Record<string, P[][]> = {
  "T": [[[0.05, 0.02], [0.95, 0.0]], [[0.5, 0.01], [0.47, 1.0]]],
  "O": [[[0.5, 0.0], [0.12, 0.22], [0.1, 0.75], [0.45, 1.0], [0.85, 0.78], [0.88, 0.25], [0.55, 0.0], [0.42, 0.06]]],
  "?": [[[0.12, 0.25], [0.35, 0.02], [0.75, 0.05], [0.85, 0.3], [0.55, 0.5], [0.5, 0.72]], [[0.5, 0.9], [0.52, 1.0]]],
};
export function digitPaths(d: string, x: number, y: number, h: number, seed: number): P[][] {
  // several digits side by side; each is one stroke, slanted a little like a quick hand (letters may have several strokes)
  const out: P[][] = []; const wd = h * 0.62;
  d.split("").forEach((c, k) => {
    const gs = GLYPHS[c] ?? (DIGITS[c] ? [DIGITS[c]] : null); if (!gs) return; const r = rng(seed + k * 5); const sl = r(0.1, 0.2);
    gs.forEach((g, gi) => {
      const pts = g.map(([u, v]) => [x + k * wd * 1.05 + u * wd + (1 - v) * h * sl + r(-1, 1), y + v * h + r(-1, 1)] as P);
      out.push(pts.slice(1).flatMap((b, i) => lineDrift(pts[i], b, seed + k * 13 + gi * 7 + i, Math.max(0.4, h * 0.012), 8)));
    });
  });
  return out;
}

export type PencilKind = "ring" | "underline" | "arrow" | "tick" | "strike" | "slash" | "x" | "bracket" | "route" | "digit";
export function pencilStrokes(kind: PencilKind, pts: number[], seed: number, text?: string): P[][] {
  switch (kind) {
    case "ring": return [ringPath(pts[0], pts[1], pts[2], pts[3], seed)];
    case "underline": return [underlinePath(pts[0], pts[1], pts[2], seed)];
    case "arrow": return arrowPaths(pts[0], pts[1], pts[2], pts[3], seed);
    case "tick": return [tickPath(pts[0], pts[1], pts[2], seed)];
    case "strike": return [strikePath(pts[0], pts[1], pts[2], seed)];
    case "slash": return [lineDrift([pts[0], pts[1]], [pts[2], pts[3]], seed, 3, 60)];
    case "x": return xPaths(pts[0], pts[1], pts[2], seed);
    case "bracket": return [bracketPath(pts[0], pts[1], pts[2], seed)];
    case "route": return [routePath(pts, seed)];
    case "digit": return digitPaths(text ?? "1", pts[0], pts[1], pts[2], seed); // pts [x, y (top), height]
  }
}

// Pencil: the wax strokes inside an <svg> of any size (page, board or map coordinates). prog 0..1 = how much is drawn.
export const Pencil: React.FC<{ kind: PencilKind; pts: number[]; seed?: number; w?: number; prog: number; col: string; width: number; height: number; text?: string; style?: React.CSSProperties }> =
  ({ kind, pts, seed = 1, w = 12, prog, col, width, height, text, style }) => {
    const strokes = pencilStrokes(kind, pts, seed, text);
    const total = strokes.reduce((a, s) => a + s.length, 0);
    let budget = Math.round(total * prog);
    const fid = `rp-${seed}-${kind}-${Math.round(pts[0])}`;
    const segs: React.ReactNode[] = [];
    strokes.forEach((s, si) => {
      const pr = pressure(s.length, seed + si * 17);
      const upto = Math.min(s.length, budget); budget -= upto;
      for (let i = 1; i < upto; i++) {
        const p = pr[i];
        segs.push(<line key={`${si}-${i}`} x1={s[i - 1][0]} y1={s[i - 1][1]} x2={s[i][0]} y2={s[i][1]}
          stroke={col} strokeWidth={w * (0.55 + 0.5 * p)} strokeOpacity={Math.min(1, 0.45 + 0.55 * p)} strokeLinecap="round" />);
      }
    });
    return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", ...style }}>
      <defs>
        {/* paper tooth: fine fractal noise eats into the wax, more where the stroke is thin and light */}
        <filter id={fid} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9 0.6" numOctaves={2} seed={seed} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.25" result="tooth" />
          <feComposite in="SourceGraphic" in2="tooth" operator="in" result="wax" />
          <feGaussianBlur in="wax" stdDeviation="0.5" />
        </filter>
      </defs>
      <g filter={`url(#${fid})`}>{segs}</g>
    </svg>;
  };

// pencil progress for a mark that starts drawing at frame 0 of its Sequence
export function usePencilProg(draw = 9, p0 = 0) {
  const fr = useCurrentFrame();
  return draw <= 0 ? 1 : interpolate(fr, [0, draw], [p0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.quad) });
}

export type RedPencilProps = {
  kind: PencilKind;
  pts: number[];        // ring [cx, cy, rx, ry]; underline/strike [x0, y, x1]; arrow/slash [x0, y0, x1, y1]; tick/x [cx, cy, size]; bracket [x, y0, y1]; route [x0, y0, x1, y1, ...]
  seed?: number; w?: number; draw?: number; p0?: number; white?: boolean; ch: Ch; color?: string; text?: string;
};

// RedPencil: a mark over the whole frame (screen coordinates).
export const RedPencil: React.FC<RedPencilProps> = ({ kind, pts, seed = 1, w = 12, draw = 9, p0 = 0, white, ch, color, text }) => {
  const { W, H } = useBox();
  const prog = usePencilProg(draw, p0);
  const col = color ?? (white ? "#F4F1EA" : theme(ch).accent);
  return <AbsoluteFill style={{ pointerEvents: "none" }}><Pencil kind={kind} pts={pts} seed={seed} w={w} prog={prog} col={col} width={W} height={H} text={text} /></AbsoluteFill>;
};
