import fs from "node:fs/promises";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { getEnv, getPipelinePaths } from "@/lib/env";
import {
  getEffectiveInputProps,
  TemplateManifest,
} from "@/lib/schemas";

export interface RenderVideoOptions {
  jobId: string;
  template: TemplateManifest;
  inputProps: Record<string, unknown>;
  onProgress?: (percent: number) => void;
}

export interface RenderVideoResult {
  outputVideoPath: string;
  durationInFrames: number;
  width: number;
  height: number;
  fps: number;
}

let cachedServeUrl: string | null = null;
let cachedBundlePromise: Promise<string> | null = null;

async function getBundleLocation(): Promise<string> {
  if (cachedServeUrl) {
    return cachedServeUrl;
  }
  if (!cachedBundlePromise) {
    const entryPoint = path.resolve(process.cwd(), "src/remotion/index.ts");
    cachedBundlePromise = bundle({
      entryPoint,
      webpackOverride: (config) => config,
    })
      .then((location) => {
        cachedServeUrl = location;
        return location;
      })
      .catch((err) => {
        cachedBundlePromise = null;
        throw err;
      });
  }
  return cachedBundlePromise;
}

/**
 * Renders a TemplateManifest + inputProps to a local MP4 file using Remotion.
 * NOTE: Execute strictly inside the standalone worker script (scripts/worker.ts),
 * never inside Next.js API routes.
 */
export async function renderTemplateToMp4(
  options: RenderVideoOptions,
): Promise<RenderVideoResult> {
  const env = getEnv();
  const paths = getPipelinePaths();
  await fs.mkdir(paths.outputs, { recursive: true });

  const serveUrl = await getBundleLocation();
  const mergedProps = getEffectiveInputProps(options.template, options.inputProps);
  const compositionInputProps = {
    template: options.template,
    inputProps: mergedProps,
  };

  const composition = await selectComposition({
    serveUrl,
    id: "DynamicTemplate",
    inputProps: compositionInputProps,
  });

  const durationInFrames = Math.max(
    1,
    Math.round(options.template.durationInSeconds * options.template.fps),
  );
  const outputVideoPath = path.join(paths.outputs, `${options.jobId}.mp4`);

  let lastLoggedPercent = -1;
  await renderMedia({
    composition: {
      ...composition,
      width: options.template.width,
      height: options.template.height,
      fps: options.template.fps,
      durationInFrames,
    },
    serveUrl,
    codec: "h264",
    outputLocation: outputVideoPath,
    inputProps: compositionInputProps,
    concurrency: env.REMOTION_CONCURRENCY,
    overwrite: true,
    onProgress: ({ progress }) => {
      const percent = Math.round(progress * 100);
      if (percent !== lastLoggedPercent && (percent % 10 === 0 || percent === 100)) {
        lastLoggedPercent = percent;
        options.onProgress?.(percent);
      }
    },
  });

  return {
    outputVideoPath,
    durationInFrames,
    width: options.template.width,
    height: options.template.height,
    fps: options.template.fps,
  };
}
