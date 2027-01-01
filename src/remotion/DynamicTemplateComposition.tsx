"use client";

import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { TemplateLayer, TemplateManifest } from "../lib/schemas";

export interface DynamicTemplateCompositionProps {
  template: TemplateManifest;
  inputProps: Record<string, unknown>;
}

const FONT_STACK =
  '"Inter", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const DEVANAGARI_FONT_STACK =
  'var(--font-noto-devanagari), "Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal", "Nirmala UI", "Inter", sans-serif';
const MONO_STACK =
  '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace';

function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function asStringList(value: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          if (typeof obj.title === "string") {
            return typeof obj.detail === "string" ? `${obj.title} — ${obj.detail}` : obj.title;
          }
          if (typeof obj.label === "string") {
            return `${obj.label}: ${String(obj.value ?? "")}`;
          }
        }
        return String(item ?? "");
      })
      .filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return value
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return fallback;
}

interface DataPoint {
  label: string;
  value: number;
}

function asDataPoints(value: unknown): DataPoint[] {
  if (Array.isArray(value)) {
    const parsed = value
      .map((item) => {
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          const num = Number(obj.value);
          return {
            label: asString(obj.label, "Item"),
            value: Number.isFinite(num) ? Math.max(0, num) : 0,
          };
        }
        if (typeof item === "string") {
          const [label, val] = item.split(":");
          const num = Number((val ?? "").replace(/[^0-9.-]/g, ""));
          return {
            label: (label ?? item).trim(),
            value: Number.isFinite(num) && val !== undefined ? Math.max(0, num) : 10,
          };
        }
        return null;
      })
      .filter((x): x is DataPoint => x !== null);
    if (parsed.length > 0) return parsed;
  }
  return [
    { label: "Local", value: 18 },
    { label: "Warm", value: 24 },
    { label: "Cloud", value: 81 },
  ];
}

interface SlideItem {
  title: string;
  detail: string;
}

function asSlides(value: unknown): SlideItem[] {
  if (Array.isArray(value)) {
    const parsed = value
      .map((item, idx) => {
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          return {
            title: asString(obj.title, `Chapter 0${idx + 1}`),
            detail: asString(obj.detail, ""),
          };
        }
        const text = asString(item);
        const [title, ...rest] = text.split("—");
        return {
          title: (title ?? text).trim(),
          detail: rest.join("—").trim(),
        };
      })
      .filter((s) => s.title.length > 0);
    if (parsed.length > 0) return parsed;
  }
  return [
    { title: "01 • Input Manifest", detail: "Define reusable scenes as pure JSON." },
    { title: "02 • Local Render", detail: "Frame-accurate MP4 output via Remotion." },
    { title: "03 • Scheduled Publish", detail: "Upload directly with publishAt UTC." },
  ];
}

interface RashiEntry {
  rashi: string;
  symbol: string;
  prediction: string;
  luckyColor: string;
  luckyNumber: string;
  rating: string;
}

const DEFAULT_RASHI_SYMBOLS = [
  "♈",
  "♉",
  "♊",
  "♋",
  "♌",
  "♍",
  "♎",
  "♏",
  "♐",
  "♑",
  "♒",
  "♓",
];

function asRashiEntries(value: unknown): RashiEntry[] {
  if (Array.isArray(value)) {
    const parsed = value
      .map((item, idx) => {
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          return {
            rashi: asString(obj.rashi, `राशि ${idx + 1}`),
            symbol: asString(
              obj.symbol,
              DEFAULT_RASHI_SYMBOLS[idx % DEFAULT_RASHI_SYMBOLS.length],
            ),
            prediction: asString(obj.prediction, ""),
            luckyColor: asString(obj.luckyColor, "सुनहरा"),
            luckyNumber: asString(obj.luckyNumber, String((idx % 9) + 1)),
            rating: asString(obj.rating, "4/5"),
          };
        }
        if (typeof item === "string" && item.trim()) {
          const parts = item.split("|").map((s) => s.trim());
          return {
            rashi: parts[0] || `राशि ${idx + 1}`,
            symbol: DEFAULT_RASHI_SYMBOLS[idx % DEFAULT_RASHI_SYMBOLS.length],
            prediction: parts[1] || item.trim(),
            luckyColor: parts[2] || "सुनहरा",
            luckyNumber: parts[3] || String((idx % 9) + 1),
            rating: parts[4] || "4/5",
          };
        }
        return null;
      })
      .filter((entry): entry is RashiEntry => entry !== null);
    if (parsed.length > 0) return parsed;
  }
  return [
    {
      rashi: "मेष राशि",
      symbol: "♈",
      prediction: "आत्मविश्वास बढ़ेगा और कार्यक्षेत्र में नई जिम्मेदारियां मिलेंगी।",
      luckyColor: "लाल",
      luckyNumber: "9",
      rating: "4/5",
    },
  ];
}

function useBeatProgress(durationInFrames: number, fps: number, beats: TemplateManifest["beats"]) {
  const frame = useCurrentFrame();
  const hookEndFrame = Math.min(durationInFrames, Math.max(1, Math.round(beats.hookEndSeconds * fps)));
  const coreEndFrame = Math.min(
    durationInFrames,
    Math.max(hookEndFrame + 1, Math.round(beats.coreEndSeconds * fps)),
  );
  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)));
  const beatLabel =
    frame < hookEndFrame ? "HOOK" : frame < coreEndFrame ? "VALUE" : "PAYOFF";
  return { frame, hookEndFrame, coreEndFrame, progress, beatLabel };
}

function RetentionChrome({
  accent,
  muted,
  beatLabel,
  progress,
  width,
}: {
  accent: string;
  muted: string;
  beatLabel: string;
  progress: number;
  width: number;
}) {
  const pad = width >= 1600 ? 64 : 56;
  return (
    <>
      <div
        style={{
          position: "absolute",
          top: pad - 12,
          right: pad,
          display: "flex",
          alignItems: "center",
          gap: 10,
          fontFamily: MONO_STACK,
          fontSize: width >= 1600 ? 18 : 22,
          letterSpacing: "0.14em",
          color: muted,
          textTransform: "uppercase",
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            backgroundColor: accent,
            display: "inline-block",
          }}
        />
        <span>{beatLabel}</span>
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 8,
          backgroundColor: "rgba(255,255,255,0.08)",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progress * 100}%`,
            backgroundColor: accent,
          }}
        />
      </div>
    </>
  );
}

function AnimatedLayerItem({
  layer,
  inputProps,
  frame,
  fps,
}: {
  layer: TemplateLayer;
  inputProps: Record<string, unknown>;
  frame: number;
  fps: number;
}) {
  const startFrame = Math.round(layer.startSecond * fps);
  const endFrame = Math.round((layer.startSecond + layer.durationSecond) * fps);
  if (frame < startFrame || frame > endFrame + Math.round(fps * 0.4)) {
    return null;
  }

  const localFrame = frame - startFrame;
  const enterSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 120, mass: 0.7 },
  });
  const fadeOut = interpolate(
    frame,
    [Math.max(startFrame, endFrame - 10), endFrame + 8],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const rawValue = layer.fieldKey ? inputProps[layer.fieldKey] : layer.staticText;
  const textContent = Array.isArray(rawValue)
    ? asStringList(rawValue).join(" • ")
    : asString(rawValue, layer.staticText ?? layer.name);

  let opacity = fadeOut;
  let transform = "none";
  let displayedText = textContent;

  switch (layer.animation) {
    case "fade-in":
      opacity *= interpolate(localFrame, [0, 14], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;
    case "slide-up":
      opacity *= interpolate(localFrame, [0, 12], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      transform = `translateY(${interpolate(enterSpring, [0, 1], [44, 0])}px)`;
      break;
    case "zoom-pulse": {
      const pulse = 1 + Math.sin(localFrame * 0.14) * 0.025;
      const scale = interpolate(enterSpring, [0, 1], [0.85, 1]) * pulse;
      opacity *= interpolate(localFrame, [0, 10], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      transform = `scale(${scale})`;
      break;
    }
    case "typewriter": {
      const chars = Math.max(
        1,
        Math.floor(
          interpolate(localFrame, [0, Math.max(18, textContent.length * 1.1)], [0, textContent.length], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        ),
      );
      displayedText = textContent.slice(0, chars);
      break;
    }
  }

  const baseStyle: React.CSSProperties = {
    position: "absolute",
    left: `${layer.x}%`,
    top: `${layer.y}%`,
    width: `${layer.widthPercent}%`,
    opacity,
    transform,
    fontFamily: layer.kind === "badge" ? MONO_STACK : FONT_STACK,
    fontSize: layer.fontSize,
    fontWeight: Number(layer.fontWeight),
    textAlign: layer.textAlign,
    color: layer.color,
    backgroundColor: layer.backgroundColor,
    borderRadius: layer.borderRadius,
    padding: layer.padding,
    lineHeight: 1.18,
    boxSizing: "border-box",
    wordBreak: "break-word",
  };

  if (layer.kind === "divider") {
    return (
      <div
        style={{
          ...baseStyle,
          height: Math.max(4, Math.round(layer.fontSize / 10)),
          backgroundColor: layer.color,
          padding: 0,
        }}
      />
    );
  }

  if (layer.kind === "media" && textContent && (textContent.startsWith("http") || textContent.startsWith("/") || textContent.startsWith("data:"))) {
    return (
      <div style={{ ...baseStyle, overflow: "hidden", padding: 0 }}>
        <Img
          src={textContent}
          style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: layer.borderRadius }}
        />
      </div>
    );
  }

  if (layer.kind === "card") {
    return (
      <div
        style={{
          ...baseStyle,
          border: "1px solid rgba(255,255,255,0.12)",
          backgroundColor:
            layer.backgroundColor === "transparent"
              ? "rgba(255,255,255,0.06)"
              : layer.backgroundColor,
        }}
      >
        {displayedText}
      </div>
    );
  }

  return <div style={baseStyle}>{displayedText}</div>;
}

export const DynamicTemplateComposition: React.FC<DynamicTemplateCompositionProps> = ({
  template,
  inputProps,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const theme = template.theme;
  const { hookEndFrame, coreEndFrame, progress, beatLabel } = useBeatProgress(
    durationInFrames,
    fps,
    template.beats,
  );

  const p = { ...template.defaultProps, ...inputProps };
  const intro = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const payoffSpring = spring({
    frame: Math.max(0, frame - coreEndFrame),
    fps,
    config: { damping: 15, stiffness: 110 },
  });
  const isPayoff = frame >= coreEndFrame;

  const wrapperStyle: React.CSSProperties = {
    backgroundColor: theme.backgroundColor,
    color: theme.textColor,
    fontFamily: FONT_STACK,
    padding: width >= 1600 ? "72px 96px" : "112px 72px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    overflow: "hidden",
    boxSizing: "border-box",
  };

  const renderPresetContent = () => {
    switch (template.layout) {
      case "mini-explainer-ai": {
        const accent = asString(p.accentColor, theme.primaryColor);
        const steps = asStringList(p.steps);
        return (
          <AbsoluteFill style={wrapperStyle}>
            <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
              <div
                style={{
                  fontFamily: MONO_STACK,
                  fontSize: 24,
                  color: accent,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  transform: `translateY(${interpolate(intro, [0, 1], [24, 0])}px)`,
                }}
              >
                AI & TECH EXPLAINER
              </div>
              <div
                style={{
                  fontSize: 68,
                  fontWeight: 800,
                  lineHeight: 1.08,
                  letterSpacing: "-0.03em",
                  transform: `translateY(${interpolate(intro, [0, 1], [32, 0])}px)`,
                }}
              >
                {asString(p.hook)}
              </div>
              <div
                style={{
                  fontSize: 34,
                  fontWeight: 600,
                  color: theme.mutedColor,
                }}
              >
                {asString(p.conceptTitle)}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 24, marginTop: 48 }}>
              {steps.map((step, i) => {
                const start = hookEndFrame + i * Math.max(15, Math.floor((coreEndFrame - hookEndFrame) / Math.max(1, steps.length)));
                const enter = spring({ frame: Math.max(0, frame - start), fps, config: { damping: 16 } });
                const visible = frame >= start - 4;
                return (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 24,
                      padding: "28px 32px",
                      borderRadius: 24,
                      backgroundColor: theme.surfaceColor,
                      border: "1px solid rgba(255,255,255,0.08)",
                      opacity: visible ? enter : 0.08,
                      transform: `translateY(${interpolate(enter, [0, 1], [36, 0])}px)`,
                    }}
                  >
                    <div
                      style={{
                        minWidth: 54,
                        height: 54,
                        borderRadius: 16,
                        backgroundColor: accent,
                        color: "#090b0f",
                        fontFamily: MONO_STACK,
                        fontSize: 28,
                        fontWeight: 800,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      0{i + 1}
                    </div>
                    <div style={{ fontSize: 36, fontWeight: 600, lineHeight: 1.28 }}>{step}</div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: 48,
                padding: "36px 40px",
                borderRadius: 28,
                backgroundColor: isPayoff ? accent : theme.surfaceColor,
                color: isPayoff ? "#090b0f" : theme.textColor,
                fontSize: 36,
                fontWeight: 700,
                lineHeight: 1.25,
                transform: `scale(${isPayoff ? interpolate(payoffSpring, [0, 1], [0.96, 1]) : 1})`,
              }}
            >
              {asString(p.takeaway)}
            </div>
            <RetentionChrome accent={accent} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "silent-chart-stat": {
        const points = asDataPoints(p.dataPoints);
        const maxVal = Math.max(1, ...points.map((d) => d.value));
        return (
          <AbsoluteFill style={wrapperStyle}>
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              <div style={{ fontFamily: MONO_STACK, fontSize: 24, color: theme.primaryColor, letterSpacing: "0.14em" }}>
                {asString(p.chartType, "BAR").toUpperCase()} BENCHMARK
              </div>
              <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
                {asString(p.headline)}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 36, margin: "40px 0" }}>
              {points.map((pt, i) => {
                const start = hookEndFrame + i * 18;
                const barProg = spring({ frame: Math.max(0, frame - start), fps, config: { damping: 18, stiffness: 80 } });
                const pct = Math.max(6, (pt.value / maxVal) * 100 * barProg);
                const isBest = pt.value === Math.min(...points.map((x) => x.value));
                return (
                  <div key={pt.label} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34, fontWeight: 600 }}>
                      <span>{pt.label}</span>
                      <span style={{ fontFamily: MONO_STACK, color: isBest ? theme.secondaryColor : theme.primaryColor }}>
                        {Math.round(pt.value * barProg)}
                      </span>
                    </div>
                    <div style={{ height: 52, width: "100%", borderRadius: 14, backgroundColor: theme.surfaceColor, overflow: "hidden" }}>
                      <div
                        style={{
                          height: "100%",
                          width: `${pct}%`,
                          borderRadius: 14,
                          backgroundColor: isBest ? theme.secondaryColor : theme.primaryColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div
                style={{
                  padding: "32px 36px",
                  borderRadius: 24,
                  backgroundColor: theme.surfaceColor,
                  border: "1px solid rgba(255,255,255,0.1)",
                  fontSize: 36,
                  fontWeight: 700,
                  lineHeight: 1.25,
                }}
              >
                {asString(p.takeaway)}
              </div>
              <div style={{ fontFamily: MONO_STACK, fontSize: 22, color: theme.mutedColor }}>
                {asString(p.sourceLabel)}
              </div>
            </div>
            <RetentionChrome accent={theme.primaryColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "systems-workflow": {
        const nodes = asStringList(p.nodes);
        const arrowColor = asString(p.arrowColor, theme.primaryColor);
        return (
          <AbsoluteFill style={wrapperStyle}>
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ fontFamily: MONO_STACK, fontSize: 24, color: arrowColor, letterSpacing: "0.14em" }}>
                SYSTEMS WORKFLOW
              </div>
              <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
                {asString(p.title)}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 0, margin: "24px 0" }}>
              {nodes.map((node, i) => {
                const start = hookEndFrame + i * Math.max(20, Math.floor((coreEndFrame - hookEndFrame) / Math.max(1, nodes.length)));
                const enter = spring({ frame: Math.max(0, frame - start), fps, config: { damping: 16 } });
                return (
                  <React.Fragment key={i}>
                    <div
                      style={{
                        padding: "28px 34px",
                        borderRadius: 22,
                        backgroundColor: theme.surfaceColor,
                        border: "1px solid rgba(255,255,255,0.1)",
                        display: "flex",
                        alignItems: "center",
                        gap: 22,
                        opacity: frame >= start - 4 ? enter : 0.14,
                        transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px)`,
                      }}
                    >
                      <span style={{ fontFamily: MONO_STACK, fontSize: 26, fontWeight: 700, color: arrowColor }}>
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span style={{ fontSize: 34, fontWeight: 600, lineHeight: 1.24 }}>{node}</span>
                    </div>
                    {i < nodes.length - 1 && (
                      <div style={{ display: "flex", justifyContent: "center", padding: "10px 0", opacity: frame >= start ? 1 : 0.2 }}>
                        <div style={{ width: 4, height: 34, backgroundColor: arrowColor, borderRadius: 4 }} />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div
              style={{
                padding: "28px 36px",
                borderRadius: 999,
                backgroundColor: isPayoff ? theme.secondaryColor : theme.surfaceColor,
                color: isPayoff ? "#090b0f" : theme.textColor,
                fontFamily: MONO_STACK,
                fontSize: 28,
                fontWeight: 700,
                textAlign: "center",
              }}
            >
              {asString(p.resultBadge)}
            </div>
            <RetentionChrome accent={arrowColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "code-tip-reel": {
        const lang = asString(p.language, "tsx").toUpperCase();
        const goodEnter = spring({
          frame: Math.max(0, frame - Math.round(fps * 4)),
          fps,
          config: { damping: 16 },
        });
        return (
          <AbsoluteFill style={wrapperStyle}>
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              <div style={{ fontFamily: MONO_STACK, fontSize: 24, color: theme.primaryColor, letterSpacing: "0.14em" }}>
                DEV QUICK TIP • {lang}
              </div>
              <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
                {asString(p.headline)}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
              <div
                style={{
                  borderRadius: 28,
                  backgroundColor: "#181214",
                  border: "1px solid rgba(239,68,68,0.45)",
                  padding: "32px 36px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                  transform: `translateY(${interpolate(intro, [0, 1], [30, 0])}px)`,
                }}
              >
                <div style={{ fontFamily: MONO_STACK, fontSize: 24, fontWeight: 700, color: "#ef4444" }}>
                  × AVOID
                </div>
                <pre
                  style={{
                    margin: 0,
                    fontFamily: MONO_STACK,
                    fontSize: 32,
                    lineHeight: 1.45,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                    color: "#fecaca",
                  }}
                >
                  {asString(p.badCode)}
                </pre>
              </div>

              <div
                style={{
                  borderRadius: 28,
                  backgroundColor: "#0e1a14",
                  border: "1px solid rgba(34,197,94,0.5)",
                  padding: "32px 36px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                  opacity: frame >= Math.round(fps * 3.5) ? goodEnter : 0.12,
                  transform: `translateY(${interpolate(goodEnter, [0, 1], [36, 0])}px)`,
                }}
              >
                <div style={{ fontFamily: MONO_STACK, fontSize: 24, fontWeight: 700, color: "#22c55e" }}>
                  ✓ PREFER
                </div>
                <pre
                  style={{
                    margin: 0,
                    fontFamily: MONO_STACK,
                    fontSize: 34,
                    lineHeight: 1.45,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                    color: "#bbf7d0",
                  }}
                >
                  {asString(p.goodCode)}
                </pre>
              </div>
            </div>

            <div
              style={{
                padding: "34px 40px",
                borderRadius: 26,
                backgroundColor: theme.surfaceColor,
                border: "1px solid rgba(255,255,255,0.1)",
                fontSize: 34,
                fontWeight: 600,
                lineHeight: 1.32,
                opacity: isPayoff ? payoffSpring : 0.65,
              }}
            >
              {asString(p.explanation)}
            </div>
            <RetentionChrome accent={theme.primaryColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "before-after-reveal": {
        const sweep = interpolate(
          frame,
          [hookEndFrame, coreEndFrame],
          [0, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        );
        const beforeMedia = asString(p.beforeMedia);
        const afterMedia = asString(p.afterMedia);
        const isUrl = (val: string) => val.startsWith("http") || val.startsWith("/") || val.startsWith("data:");
        return (
          <AbsoluteFill style={wrapperStyle}>
            <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
              {asString(p.hookTitle)}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 36, flex: 1, justifyContent: "center" }}>
              <div
                style={{
                  borderRadius: 32,
                  backgroundColor: "#1b1616",
                  border: "1px solid rgba(249,115,22,0.4)",
                  padding: 40,
                  height: 460,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  overflow: "hidden",
                }}
              >
                <div style={{ fontFamily: MONO_STACK, fontSize: 28, fontWeight: 700, color: theme.primaryColor }}>
                  {asString(p.beforeLabel)}
                </div>
                {isUrl(beforeMedia) ? (
                  <Img src={beforeMedia} style={{ width: "100%", height: 320, objectFit: "cover", borderRadius: 20 }} />
                ) : (
                  <div style={{ fontSize: 40, color: theme.mutedColor, lineHeight: 1.25 }}>
                    {beforeMedia || "Scattered tabs, manual timeline cuts, missed upload windows."}
                  </div>
                )}
              </div>

              <div
                style={{
                  borderRadius: 32,
                  backgroundColor: "#0e1a15",
                  border: "1px solid rgba(34,197,94,0.5)",
                  padding: 40,
                  height: 460,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  overflow: "hidden",
                  opacity: interpolate(sweep, [0, 0.35], [0.25, 1], { extrapolateRight: "clamp" }),
                  transform: `scale(${interpolate(sweep, [0, 0.4], [0.94, 1], { extrapolateRight: "clamp" })})`,
                }}
              >
                <div style={{ fontFamily: MONO_STACK, fontSize: 28, fontWeight: 700, color: theme.secondaryColor }}>
                  {asString(p.afterLabel)}
                </div>
                {isUrl(afterMedia) ? (
                  <Img src={afterMedia} style={{ width: "100%", height: 320, objectFit: "cover", borderRadius: 20 }} />
                ) : (
                  <div style={{ fontSize: 44, fontWeight: 700, color: "#dcfce7", lineHeight: 1.25 }}>
                    {afterMedia || "One validated JSON file → MP4 rendered → YouTube scheduled."}
                  </div>
                )}
              </div>
            </div>
            <RetentionChrome accent={theme.secondaryColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "pov-micro-story": {
        const scenes = asStringList(p.scenes);
        const coreDuration = Math.max(1, coreEndFrame - hookEndFrame);
        const sceneIdx = Math.min(
          Math.max(0, scenes.length - 1),
          Math.floor(((Math.max(0, frame - hookEndFrame)) / coreDuration) * scenes.length),
        );
        return (
          <AbsoluteFill style={{ ...wrapperStyle, justifyContent: "center", gap: 60 }}>
            <div
              style={{
                alignSelf: "flex-start",
                padding: "18px 32px",
                borderRadius: 18,
                backgroundColor: theme.primaryColor,
                color: "#090b0f",
                fontSize: 32,
                fontWeight: 800,
              }}
            >
              {asString(p.povBadge)}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
              {scenes.map((scene, i) => {
                const active = i === sceneIdx && !isPayoff;
                const past = i < sceneIdx || isPayoff;
                return (
                  <div
                    key={i}
                    style={{
                      fontSize: active ? 52 : 36,
                      fontWeight: active ? 800 : 500,
                      lineHeight: 1.22,
                      color: active ? theme.textColor : past ? theme.mutedColor : "rgba(255,255,255,0.18)",
                      paddingLeft: active ? 28 : 0,
                      borderLeft: active ? `6px solid ${theme.primaryColor}` : "none",
                    }}
                  >
                    {scene}
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: 24,
                padding: "36px 40px",
                borderRadius: 28,
                backgroundColor: theme.surfaceColor,
                border: `1px solid ${isPayoff ? theme.secondaryColor : "rgba(255,255,255,0.08)"}`,
                fontSize: 44,
                fontWeight: 800,
                color: isPayoff ? theme.secondaryColor : theme.mutedColor,
                opacity: isPayoff ? payoffSpring : 0.25,
              }}
            >
              {asString(p.twistText)}
            </div>
            <RetentionChrome accent={theme.primaryColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "quick-fact-myth": {
        const revealFact = frame >= Math.round(fps * 4.2);
        const factSpring = spring({
          frame: Math.max(0, frame - Math.round(fps * 4.2)),
          fps,
          config: { damping: 15 },
        });
        return (
          <AbsoluteFill style={wrapperStyle}>
            <div style={{ fontFamily: MONO_STACK, fontSize: 26, color: theme.primaryColor, letterSpacing: "0.14em" }}>
              {asString(p.categoryTag)}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 38 }}>
              <div
                style={{
                  borderRadius: 28,
                  backgroundColor: "#1b1113",
                  border: "1px solid rgba(239,68,68,0.45)",
                  padding: "40px 44px",
                  position: "relative",
                }}
              >
                <div style={{ fontFamily: MONO_STACK, fontSize: 24, color: "#ef4444", fontWeight: 700, marginBottom: 16 }}>
                  MYTH
                </div>
                <div
                  style={{
                    fontSize: 44,
                    fontWeight: 700,
                    lineHeight: 1.24,
                    textDecoration: revealFact ? "line-through" : "none",
                    opacity: revealFact ? 0.55 : 1,
                  }}
                >
                  {asString(p.mythText)}
                </div>
              </div>

              <div
                style={{
                  borderRadius: 28,
                  backgroundColor: "#0d1b14",
                  border: "1px solid rgba(34,197,94,0.5)",
                  padding: "40px 44px",
                  opacity: revealFact ? factSpring : 0.1,
                  transform: `translateY(${interpolate(factSpring, [0, 1], [32, 0])}px)`,
                }}
              >
                <div style={{ fontFamily: MONO_STACK, fontSize: 24, color: "#22c55e", fontWeight: 700, marginBottom: 16 }}>
                  FACT
                </div>
                <div style={{ fontSize: 44, fontWeight: 700, lineHeight: 1.24 }}>
                  {asString(p.factText)}
                </div>
              </div>
            </div>

            <div
              style={{
                padding: "32px 40px",
                borderRadius: 24,
                backgroundColor: theme.secondaryColor,
                color: "#090b0f",
                fontFamily: MONO_STACK,
                fontSize: 42,
                fontWeight: 800,
                textAlign: "center",
                opacity: isPayoff ? payoffSpring : 0.35,
              }}
            >
              {asString(p.proofStat)}
            </div>
            <RetentionChrome accent={theme.secondaryColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "ambient-focus-loop": {
        const mins = Math.max(1, Number.parseInt(asString(p.timerMinutes, "25"), 10) || 25);
        const totalSecs = mins * 60;
        const elapsedSecs = Math.floor(frame / fps);
        const remaining = Math.max(0, totalSecs - elapsedSecs);
        const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
        const ss = String(remaining % 60).padStart(2, "0");
        const breath = 1 + Math.sin(frame * 0.06) * 0.06;
        return (
          <AbsoluteFill
            style={{
              ...wrapperStyle,
              alignItems: "center",
              justifyContent: "space-between",
              textAlign: "center",
            }}
          >
            <div style={{ fontFamily: MONO_STACK, fontSize: 26, color: theme.primaryColor, letterSpacing: "0.2em" }}>
              {asString(p.sessionLabel)}
            </div>

            <div
              style={{
                width: 560,
                height: 560,
                borderRadius: 999,
                border: `4px solid ${theme.primaryColor}`,
                backgroundColor: "rgba(20,184,166,0.08)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                transform: `scale(${breath})`,
              }}
            >
              <div style={{ fontFamily: MONO_STACK, fontSize: 132, fontWeight: 700, letterSpacing: "-0.04em" }}>
                {mm}:{ss}
              </div>
              <div style={{ fontFamily: MONO_STACK, fontSize: 22, color: theme.mutedColor, marginTop: 12 }}>
                {asString(p.audioTrack)}
              </div>
            </div>

            <div style={{ fontSize: 40, fontWeight: 500, lineHeight: 1.38, maxWidth: 820, color: theme.textColor }}>
              “{asString(p.quoteLine)}”
            </div>
            <RetentionChrome accent={theme.primaryColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "countdown-top-3": {
        const items = asStringList(p.items).slice(0, 5);
        return (
          <AbsoluteFill style={wrapperStyle}>
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ fontFamily: MONO_STACK, fontSize: 24, color: theme.primaryColor, letterSpacing: "0.14em" }}>
                COUNTDOWN TOP {items.length || 3}
              </div>
              <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
                {asString(p.listTitle)}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
              {items.map((item, i) => {
                const start = hookEndFrame + i * Math.max(30, Math.floor((coreEndFrame - hookEndFrame) / Math.max(1, items.length)));
                const enter = spring({ frame: Math.max(0, frame - start), fps, config: { damping: 15 } });
                const rank = items.length - i;
                return (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 30,
                      padding: "36px 40px",
                      borderRadius: 28,
                      backgroundColor: theme.surfaceColor,
                      border: "1px solid rgba(255,255,255,0.09)",
                      opacity: frame >= start - 4 ? enter : 0.1,
                      transform: `translateX(${interpolate(enter, [0, 1], [-48, 0])}px)`,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: MONO_STACK,
                        fontSize: 68,
                        fontWeight: 800,
                        color: rank === 1 ? theme.primaryColor : theme.secondaryColor,
                        minWidth: 100,
                      }}
                    >
                      #{rank}
                    </div>
                    <div style={{ fontSize: 38, fontWeight: 700, lineHeight: 1.25 }}>{item}</div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                padding: "32px 40px",
                borderRadius: 24,
                backgroundColor: isPayoff ? theme.primaryColor : theme.surfaceColor,
                color: isPayoff ? "#090b0f" : theme.textColor,
                fontSize: 36,
                fontWeight: 800,
                textAlign: "center",
              }}
            >
              {asString(p.ctaText)}
            </div>
            <RetentionChrome accent={theme.primaryColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "explainer-slide-16x9": {
        const slides = asSlides(p.slides);
        const coreDuration = Math.max(1, coreEndFrame - hookEndFrame);
        const activeIdx = Math.min(
          Math.max(0, slides.length - 1),
          Math.floor((Math.max(0, frame - hookEndFrame) / coreDuration) * slides.length),
        );
        const currentSlide = slides[activeIdx];
        const inIntro = frame < hookEndFrame;
        return (
          <AbsoluteFill style={wrapperStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontFamily: MONO_STACK, fontSize: 24, color: theme.primaryColor, letterSpacing: "0.14em" }}>
                {asString(p.channelName).toUpperCase()}
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                {slides.map((_, idx) => (
                  <div
                    key={idx}
                    style={{
                      width: idx === activeIdx && !inIntro && !isPayoff ? 54 : 18,
                      height: 10,
                      borderRadius: 99,
                      backgroundColor: idx <= activeIdx && !inIntro ? theme.primaryColor : "rgba(255,255,255,0.18)",
                    }}
                  />
                ))}
              </div>
            </div>

            {inIntro ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 28, maxWidth: 1380 }}>
                <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1.04, letterSpacing: "-0.03em", transform: `translateY(${interpolate(intro, [0, 1], [32, 0])}px)` }}>
                  {asString(p.episodeTitle)}
                </div>
                <div style={{ fontSize: 34, color: theme.mutedColor }}>
                  {slides.length} chapters • Automated Local Render
                </div>
              </div>
            ) : isPayoff ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 28, maxWidth: 1280 }}>
                <div style={{ fontFamily: MONO_STACK, fontSize: 28, color: theme.secondaryColor }}>
                  NEXT STEP
                </div>
                <div style={{ fontSize: 78, fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
                  {asString(p.outroCta)}
                </div>
              </div>
            ) : (
              <div
                style={{
                  padding: "64px 72px",
                  borderRadius: 36,
                  backgroundColor: theme.surfaceColor,
                  border: "1px solid rgba(255,255,255,0.1)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 28,
                }}
              >
                <div style={{ fontFamily: MONO_STACK, fontSize: 24, color: theme.secondaryColor }}>
                  SLIDE {activeIdx + 1} / {slides.length}
                </div>
                <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.025em" }}>
                  {currentSlide.title}
                </div>
                {currentSlide.detail && (
                  <div style={{ fontSize: 38, lineHeight: 1.38, color: theme.mutedColor }}>
                    {currentSlide.detail}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO_STACK, fontSize: 20, color: theme.mutedColor }}>
              <span>{asString(p.episodeTitle)}</span>
              <span>{width}×{height} • {fps}fps</span>
            </div>
            <RetentionChrome accent={theme.primaryColor} muted={theme.mutedColor} beatLabel={beatLabel} progress={progress} width={width} />
          </AbsoluteFill>
        );
      }

      case "daily-rashifal-hindi": {
        const rashiyan = asRashiEntries(p.rashiyan);
        const total = Math.max(1, rashiyan.length);
        const coreDuration = Math.max(1, coreEndFrame - hookEndFrame);
        const framesPerRashi = coreDuration / total;
        const activeIdx = Math.min(
          total - 1,
          Math.max(0, Math.floor((frame - hookEndFrame) / Math.max(1, framesPerRashi))),
        );
        const activeStartFrame = hookEndFrame + Math.floor(activeIdx * framesPerRashi);
        const cardLocalFrame = Math.max(0, frame - activeStartFrame);
        const cardEnter = spring({
          frame: cardLocalFrame,
          fps,
          config: { damping: 16, stiffness: 120, mass: 0.8 },
        });
        const currentRashi = rashiyan[activeIdx];
        const inIntro = frame < hookEndFrame;
        const hindiBeatLabel = inIntro
          ? "शुभ आरंभ"
          : isPayoff
            ? "महाउपाय"
            : `राशि ${activeIdx + 1}/${total}`;
        const haloRotation = (frame * 0.25) % 360;
        const haloPulse = 1 + Math.sin(frame * 0.05) * 0.035;

        return (
          <AbsoluteFill
            style={{
              ...wrapperStyle,
              fontFamily: DEVANAGARI_FONT_STACK,
              background: `radial-gradient(circle at 50% 24%, rgba(245,158,11,0.16) 0%, ${theme.backgroundColor} 62%)`,
              padding: "96px 68px 88px",
            }}
          >
            {/* Decorative sacred-geometry halo ring */}
            <div
              style={{
                position: "absolute",
                top: inIntro ? 360 : 120,
                left: "50%",
                width: inIntro ? 720 : 520,
                height: inIntro ? 720 : 520,
                borderRadius: 999,
                border: "2px dashed rgba(245,158,11,0.22)",
                transform: `translateX(-50%) rotate(${haloRotation}deg) scale(${haloPulse})`,
                pointerEvents: "none",
              }}
            />

            {/* Top bar: Date & day */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 14,
                zIndex: 1,
              }}
            >
              <div
                style={{
                  alignSelf: "flex-start",
                  padding: "12px 26px",
                  borderRadius: 999,
                  border: "1px solid rgba(245,158,11,0.45)",
                  backgroundColor: "rgba(245,158,11,0.12)",
                  fontSize: 28,
                  fontWeight: 600,
                  color: theme.primaryColor,
                }}
              >
                {asString(p.dateLabel, "आज का पंचांग")}
              </div>
              {!inIntro && (
                <div
                  style={{
                    fontSize: 38,
                    fontWeight: 700,
                    color: theme.mutedColor,
                    lineHeight: 1.3,
                  }}
                >
                  {asString(p.title, "आज का दैनिक राशिफल")}
                </div>
              )}
            </div>

            {/* Center Beat Content */}
            {inIntro ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                  gap: 36,
                  zIndex: 1,
                  transform: `translateY(${interpolate(intro, [0, 1], [34, 0])}px)`,
                }}
              >
                <div
                  style={{
                    width: 220,
                    height: 220,
                    borderRadius: 999,
                    border: `4px solid ${theme.primaryColor}`,
                    backgroundColor: "rgba(245,158,11,0.12)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 112,
                    color: theme.primaryColor,
                  }}
                >
                  ॐ
                </div>
                <div
                  style={{
                    fontSize: 88,
                    fontWeight: 800,
                    lineHeight: 1.24,
                    letterSpacing: "-0.01em",
                    color: theme.textColor,
                  }}
                >
                  {asString(p.title, "आज का दैनिक राशिफल")}
                </div>
                <div
                  style={{
                    fontSize: 42,
                    fontWeight: 600,
                    color: theme.secondaryColor,
                    lineHeight: 1.4,
                  }}
                >
                  सभी {total} राशियों का शुभ भविष्यफल
                </div>
                {asString(p.panchangLine) && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: "22px 34px",
                      borderRadius: 24,
                      backgroundColor: theme.surfaceColor,
                      border: "1px solid rgba(245,158,11,0.28)",
                      fontSize: 30,
                      color: theme.mutedColor,
                      lineHeight: 1.45,
                    }}
                  >
                    {asString(p.panchangLine)}
                  </div>
                )}
              </div>
            ) : isPayoff ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 38,
                  zIndex: 1,
                  transform: `scale(${interpolate(payoffSpring, [0, 1], [0.94, 1])})`,
                  opacity: payoffSpring,
                }}
              >
                <div
                  style={{
                    padding: "56px 52px",
                    borderRadius: 36,
                    backgroundColor: theme.surfaceColor,
                    border: `2px solid ${theme.primaryColor}`,
                    display: "flex",
                    flexDirection: "column",
                    gap: 28,
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: 34,
                      fontWeight: 700,
                      color: theme.primaryColor,
                      letterSpacing: "0.06em",
                    }}
                  >
                    ✦ {asString(p.upayTitle, "आज का महाउपाय")} ✦
                  </div>
                  <div
                    style={{
                      fontSize: 48,
                      fontWeight: 700,
                      lineHeight: 1.52,
                      color: theme.textColor,
                    }}
                  >
                    {asString(p.upayText)}
                  </div>
                </div>

                <div
                  style={{
                    padding: "36px 40px",
                    borderRadius: 28,
                    backgroundColor: theme.primaryColor,
                    color: "#0d0b0a",
                    fontSize: 38,
                    fontWeight: 800,
                    lineHeight: 1.42,
                    textAlign: "center",
                  }}
                >
                  {asString(p.closingCta)}
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 40,
                  zIndex: 1,
                }}
              >
                {/* 12-Rashi Progress Strip */}
                <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                  {rashiyan.map((_, idx) => (
                    <div
                      key={idx}
                      style={{
                        flex: idx === activeIdx ? 2.4 : 1,
                        height: 10,
                        borderRadius: 999,
                        backgroundColor:
                          idx === activeIdx
                            ? theme.primaryColor
                            : idx < activeIdx
                              ? "rgba(245,158,11,0.55)"
                              : "rgba(255,250,240,0.16)",
                      }}
                    />
                  ))}
                </div>

                {/* Emblem + Rashi Name */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 24,
                    opacity: cardEnter,
                    transform: `translateY(${interpolate(cardEnter, [0, 1], [32, 0])}px)`,
                  }}
                >
                  <div
                    style={{
                      width: 210,
                      height: 210,
                      borderRadius: 999,
                      backgroundColor: "rgba(245,158,11,0.14)",
                      border: `4px solid ${theme.primaryColor}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 108,
                      color: theme.primaryColor,
                    }}
                  >
                    {currentRashi.symbol}
                  </div>
                  <div
                    style={{
                      fontSize: 78,
                      fontWeight: 800,
                      color: theme.textColor,
                      lineHeight: 1.25,
                      textAlign: "center",
                    }}
                  >
                    {currentRashi.rashi}
                  </div>
                </div>

                {/* Prediction Card */}
                <div
                  style={{
                    padding: "52px 48px",
                    borderRadius: 34,
                    backgroundColor: theme.surfaceColor,
                    border: "1px solid rgba(245,158,11,0.34)",
                    fontSize: 46,
                    fontWeight: 600,
                    lineHeight: 1.56,
                    color: theme.textColor,
                    textAlign: "center",
                    opacity: cardEnter,
                    transform: `translateY(${interpolate(cardEnter, [0, 1], [44, 0])}px)`,
                  }}
                >
                  {currentRashi.prediction}
                </div>

                {/* Auspicious Trio Pills */}
                <div
                  style={{
                    display: "flex",
                    gap: 20,
                    opacity: cardEnter,
                    transform: `translateY(${interpolate(cardEnter, [0, 1], [28, 0])}px)`,
                  }}
                >
                  {[
                    { label: "शुभ रंग", value: currentRashi.luckyColor },
                    { label: "शुभ अंक", value: currentRashi.luckyNumber },
                    { label: "भाग्य", value: currentRashi.rating },
                  ].map((pill) => (
                    <div
                      key={pill.label}
                      style={{
                        flex: 1,
                        padding: "26px 18px",
                        borderRadius: 24,
                        backgroundColor: "rgba(245,158,11,0.1)",
                        border: "1px solid rgba(245,158,11,0.3)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 26,
                          fontWeight: 600,
                          color: theme.mutedColor,
                        }}
                      >
                        {pill.label}
                      </span>
                      <span
                        style={{
                          fontSize: 38,
                          fontWeight: 800,
                          color: theme.primaryColor,
                        }}
                      >
                        {pill.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer line */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 26,
                color: theme.mutedColor,
                zIndex: 1,
              }}
            >
              <span>{inIntro ? "मेष से मीन तक" : asString(p.panchangLine)}</span>
              <span style={{ fontFamily: MONO_STACK, color: theme.primaryColor }}>
                {inIntro ? `12 राशियाँ` : isPayoff ? `ॐ` : `${activeIdx + 1}/${total}`}
              </span>
            </div>

            <RetentionChrome
              accent={theme.primaryColor}
              muted={theme.mutedColor}
              beatLabel={hindiBeatLabel}
              progress={progress}
              width={width}
            />
          </AbsoluteFill>
        );
      }

      case "custom-layers":
      default: {
        return (
          <AbsoluteFill
            style={{
              backgroundColor: theme.backgroundColor,
              color: theme.textColor,
              fontFamily: FONT_STACK,
              overflow: "hidden",
            }}
          >
            {template.layers.length === 0 ? (
              <div
                style={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  padding: 80,
                  textAlign: "center",
                  gap: 24,
                }}
              >
                <div style={{ fontSize: 64, fontWeight: 800 }}>{template.name}</div>
                <div style={{ fontSize: 32, color: theme.mutedColor }}>
                  Add animated layers in the Custom Template Builder to populate this canvas.
                </div>
              </div>
            ) : (
              template.layers.map((layer) => (
                <AnimatedLayerItem
                  key={layer.id}
                  layer={layer}
                  inputProps={p}
                  frame={frame}
                  fps={fps}
                />
              ))
            )}
            <RetentionChrome
              accent={theme.primaryColor}
              muted={theme.mutedColor}
              beatLabel={beatLabel}
              progress={progress}
              width={width}
            />
          </AbsoluteFill>
        );
      }
    }
  };

  return renderPresetContent();
};
