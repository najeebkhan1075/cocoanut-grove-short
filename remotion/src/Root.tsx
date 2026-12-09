import React from "react";
import { Composition } from "remotion";
import { CocoanutGroveShort, COCOANUT_FRAMES } from "./videos/cocoanut/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CocoanutGroveShort" component={CocoanutGroveShort} durationInFrames={COCOANUT_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
