import React from "react";
import { Composition } from "remotion";
import { QuizEnd, QUIZ_FRAMES } from "./QuizEnd";
export const Root: React.FC = () => <Composition id="QuizEnd" component={QuizEnd as any} durationInFrames={QUIZ_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ ch: "sr", bg: "bg.png", vo: "vo-sr.wav" }} />;
