"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ArrowLeft,
  Calendar,
  Send,
  AlertCircle,
  Loader2,
  PlaySquare,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Panel, Switch } from "@/components/ui/panel";
import { Input, Label, Select, Textarea } from "@/components/ui/controls";
import {
  JobInputSchema,
  validateInputPropsForTemplate,
  type TemplateField,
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

interface JobComposerProps {
  templates: TemplateManifest[];
  initialTemplateId?: string;
  initialJobId: string;
  initialPublishAt: string;
  defaultCategoryId: string;
  defaultMadeForKids: boolean;
}

function serializeDefaultFieldValue(field: TemplateField, raw: unknown): string {
  if (field.type === "list") {
    if (Array.isArray(raw)) {
      return raw
        .map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object") {
            const obj = item as Record<string, unknown>;
            if (typeof obj.rashi === "string") {
              return [
                obj.rashi,
                String(obj.prediction ?? ""),
                String(obj.luckyColor ?? ""),
                String(obj.luckyNumber ?? ""),
                String(obj.rating ?? ""),
              ]
                .filter((part, idx) => idx < 2 || part.length > 0)
                .join(" | ");
            }
            if (typeof obj.label === "string" && obj.value !== undefined) {
              return `${obj.label}: ${String(obj.value)}`;
            }
            if (typeof obj.title === "string") {
              return typeof obj.detail === "string" && obj.detail
                ? `${obj.title} — ${obj.detail}`
                : obj.title;
            }
            return JSON.stringify(obj);
          }
          return String(item ?? "");
        })
        .join("\n");
    }
    return "";
  }
  if (typeof raw === "string") return raw;
  if (typeof raw === "number" || typeof raw === "boolean") return String(raw);
  return "";
}

const RASHI_SYMBOLS = [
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

function parseFieldValuesToInputProps(
  template: TemplateManifest,
  rawFields: Record<string, string>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of template.fields) {
    const val = rawFields[field.key] ?? "";
    if (field.type === "list") {
      const lines = val
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (field.key === "dataPoints") {
        result[field.key] = lines.map((line) => {
          const [label, numRaw] = line.split(":");
          const value = Number((numRaw ?? "").replace(/[^0-9.-]/g, ""));
          return {
            label: (label ?? line).trim(),
            value: Number.isFinite(value) && numRaw !== undefined ? value : 0,
          };
        });
      } else if (field.key === "slides") {
        result[field.key] = lines.map((line) => {
          const [title, ...rest] = line.split("—");
          return {
            title: (title ?? line).trim(),
            detail: rest.join("—").trim(),
          };
        });
      } else if (field.key === "rashiyan") {
        result[field.key] = lines.map((line, idx) => {
          const parts = line.split("|").map((s) => s.trim());
          return {
            rashi: parts[0] || `राशि ${idx + 1}`,
            symbol: RASHI_SYMBOLS[idx % RASHI_SYMBOLS.length],
            prediction: parts[1] || "",
            luckyColor: parts[2] || "सुनहरा",
            luckyNumber: parts[3] || String((idx % 9) + 1),
            rating: parts[4] || "4/5",
          };
        });
      } else {
        result[field.key] = lines;
      }
    } else {
      result[field.key] = val;
    }
  }
  return result;
}

function buildDefaultFieldsForTemplate(
  template: TemplateManifest | undefined,
): Record<string, string> {
  if (!template) return {};
  const nextFields: Record<string, string> = {};
  for (const field of template.fields) {
    const raw = template.defaultProps[field.key] ?? field.defaultValue ?? "";
    nextFields[field.key] = serializeDefaultFieldValue(field, raw);
  }
  return nextFields;
}

function buildDefaultTitleForTemplate(template: TemplateManifest | undefined): string {
  if (!template) return "";
  const firstText =
    typeof template.defaultProps.headline === "string"
      ? template.defaultProps.headline
      : template.name;
  return `${firstText} #Shorts`.slice(0, 100);
}

export function JobComposer({
  templates,
  initialTemplateId,
  initialJobId,
  initialPublishAt,
  defaultCategoryId,
  defaultMadeForKids,
}: JobComposerProps) {
  const router = useRouter();
  const initialTemplate = useMemo(() => {
    if (initialTemplateId && templates.some((t) => t.id === initialTemplateId)) {
      return templates.find((t) => t.id === initialTemplateId) ?? templates[0];
    }
    return templates[0];
  }, [templates, initialTemplateId]);

  const [selectedId, setSelectedId] = useState<string>(initialTemplate?.id ?? "");

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedId) ?? templates[0],
    [templates, selectedId],
  );

  const [jobId, setJobId] = useState(initialJobId);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() =>
    buildDefaultFieldsForTemplate(initialTemplate),
  );
  const [ytTitle, setYtTitle] = useState(() =>
    buildDefaultTitleForTemplate(initialTemplate),
  );
  const [ytDescription, setYtDescription] = useState("");
  const [ytTags, setYtTags] = useState("Shorts, Automation, LocalVideoStudio");
  const [ytCategoryId, setYtCategoryId] = useState(defaultCategoryId);
  const [ytMadeForKids, setYtMadeForKids] = useState(defaultMadeForKids);
  const [ytPublishAt, setYtPublishAt] = useState(initialPublishAt);
  const [ytThumbnailPath, setYtThumbnailPath] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationIssues, setValidationIssues] = useState<string[]>([]);
  const [savedPath, setSavedPath] = useState<string | null>(null);

  function handleTemplateChange(nextId: string) {
    setSelectedId(nextId);
    const nextTemplate = templates.find((t) => t.id === nextId);
    setFieldValues(buildDefaultFieldsForTemplate(nextTemplate));
    setYtTitle(buildDefaultTitleForTemplate(nextTemplate));
    setValidationIssues([]);
    setErrorMessage(null);
  }

  const liveInputProps = useMemo(() => {
    if (!selectedTemplate) return {};
    return parseFieldValuesToInputProps(selectedTemplate, fieldValues);
  }, [selectedTemplate, fieldValues]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTemplate) return;
    setErrorMessage(null);
    setValidationIssues([]);
    setSavedPath(null);

    const parsedTags = ytTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const publishAtIso = ytPublishAt ? new Date(ytPublishAt).toISOString() : null;

    const payload = {
      jobId: jobId.trim(),
      templateId: selectedTemplate.id,
      createdAt: new Date().toISOString(),
      inputProps: liveInputProps,
      youtube: {
        title: ytTitle.trim(),
        description: ytDescription.trim(),
        tags: parsedTags,
        categoryId: ytCategoryId.trim() || defaultCategoryId,
        madeForKids: ytMadeForKids,
        publishAt: publishAtIso,
        thumbnailPath: ytThumbnailPath.trim() || null,
      },
    };

    const propsCheck = validateInputPropsForTemplate(
      selectedTemplate,
      liveInputProps,
    );
    const jobCheck = JobInputSchema.safeParse(payload);

    const issues: string[] = [];
    if (!jobCheck.success) {
      issues.push(
        ...jobCheck.error.issues.map(
          (i) => `${i.path.join(".") || "job"}: ${i.message}`,
        ),
      );
    }
    if (!propsCheck.success) {
      issues.push(
        ...propsCheck.error.issues.map(
          (i) => `inputProps.${i.path.join(".")}: ${i.message}`,
        ),
      );
    }

    if (issues.length > 0) {
      setValidationIssues(issues);
      setErrorMessage("Please fix the highlighted validation issues before saving.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        path?: string;
        error?: string;
        issues?: { path: string; message: string }[];
      };
      if (!res.ok) {
        if (data.issues) {
          setValidationIssues(
            data.issues.map((i) => `${i.path}: ${i.message}`),
          );
        }
        throw new Error(data.error ?? "Failed to queue job");
      }
      setSavedPath(data.path ?? `./data/inbox/${payload.jobId}.json`);
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save job JSON",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!selectedTemplate) {
    return (
      <Panel className="p-8 text-center">
        <p className="text-sm text-muted">No templates found in templates/registry.json.</p>
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Queue
          </Link>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            New Render Job
          </h1>
          <p className="text-sm text-muted">
            Select a template, populate Zod-validated input fields, configure YouTube scheduling, and write straight to{" "}
            <code className="font-mono text-xs bg-surface-elevated px-1.5 py-0.5 rounded">
              data/inbox/
            </code>
            .
          </p>
        </div>
      </div>

      {savedPath && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Job written atomically to{" "}
              <code className="font-mono text-xs underline">{savedPath}</code>
            </span>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/">Open Queue Dashboard</Link>
          </Button>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger space-y-1.5">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {validationIssues.length > 0 && (
            <ul className="list-disc pl-6 font-mono text-xs space-y-0.5">
              {validationIssues.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left: Dynamic Form */}
        <div className="lg:col-span-7 space-y-5">
          <Panel className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                Job &amp; Template Selection
              </h2>
              <Badge tone={selectedTemplate.source === "custom" ? "teal" : "neutral"}>
                {selectedTemplate.aspectRatio} · {selectedTemplate.durationInSeconds}s
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="job-id">Job ID (filename)</Label>
                <Input
                  id="job-id"
                  value={jobId}
                  onChange={(e) => setJobId(e.target.value)}
                  placeholder="job-002"
                  className="font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="template-select">Template Manifest</Label>
                <Select
                  id="template-select"
                  value={selectedTemplate.id}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} ({tpl.aspectRatio} · {tpl.source})
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </Panel>

          <Panel className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Template Content Fields</h2>
              <span className="font-mono text-[11px] text-muted">
                {selectedTemplate.fields.length} fields
              </span>
            </div>

            <div className="space-y-4">
              {selectedTemplate.fields.map((field) => {
                const value = fieldValues[field.key] ?? "";
                const update = (next: string) =>
                  setFieldValues((prev) => ({ ...prev, [field.key]: next }));

                return (
                  <div key={field.key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor={`field-${field.key}`}>
                        {field.label}
                        {field.required && <span className="text-accent ml-1">*</span>}
                      </Label>
                      <span className="font-mono text-[10px] text-muted">
                        {field.key} ({field.type})
                      </span>
                    </div>

                    {field.type === "multiline" || field.type === "list" ? (
                      <Textarea
                        id={`field-${field.key}`}
                        value={value}
                        onChange={(e) => update(e.target.value)}
                        placeholder={
                          field.placeholder ??
                          (field.type === "list" ? "One entry per line" : "")
                        }
                        rows={field.type === "list" ? 4 : 3}
                        className={
                          field.key.toLowerCase().includes("code") ? "font-mono text-xs" : ""
                        }
                      />
                    ) : field.type === "color" ? (
                      <div className="flex items-center gap-2.5">
                        <input
                          type="color"
                          value={value || "#f97316"}
                          onChange={(e) => update(e.target.value)}
                          className="h-9 w-12 rounded-md border border-border bg-surface-well p-1 cursor-pointer"
                        />
                        <Input
                          id={`field-${field.key}`}
                          value={value}
                          onChange={(e) => update(e.target.value)}
                          placeholder="#f97316"
                          className="font-mono"
                        />
                      </div>
                    ) : (
                      <Input
                        id={`field-${field.key}`}
                        value={value}
                        onChange={(e) => update(e.target.value)}
                        placeholder={field.placeholder ?? ""}
                      />
                    )}
                    {field.helperText && (
                      <p className="text-[11px] text-muted">{field.helperText}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel className="p-5 space-y-4">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <PlaySquare className="h-4 w-4 text-accent" />
              YouTube Release Metadata
            </h2>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="yt-title">Video Title *</Label>
                <Input
                  id="yt-title"
                  value={ytTitle}
                  onChange={(e) => setYtTitle(e.target.value)}
                  maxLength={100}
                  placeholder="Stop Using useEffect Like This! #React #Shorts"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="yt-description">Description</Label>
                <Textarea
                  id="yt-description"
                  value={ytDescription}
                  onChange={(e) => setYtDescription(e.target.value)}
                  placeholder="Summary, timestamps, and links…"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="yt-tags">Tags (comma-separated)</Label>
                  <Input
                    id="yt-tags"
                    value={ytTags}
                    onChange={(e) => setYtTags(e.target.value)}
                    placeholder="React, NextJS, Shorts"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="yt-category">Category ID</Label>
                  <Input
                    id="yt-category"
                    value={ytCategoryId}
                    onChange={(e) => setYtCategoryId(e.target.value)}
                    className="font-mono"
                    placeholder="28"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="yt-publish-at" className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-muted" />
                    Schedule Release (publishAt)
                  </Label>
                  <Input
                    id="yt-publish-at"
                    type="datetime-local"
                    value={ytPublishAt}
                    onChange={(e) => setYtPublishAt(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="yt-thumb">Thumbnail Path (optional)</Label>
                  <Input
                    id="yt-thumb"
                    value={ytThumbnailPath}
                    onChange={(e) => setYtThumbnailPath(e.target.value)}
                    placeholder="./data/thumbs/cover.png"
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-well px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-medium text-foreground">
                    Made for Kids
                  </div>
                  <div className="text-[11px] text-muted">
                    Sets <code className="font-mono">status.selfDeclaredMadeForKids</code>
                  </div>
                </div>
                <Switch
                  id="yt-made-for-kids"
                  checked={ytMadeForKids}
                  onCheckedChange={setYtMadeForKids}
                />
              </div>
            </div>
          </Panel>

          <div className="flex items-center justify-end gap-3">
            <Button asChild variant="outline" size="lg">
              <Link href="/">Cancel</Link>
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting}
              id="btn-submit-job"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Write Job to data/inbox/
            </Button>
          </div>
        </div>

        {/* Right: Live Remotion Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-muted">
              Live Remotion Preview
            </h2>
            <span className="font-mono text-[11px] text-secondary">
              {selectedTemplate.id}
            </span>
          </div>
          <TemplatePlayer
            template={selectedTemplate}
            inputProps={liveInputProps}
          />
          <Panel className="p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted mb-2">
              Generated Payload Preview
            </div>
            <pre className="max-h-56 overflow-auto font-mono text-[11px] text-foreground/80 leading-relaxed">
              {JSON.stringify(
                {
                  jobId,
                  templateId: selectedTemplate.id,
                  inputProps: liveInputProps,
                },
                null,
                2,
              )}
            </pre>
          </Panel>
        </div>
      </form>
    </div>
  );
}
