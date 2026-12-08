// lib-desk: the reusable "Desk" house-style components (archive-edit-style SKILL.md, from 7 Dec 2026).
// Use: symlink or copy this folder into the video folder as ./lib-desk and `import { ... } from "./lib-desk"`.
// Shorts (9:16): Short.tsx (first user r3-johnson-ketchel-1909, stage-desk.sh). Longs (16:9): ~/Projects/archive-channels/longform/_template/Long.tsx
// (stage-long.sh). Every component reads the composition size through useBox(), so the same parts serve both.
// Built: theme, GradeLayer, Grain, Desk, FilmGate, ProjectorStart, Rewind, Counter, AccentMark, RedPencil/Pencil, HookLabel, Tag, Slug,
// PhotoArrive, EvidenceCard, Pair, RoundCard (old clean card: do not use as is, Jaco 7 Dec), Captions v2,
// TypeCard, MissingFilm, BlackBars, CountdownCard (Cards), DocumentCrop, NewspaperCutting, MapPrint, Spotlight, WordMatch, SourceTag (Paper),
// CaseFile, Footnote, SignatureLine (HO), Board, ChannelTag (Board). PIL side: prep.py (grain, desks), paper.py (cuttings, pages, tape, stamp).
export * from "./theme";
export * from "./Layers";
export * from "./Film";
export * from "./Marks";
export * from "./Prints";
export * from "./Captions";
export * from "./RedPencil";
export * from "./Cards";
export * from "./Paper";
export * from "./HO";
export * from "./Board";
export * from "./Extra";
