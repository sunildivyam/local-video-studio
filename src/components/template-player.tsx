"use client";

import React, { useMemo } from "react";
import { Player } from "@remotion/player";
import {
  DynamicTemplateComposition,
  type DynamicTemplateCompositionProps,
} from "@/remotion/DynamicTemplateComposition";
import type { TemplateManifest } from "@/lib/schemas";

interface TemplatePlayerProps {
  template: TemplateManifest;
  inputProps: Record<string, unknown>;
  className?: string;
}

export function TemplatePlayer({
  template,
  inputProps,
  className,
}: TemplatePlayerProps) {
  const durationInFrames = useMemo(
    () => Math.max(1, Math.round(template.durationInSeconds * template.fps)),
    [template.durationInSeconds, template.fps],
  );

  const playerProps = useMemo<DynamicTemplateCompositionProps>(
    () => ({
      template,
      inputProps,
    }),
    [template, inputProps],
  );

  const isVertical = template.height > template.width;
  const isSquare = template.height === template.width;

  return (
    <div
      className={`overflow-hidden rounded-xl border border-border bg-surface-well ${className ?? ""}`}
    >
      <div
        className={`relative mx-auto flex items-center justify-center bg-black ${
          isVertical
            ? "max-w-[330px] aspect-[9/16]"
            : isSquare
              ? "max-w-[420px] aspect-square"
              : "w-full aspect-video"
        }`}
      >
        <Player
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          component={DynamicTemplateComposition as any}
          inputProps={playerProps}
          durationInFrames={durationInFrames}
          compositionWidth={template.width}
          compositionHeight={template.height}
          fps={template.fps}
          controls
          loop
          style={{
            width: "100%",
            height: "100%",
          }}
          acknowledgeRemotionLicense
        />
      </div>
      <div className="flex items-center justify-between border-t border-border bg-surface px-4 py-2.5 font-mono text-[11px] text-muted">
        <span>
          {template.aspectRatio} · {template.width}×{template.height}
        </span>
        <span className="tabular-nums">
          {template.fps}fps · {template.durationInSeconds}s ({durationInFrames}f)
        </span>
      </div>
    </div>
  );
}
