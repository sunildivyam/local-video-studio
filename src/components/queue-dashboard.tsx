"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Play,
  RefreshCw,
  Inbox,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Plus,
  Layers,
  ChevronDown,
  ChevronRight,
  Clock,
  Terminal,
  Film,
  PlaySquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { cn, formatRelativeDate } from "@/lib/utils";
import type { JobRecord, QueueStatus, TemplateManifest } from "@/lib/schemas";

interface QueueApiResponse {
  counts: {
    inbox: number;
    processing: number;
    completed: number;
    failed: number;
    total: number;
  };
  jobs: {
    inbox: JobRecord[];
    processing: JobRecord[];
    completed: JobRecord[];
    failed: JobRecord[];
  };
  env: {
    youtubeConfigured: boolean;
    youtubeChannelUrl: string;
    autoWatch: boolean;
    notificationsEnabled: boolean;
    remotionConcurrency: number;
    inboxDir: string;
    outputDir: string;
  };
  updatedAt: string;
}

interface QueueDashboardProps {
  initialQueue: QueueApiResponse;
  initialTemplates: TemplateManifest[];
}

type FilterTab = "all" | QueueStatus;

const STATUS_META: Record<
  QueueStatus,
  {
    label: string;
    tone: "warning" | "accent" | "success" | "danger";
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  inbox: { label: "Inbox", tone: "warning", icon: Inbox },
  processing: { label: "Processing", tone: "accent", icon: Loader2 },
  completed: { label: "Completed", tone: "success", icon: CheckCircle2 },
  failed: { label: "Failed", tone: "danger", icon: AlertTriangle },
};

export function QueueDashboard({
  initialQueue,
  initialTemplates,
}: QueueDashboardProps) {
  const [queue, setQueue] = useState<QueueApiResponse>(initialQueue);
  const [templates] = useState<TemplateManifest[]>(initialTemplates);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "info" | "success" | "error";
    text: string;
  } | null>(null);

  const refreshQueue = useCallback(async (quiet = false) => {
    if (!quiet) setIsRefreshing(true);
    try {
      const res = await fetch("/api/queue", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not refresh queue status");
      const data = (await res.json()) as QueueApiResponse;
      setQueue(data);
    } catch (err) {
      if (!quiet) {
        setBanner({
          tone: "error",
          text: err instanceof Error ? err.message : "Failed to refresh queue",
        });
      }
    } finally {
      if (!quiet) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void refreshQueue(true);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [refreshQueue]);

  async function handleRunQueueNow() {
    setIsDispatching(true);
    setBanner(null);
    try {
      const res = await fetch("/api/pipeline/run", { method: "POST" });
      const data = (await res.json()) as {
        started?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to dispatch worker");
      }
      setBanner({
        tone: data.started ? "success" : "info",
        text: data.message ?? "Worker invoked.",
      });
      window.setTimeout(() => void refreshQueue(true), 800);
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to run queue",
      });
    } finally {
      setIsDispatching(false);
    }
  }

  const allJobs: JobRecord[] = [
    ...queue.jobs.processing,
    ...queue.jobs.inbox,
    ...queue.jobs.failed,
    ...queue.jobs.completed,
  ];

  const visibleJobs =
    activeTab === "all" ? allJobs : queue.jobs[activeTab];

  const metricCards: {
    key: QueueStatus;
    label: string;
    value: number;
    hint: string;
  }[] = [
    {
      key: "inbox",
      label: "Pending Inbox",
      value: queue.counts.inbox,
      hint: queue.env.inboxDir,
    },
    {
      key: "processing",
      label: "Processing",
      value: queue.counts.processing,
      hint: `${queue.env.remotionConcurrency}x concurrency`,
    },
    {
      key: "completed",
      label: "Completed",
      value: queue.counts.completed,
      hint: "Rendered & scheduled",
    },
    {
      key: "failed",
      label: "Failed",
      value: queue.counts.failed,
      hint: "Inspect error trace",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Render &amp; Publish Queue
          </h1>
          <p className="text-sm text-muted max-w-2xl">
            Local JSON pipeline backed by disk directories. Drop jobs into{" "}
            <code className="font-mono text-xs text-foreground/90 bg-surface-elevated px-1.5 py-0.5 rounded">
              {queue.env.inboxDir}
            </code>{" "}
            or create one below to render MP4s via Remotion and schedule YouTube uploads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => void refreshQueue(false)}
            disabled={isRefreshing}
            id="btn-refresh-queue"
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
            Refresh
          </Button>
          <Button asChild variant="secondary" size="md" id="link-new-job">
            <Link href="/queue/new">
              <Plus className="h-4 w-4" />
              New Job
            </Link>
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => void handleRunQueueNow()}
            disabled={isDispatching || queue.counts.inbox === 0}
            id="btn-run-queue-now"
          >
            {isDispatching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
            Run Queue Now
          </Button>
        </div>
      </div>

      {/* Transient action banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={cn(
              "flex items-center justify-between gap-4 rounded-lg border px-4 py-3 text-sm",
              banner.tone === "success" && "border-success/35 bg-success/10 text-success",
              banner.tone === "error" && "border-danger/35 bg-danger/10 text-danger",
              banner.tone === "info" && "border-secondary/35 bg-secondary/10 text-secondary",
            )}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-mono opacity-80 hover:opacity-100 cursor-pointer"
            >
              DISMISS
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Queue metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {metricCards.map((card, index) => {
          const meta = STATUS_META[card.key];
          const Icon = meta.icon;
          const isActive = activeTab === card.key;
          return (
            <motion.button
              key={card.key}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04, duration: 0.25 }}
              onClick={() => setActiveTab(isActive ? "all" : card.key)}
              className={cn(
                "text-left rounded-xl border bg-surface p-4 sm:p-5 transition-colors cursor-pointer",
                isActive
                  ? "border-accent bg-surface-elevated"
                  : "border-border hover:border-border-strong",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">{card.label}</span>
                <Icon
                  className={cn(
                    "h-4 w-4",
                    card.key === "processing" && card.value > 0 && "animate-spin",
                    card.key === "inbox" && "text-warning",
                    card.key === "processing" && "text-accent",
                    card.key === "completed" && "text-success",
                    card.key === "failed" && "text-danger",
                  )}
                />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-semibold tracking-tight tabular-nums text-foreground">
                  {card.value}
                </span>
                <span className="font-mono text-[10px] text-muted truncate">
                  {card.hint}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Environment readiness strip */}
      <Panel className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2 text-muted">
            <PlaySquare className="h-4 w-4 text-accent" />
            <span>YouTube Env:</span>
            {queue.env.youtubeConfigured ? (
              <Badge tone="success">Configured</Badge>
            ) : (
              <Badge tone="warning">Credentials Empty (fails safely to failed/)</Badge>
            )}
          </span>
          <span className="hidden sm:inline-block h-3.5 w-px bg-border" />
          <span className="inline-flex items-center gap-2 text-muted font-mono">
            <Terminal className="h-3.5 w-3.5" />
            <span>pnpm worker</span>
          </span>
          <span className="hidden sm:inline-block h-3.5 w-px bg-border" />
          <span className="text-muted">
            Auto-watch:{" "}
            <strong className="font-mono text-foreground/90">
              {queue.env.autoWatch ? "on" : "off"}
            </strong>
          </span>
        </div>
        <span className="font-mono text-[11px] text-muted tabular-nums">
          Synced {formatRelativeDate(queue.updatedAt)}
        </span>
      </Panel>

      {/* Queue list panel */}
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 sm:px-5 py-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: "all", label: "All", count: queue.counts.total },
                { id: "inbox", label: "Inbox", count: queue.counts.inbox },
                { id: "processing", label: "Processing", count: queue.counts.processing },
                { id: "completed", label: "Completed", count: queue.counts.completed },
                { id: "failed", label: "Failed", count: queue.counts.failed },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "relative flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap",
                    active
                      ? "bg-surface-elevated text-foreground"
                      : "text-muted hover:text-foreground",
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-75">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="font-mono text-[11px] text-muted">
            {visibleJobs.length} job{visibleJobs.length === 1 ? "" : "s"}
          </span>
        </div>

        {visibleJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-well text-muted mb-4">
              <Inbox className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-foreground">
              No jobs in {activeTab === "all" ? "the pipeline" : activeTab}
            </p>
            <p className="mt-1 text-xs text-muted max-w-sm">
              Create a new job via the input feed UI or place a valid JSON manifest directly into{" "}
              <code className="font-mono text-foreground/80">data/inbox/</code>.
            </p>
            <Button asChild variant="secondary" size="sm" className="mt-5">
              <Link href="/queue/new">
                <Plus className="h-3.5 w-3.5" />
                Create Job JSON
              </Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {visibleJobs.map((job) => {
              const status = (job.status ?? "inbox") as QueueStatus;
              const meta = STATUS_META[status];
              const rowKey = `${status}:${job._fileName ?? job.jobId}`;
              const expanded = expandedId === rowKey;

              return (
                <div key={rowKey} className="transition-colors hover:bg-surface-elevated/40">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : rowKey)}
                    className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 text-muted shrink-0">
                        {expanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-foreground">
                            {job.jobId}
                          </span>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <Badge tone="neutral">{job.templateId}</Badge>
                        </div>
                        <p className="text-sm text-foreground/90 truncate">
                          {job.youtube?.title || "Untitled Video Job"}
                        </p>
                        {job.error && (
                          <p className="text-xs text-danger truncate max-w-2xl">
                            {job.error}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 pl-7 sm:pl-0 text-xs text-muted">
                      {job.youtube?.publishAt && (
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {formatRelativeDate(job.youtube.publishAt)}
                        </span>
                      )}
                      {job.youtubeUrl && (
                        <a
                          href={job.youtubeUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-secondary hover:underline font-medium"
                        >
                          Watch
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden border-t border-border/70 bg-surface-well"
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 sm:p-5 text-xs">
                          <div className="space-y-3">
                            <div>
                              <h4 className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1.5">
                                Job Details
                              </h4>
                              <div className="space-y-1.5 rounded-lg border border-border bg-surface p-3 font-mono text-[11px]">
                                <div className="flex justify-between gap-2">
                                  <span className="text-muted">File</span>
                                  <span className="text-foreground truncate">
                                    data/{status}/{job._fileName ?? `${job.jobId}.json`}
                                  </span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-muted">Created</span>
                                  <span className="text-foreground">
                                    {formatRelativeDate(job.createdAt)}
                                  </span>
                                </div>
                                {job.outputVideoPath && (
                                  <div className="flex justify-between gap-2">
                                    <span className="text-muted">MP4 Output</span>
                                    <span className="text-secondary truncate">
                                      {job.outputVideoPath}
                                    </span>
                                  </div>
                                )}
                                {job.scheduledAt && (
                                  <div className="flex justify-between gap-2">
                                    <span className="text-muted">publishAt (UTC)</span>
                                    <span className="text-foreground">{job.scheduledAt}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {job.logs && job.logs.length > 0 && (
                              <div>
                                <h4 className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1.5">
                                  Pipeline Log
                                </h4>
                                <div className="max-h-44 overflow-y-auto rounded-lg border border-border bg-surface p-3 space-y-1.5 font-mono text-[11px]">
                                  {job.logs.map((entry, idx) => (
                                    <div key={idx} className="flex gap-2">
                                      <span className="text-accent uppercase shrink-0">
                                        [{entry.stage}]
                                      </span>
                                      <span className="text-foreground/85 break-words">
                                        {entry.message}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {job.stack && (
                              <div>
                                <h4 className="font-mono text-[10px] uppercase tracking-wider text-danger mb-1.5">
                                  Stack Trace
                                </h4>
                                <pre className="max-h-40 overflow-auto rounded-lg border border-danger/30 bg-danger/5 p-3 font-mono text-[10px] text-danger/90 whitespace-pre-wrap">
                                  {job.stack}
                                </pre>
                              </div>
                            )}
                          </div>

                          <div>
                            <h4 className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1.5">
                              inputProps JSON
                            </h4>
                            <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-surface p-3 font-mono text-[11px] text-foreground/85 leading-relaxed">
                              {JSON.stringify(job.inputProps, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Registered templates library */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Film className="h-4 w-4 text-accent" />
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Template Registry ({templates.length})
            </h2>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/templates/new">
              <Layers className="h-3.5 w-3.5" />
              Build Custom Template
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          {templates.map((tpl) => (
            <Panel
              key={tpl.id}
              className="flex flex-col justify-between p-4 hover:border-border-strong transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={tpl.source === "custom" ? "teal" : "neutral"}>
                    {tpl.aspectRatio}
                  </Badge>
                  <span className="font-mono text-[10px] text-muted tabular-nums">
                    {tpl.durationInSeconds}s · {tpl.fps}fps
                  </span>
                </div>
                <h3 className="text-sm font-medium text-foreground leading-snug">
                  {tpl.name}
                </h3>
                <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                  {tpl.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-border/80 flex items-center justify-between">
                <span className="font-mono text-[10px] text-muted truncate">
                  {tpl.id}
                </span>
                <Link
                  href={`/queue/new?template=${encodeURIComponent(tpl.id)}`}
                  className="text-xs font-medium text-accent hover:underline shrink-0 ml-2"
                >
                  Use →
                </Link>
              </div>
            </Panel>
          ))}
        </div>
      </section>
    </div>
  );
}
