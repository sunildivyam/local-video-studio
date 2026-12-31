import React from "react";
import { Composition } from "remotion";
import {
  DynamicTemplateComposition,
  type DynamicTemplateCompositionProps,
} from "./DynamicTemplateComposition";
import type { TemplateManifest } from "../lib/schemas";

const FALLBACK_TEMPLATE: TemplateManifest = {
  id: "fallback",
  name: "Fallback Template",
  description: "Default composition preview",
  category: "Custom",
  source: "custom",
  layout: "custom-layers",
  aspectRatio: "9:16",
  width: 1080,
  height: 1920,
  fps: 30,
  durationInSeconds: 10,
  theme: {
    backgroundColor: "#090b0f",
    surfaceColor: "#141820",
    primaryColor: "#f97316",
    secondaryColor: "#14b8a6",
    textColor: "#f4f6f8",
    mutedColor: "#94a3b8",
  },
  beats: {
    hookEndSeconds: 2,
    coreEndSeconds: 8,
  },
  fields: [{ key: "title", label: "Title", type: "text", required: true }],
  layers: [
    {
      id: "layer-title",
      name: "Headline",
      kind: "text",
      fieldKey: "title",
      animation: "slide-up",
      startSecond: 0,
      durationSecond: 10,
      x: 8,
      y: 42,
      widthPercent: 84,
      fontSize: 72,
      fontWeight: "800",
      textAlign: "center",
      color: "#f8fafc",
      backgroundColor: "transparent",
      borderRadius: 16,
      padding: 0,
    },
  ],
  defaultProps: { title: "Local Video Studio" },
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="DynamicTemplate"
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      component={DynamicTemplateComposition as any}
      durationInFrames={300}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={
        {
          template: FALLBACK_TEMPLATE,
          inputProps: FALLBACK_TEMPLATE.defaultProps,
        } satisfies DynamicTemplateCompositionProps
      }
      calculateMetadata={({ props }) => {
        const typedProps = props as unknown as DynamicTemplateCompositionProps;
        const t = typedProps?.template ?? FALLBACK_TEMPLATE;
        return {
          width: t.width,
          height: t.height,
          fps: t.fps,
          durationInFrames: Math.max(1, Math.round(t.durationInSeconds * t.fps)),
        };
      }}
    />
  );
};
