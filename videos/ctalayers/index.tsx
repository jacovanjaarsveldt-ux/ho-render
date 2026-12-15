import React from "react";
import { Composition, registerRoot } from "remotion";
import { CtaLayer, POP_FRAMES, END_FRAMES } from "./NewsletterCta";
// transparent CTA layers (PNG sequences) for compositing onto finished Shorts. cta-week-long, 15 Dec 2026 evening.
const C: [string, "ho" | "sr", string, number][] = [
  ["ho-popup", "ho", "popup", POP_FRAMES], ["sr-popup", "sr", "popup", POP_FRAMES],
  ["ho-popupx", "ho", "popupx", POP_FRAMES], ["sr-popupx", "sr", "popupx", POP_FRAMES],
  ["ho-popupmatte", "ho", "popupmatte", POP_FRAMES], ["ho-popupmattex", "ho", "popupmattex", POP_FRAMES],
  ["ho-endcard", "ho", "endcard", END_FRAMES], ["sr-endcard", "sr", "endcard", END_FRAMES],
];
const Root: React.FC = () => <>{C.map(([id, ch, which, n]) =>
  <Composition key={id} id={id} component={() => <CtaLayer ch={ch} which={which} />} durationInFrames={n} fps={30} width={1080} height={1920} />)}</>;
registerRoot(Root);
