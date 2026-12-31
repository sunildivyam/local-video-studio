"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Layers,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { Input, Label, Select, Textarea } from "@/components/ui/controls";
import { toSlug } from "@/lib/utils";
import {
  ASPECT_RATIO_DIMENSIONS,
  type AspectRatio,
  type FieldType,
  type LayerAnimation,
  type LayerKind,
  type TemplateField,
  type TemplateLayer,
  type TemplateManifest,
} from "@/lib/schemas";

const TemplatePlayer = dynamic(
  () => import("@/components/template-player").then((m) => m.TemplatePlayer),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-[9/16] max-w-[330px] mx-auto items-center justify-center rounded-xl border border-border bg-surface-well text-xs font-mono text-muted">
        Loading preview player…
      </div>
    ),
  },
);

const INITIAL_FIELDS: TemplateField[] = [
  {
    key: "kicker",
    label: "Kicker Badge",
    type: "text",
    required: true,
    defaultValue: "STUDIO TIP",
  },
  {
    key: "headline",
    label: "Main Headline",
    type: "multiline",
    required: true,
    defaultValue: "Ship Local-First Video Automation in 5 Minutes",
  },
  {
    key: "cta",
    label: "Closing Callout",
    type: "text",
    required: false,
    defaultValue: "Drop JSON → Auto Publish",
  },
];

const INITIAL_LAYERS: TemplateLayer[] = [
  {
    id: "layer-kicker",
    name: "Kicker Badge",
    kind: "badge",
    fieldKey: "kicker",
    animation: "fade-in",
    startSecond: 0,
    durationSecond: 14,
    x: 8,
    y: 18,
    widthPercent: 84,
    fontSize: 32,
    fontWeight: "700",
    textAlign: "left",
    color: "#f97316",
    backgroundColor: "transparent",
    borderRadius: 12,
    padding: 0,
  },
  {
    id: "layer-headline",
    name: "Headline",
    kind: "text",
    fieldKey: "headline",
    animation: "slide-up",
    startSecond: 0.3,
    durationSecond: 14,
    x: 8,
    y: 30,
    widthPercent: 84,
    fontSize: 78,
    fontWeight: "800",
    textAlign: "left",
    color: "#f8fafc",
    backgroundColor: "transparent",
    borderRadius: 16,
    padding: 0,
  },
  {
    id: "layer-cta",
    name: "Payoff Card",
    kind: "card",
    fieldKey: "cta",
    animation: "zoom-pulse",
    startSecond: 3,
    durationSecond: 12,
    x: 8,
    y: 68,
    widthPercent: 84,
    fontSize: 42,
    fontWeight: "700",
    textAlign: "center",
    color: "#0b0c0f",
    backgroundColor: "#f97316",
    borderRadius: 24,
    padding: 32,
  },
];

export function TemplateBuilder() {
  const [name, setName] = useState("Creator Hook Card");
  const [id, setId] = useState("creator-hook-card");
  const [description, setDescription] = useState(
    "Custom kinetic 3-beat template with animated text, badge, and payoff card layers.",
  );
  const [category, setCategory] = useState("Custom");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("9:16");
  const [fps, setFps] = useState(30);
  const [durationInSeconds, setDurationInSeconds] = useState(15);

  const [backgroundColor, setBackgroundColor] = useState("#090b0f");
  const [primaryColor, setPrimaryColor] = useState("#f97316");
  const [secondaryColor, setSecondaryColor] = useState("#14b8a6");
  const [textColor, setTextColor] = useState("#f8fafc");

  const [fields, setFields] = useState<TemplateField[]>(INITIAL_FIELDS);
  const [layers, setLayers] = useState<TemplateLayer[]>(INITIAL_LAYERS);

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedPath, setSavedPath] = useState<string | null>(null);

  const previewTemplate = useMemo<TemplateManifest>(() => {
    const dims = ASPECT_RATIO_DIMENSIONS[aspectRatio];
    const defaultProps: Record<string, unknown> = {};
    for (const f of fields) {
      defaultProps[f.key] =
        f.defaultValue ??
        (f.type === "list"
          ? ["Point 1", "Point 2", "Point 3"]
          : f.type === "color"
            ? "#f97316"
            : f.label);
    }

    return {
      id: id || "custom-template",
      name: name || "Untitled Template",
      description,
      category,
      source: "custom",
      layout: "custom-layers",
      aspectRatio,
      width: dims.width,
      height: dims.height,
      fps,
      durationInSeconds,
      theme: {
        backgroundColor,
        surfaceColor: "#141820",
        primaryColor,
        secondaryColor,
        textColor,
        mutedColor: "#94a3b8",
      },
      beats: {
        hookEndSeconds: Math.min(2.5, Math.max(0.5, durationInSeconds * 0.16)),
        coreEndSeconds: Math.max(1.5, durationInSeconds * 0.8),
      },
      fields,
      layers,
      defaultProps,
    };
  }, [
    id,
    name,
    description,
    category,
    aspectRatio,
    fps,
    durationInSeconds,
    backgroundColor,
    primaryColor,
    secondaryColor,
    textColor,
    fields,
    layers,
  ]);

  function addField() {
    const idx = fields.length + 1;
    setFields((prev) => [
      ...prev,
      {
        key: `field${idx}`,
        label: `Field ${idx}`,
        type: "text",
        required: false,
        defaultValue: `Sample text ${idx}`,
      },
    ]);
  }

  function updateField(index: number, patch: Partial<TemplateField>) {
    setFields((prev) =>
      prev.map((f, i) => (i === index ? { ...f, ...patch } : f)),
    );
  }

  function removeField(index: number) {
    if (fields.length <= 1) return;
    setFields((prev) => prev.filter((_, i) => i !== index));
  }

  function addLayer() {
    const idx = layers.length + 1;
    setLayers((prev) => [
      ...prev,
      {
        id: `layer-${idx}-${Date.now()}`,
        name: `Layer ${idx}`,
        kind: "text",
        fieldKey: fields[0]?.key ?? "",
        animation: "slide-up",
        startSecond: 1,
        durationSecond: Math.max(3, durationInSeconds - 2),
        x: 8,
        y: Math.min(82, 20 + idx * 10),
        widthPercent: 84,
        fontSize: 48,
        fontWeight: "700",
        textAlign: "left",
        color: textColor,
        backgroundColor: "transparent",
        borderRadius: 16,
        padding: 0,
      },
    ]);
  }

  function updateLayer(index: number, patch: Partial<TemplateLayer>) {
    setLayers((prev) =>
      prev.map((l, i) => (i === index ? { ...l, ...patch } : l)),
    );
  }

  function removeLayer(index: number) {
    setLayers((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    setErrorMessage(null);
    setSavedPath(null);
    setSaving(true);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(previewTemplate),
      });
      const data = (await res.json()) as {
        manifestPath?: string;
        error?: string;
        issues?: { path: string; message: string }[];
      };
      if (!res.ok) {
        const details = data.issues?.length
          ? ` (${data.issues.map((i) => `${i.path}: ${i.message}`).join("; ")})`
          : "";
        throw new Error(`${data.error ?? "Failed to save template"}${details}`);
      }
      setSavedPath(data.manifestPath ?? `./templates/custom/${id}.json`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save custom template",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Queue
          </Link>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Custom Template Builder
          </h1>
          <p className="text-sm text-muted">
            Compose reusable JSON manifests with dynamic fields and animated Remotion layers. Saved straight to{" "}
            <code className="font-mono text-xs bg-surface-elevated px-1.5 py-0.5 rounded">
              templates/custom/
            </code>{" "}
            and registered in{" "}
            <code className="font-mono text-xs bg-surface-elevated px-1.5 py-0.5 rounded">
              registry.json
            </code>
            .
          </p>
        </div>

        <Button
          variant="primary"
          size="lg"
          onClick={() => void handleSave()}
          disabled={saving}
          id="btn-save-template"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Custom Template
        </Button>
      </div>

      {savedPath && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Saved <code className="font-mono text-xs underline">{savedPath}</code> and appended to{" "}
              <code className="font-mono text-xs">templates/registry.json</code>.
            </span>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/queue/new?template=${encodeURIComponent(id)}`}>
              Use in New Job →
            </Link>
          </Button>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Schema & Layer Controls */}
        <div className="lg:col-span-7 space-y-5">
          {/* Metadata */}
          <Panel className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-accent" />
                Manifest Metadata &amp; Canvas
              </h2>
              <Badge tone="teal">
                {previewTemplate.width}×{previewTemplate.height}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-name">Template Name</Label>
                <Input
                  id="tpl-name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setId(toSlug(e.target.value));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-id">Template ID (kebab-case)</Label>
                <Input
                  id="tpl-id"
                  value={id}
                  onChange={(e) => setId(toSlug(e.target.value))}
                  className="font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-desc">Description</Label>
              <Textarea
                id="tpl-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-aspect">Aspect Ratio</Label>
                <Select
                  id="tpl-aspect"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                >
                  <option value="9:16">9:16 (Short)</option>
                  <option value="16:9">16:9 (Wide)</option>
                  <option value="1:1">1:1 (Square)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-fps">FPS</Label>
                <Input
                  id="tpl-fps"
                  type="number"
                  min={15}
                  max={60}
                  value={fps}
                  onChange={(e) =>
                    setFps(Math.max(15, Math.min(60, Number(e.target.value) || 30)))
                  }
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-dur">Duration (sec)</Label>
                <Input
                  id="tpl-dur"
                  type="number"
                  min={3}
                  max={300}
                  value={durationInSeconds}
                  onChange={(e) =>
                    setDurationInSeconds(
                      Math.max(3, Math.min(300, Number(e.target.value) || 15)),
                    )
                  }
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-cat">Category</Label>
                <Input
                  id="tpl-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {[
                { label: "Canvas BG", val: backgroundColor, set: setBackgroundColor },
                { label: "Primary", val: primaryColor, set: setPrimaryColor },
                { label: "Secondary", val: secondaryColor, set: setSecondaryColor },
                { label: "Text", val: textColor, set: setTextColor },
              ].map((c) => (
                <div key={c.label} className="space-y-1.5">
                  <Label>{c.label}</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={c.val}
                      onChange={(e) => c.set(e.target.value)}
                      className="h-8 w-9 rounded border border-border bg-surface-well p-0.5 cursor-pointer shrink-0"
                    />
                    <Input
                      value={c.val}
                      onChange={(e) => c.set(e.target.value)}
                      className="font-mono text-xs h-8 px-2"
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          {/* Dynamic Fields */}
          <Panel className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Dynamic Fields ({fields.length})</h2>
              <Button variant="outline" size="sm" onClick={addField}>
                <Plus className="h-3.5 w-3.5" />
                Add Field
              </Button>
            </div>

            <div className="space-y-3">
              {fields.map((field, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2.5 items-end rounded-lg border border-border bg-surface-well p-3"
                >
                  <div className="col-span-6 sm:col-span-3 space-y-1">
                    <Label>Key</Label>
                    <Input
                      value={field.key}
                      onChange={(e) => updateField(idx, { key: e.target.value })}
                      className="font-mono text-xs h-8"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3 space-y-1">
                    <Label>Label</Label>
                    <Input
                      value={field.label}
                      onChange={(e) => updateField(idx, { label: e.target.value })}
                      className="text-xs h-8"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-2 space-y-1">
                    <Label>Type</Label>
                    <Select
                      value={field.type}
                      onChange={(e) =>
                        updateField(idx, { type: e.target.value as FieldType })
                      }
                      className="text-xs h-8 px-2"
                    >
                      <option value="text">text</option>
                      <option value="multiline">multiline</option>
                      <option value="color">color</option>
                      <option value="mediaUrl">mediaUrl</option>
                      <option value="list">list</option>
                    </Select>
                  </div>
                  <div className="col-span-5 sm:col-span-3 space-y-1">
                    <Label>Preview Default</Label>
                    <Input
                      value={String(field.defaultValue ?? "")}
                      onChange={(e) =>
                        updateField(idx, { defaultValue: e.target.value })
                      }
                      className="text-xs h-8"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeField(idx)}
                      disabled={fields.length <= 1}
                      className="h-8 w-8 text-muted hover:text-danger"
                      aria-label="Remove field"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          {/* Animated Layers */}
          <Panel className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Layers className="h-4 w-4 text-secondary" />
                Animated Layers ({layers.length})
              </h2>
              <Button variant="outline" size="sm" onClick={addLayer}>
                <Plus className="h-3.5 w-3.5" />
                Add Layer
              </Button>
            </div>

            <div className="space-y-3">
              {layers.map((layer, idx) => (
                <div
                  key={layer.id}
                  className="rounded-lg border border-border bg-surface-well p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <Input
                        value={layer.name}
                        onChange={(e) => updateLayer(idx, { name: e.target.value })}
                        className="h-8 text-xs font-medium max-w-[200px]"
                      />
                      <Badge tone="neutral">{layer.animation}</Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeLayer(idx)}
                      className="h-8 w-8 text-muted hover:text-danger"
                      aria-label="Remove layer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="space-y-1">
                      <Label>Kind</Label>
                      <Select
                        value={layer.kind}
                        onChange={(e) =>
                          updateLayer(idx, { kind: e.target.value as LayerKind })
                        }
                        className="h-8 text-xs px-2"
                      >
                        <option value="text">text</option>
                        <option value="badge">badge</option>
                        <option value="card">card</option>
                        <option value="media">media</option>
                        <option value="divider">divider</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Bound Field</Label>
                      <Select
                        value={layer.fieldKey ?? ""}
                        onChange={(e) =>
                          updateLayer(idx, { fieldKey: e.target.value })
                        }
                        className="h-8 text-xs px-2 font-mono"
                      >
                        <option value="">(static)</option>
                        {fields.map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.key}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Animation</Label>
                      <Select
                        value={layer.animation}
                        onChange={(e) =>
                          updateLayer(idx, {
                            animation: e.target.value as LayerAnimation,
                          })
                        }
                        className="h-8 text-xs px-2"
                      >
                        <option value="fade-in">fade-in</option>
                        <option value="slide-up">slide-up</option>
                        <option value="zoom-pulse">zoom-pulse</option>
                        <option value="typewriter">typewriter</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Font Size</Label>
                      <Input
                        type="number"
                        min={14}
                        max={180}
                        value={layer.fontSize}
                        onChange={(e) =>
                          updateLayer(idx, {
                            fontSize: Number(e.target.value) || 40,
                          })
                        }
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div className="space-y-1">
                      <Label>Start (s)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        min={0}
                        value={layer.startSecond}
                        onChange={(e) =>
                          updateLayer(idx, {
                            startSecond: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Length (s)</Label>
                      <Input
                        type="number"
                        step="0.5"
                        min={0.5}
                        value={layer.durationSecond}
                        onChange={(e) =>
                          updateLayer(idx, {
                            durationSecond: Math.max(
                              0.5,
                              Number(e.target.value) || 1,
                            ),
                          })
                        }
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>X (%)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={layer.x}
                        onChange={(e) =>
                          updateLayer(idx, { x: Number(e.target.value) || 0 })
                        }
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Y (%)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={layer.y}
                        onChange={(e) =>
                          updateLayer(idx, { y: Number(e.target.value) || 0 })
                        }
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Text Color</Label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={layer.color}
                          onChange={(e) =>
                            updateLayer(idx, { color: e.target.value })
                          }
                          className="h-8 w-8 rounded border border-border bg-surface p-0.5 cursor-pointer shrink-0"
                        />
                        <Input
                          value={layer.color}
                          onChange={(e) =>
                            updateLayer(idx, { color: e.target.value })
                          }
                          className="h-8 text-[11px] font-mono px-1.5"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* Right: Sticky Live Player */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-muted">
              Live Remotion Player
            </h2>
            <Badge tone="accent">{aspectRatio}</Badge>
          </div>
          <TemplatePlayer
            template={previewTemplate}
            inputProps={previewTemplate.defaultProps}
          />
          <Panel className="p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted mb-2">
              JSON Manifest Preview
            </div>
            <pre className="max-h-56 overflow-auto font-mono text-[11px] text-foreground/80 leading-relaxed">
              {JSON.stringify(previewTemplate, null, 2)}
            </pre>
          </Panel>
        </div>
      </div>
    </div>
  );
}
