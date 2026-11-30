import { Config } from "@remotion/cli/config";
// lostnukes-long branch only: film streams from archive.org, so the first frame of a clip waits for the download
Config.setDelayRenderTimeoutInMilliseconds(900000);
