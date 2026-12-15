import React from "react";
import { Composition, registerRoot } from "remotion";
import { CtaLayer, POP_FRAMES, END_FRAMES } from "./NewsletterCta";
const L = [["ho", "popup"], ["sr", "popup"], ["ho", "popupmatte"], ["ho", "endcard"], ["sr", "endcard"]];
registerRoot(() => <>{L.map(([ch, w]) => <Composition key={ch + w} id={`${ch}-${w}`} component={CtaLayer as any} defaultProps={{ ch, which: w }}
  durationInFrames={w === "endcard" ? END_FRAMES : POP_FRAMES} fps={30} width={1080} height={1920} />)}</>);
