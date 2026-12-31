import path from "node:path";
import { getPipelinePaths } from "@/lib/env";
import {
  ensurePipelineDirs,
  fileExists,
  listJsonFiles,
  loadTemplateManifest,
  moveFileAtomic,
  readJsonFile,
  writeJsonAtomic,
} from "@/lib/fs-store";
import { sendDesktopNotification } from "@/lib/notifications";
import { renderTemplateToMp4 } from "@/lib/renderer";
import {
  JobInputSchema,
  JobLogEntry,
  JobRecord,
  validateInputPropsForTemplate,
} from "@/lib/schemas";
import { uploadVideoToYouTube } from "@/lib/youtube";

export interface JobProcessOutcome {
  fileName: string;
  jobId: string;
  status: "completed" | "failed";
  outputVideoPath?: string | null;
  youtubeUrl?: string | null;
  error?: string;
}

function makeLog(stage: JobLogEntry["stage"], message: string): JobLogEntry {
  return {
    timestamp: new Date().toISOString(),
    stage,
    message,
  };
}

/**
 * Processes a single inbox JSON file end-to-end:
 * inbox -> processing -> validate -> notify -> render MP4 -> notify -> YouTube upload -> completed/failed
 */
export async function processInboxJobFile(fileName: string): Promise<JobProcessOutcome> {
  await ensurePipelineDirs();
  const paths = getPipelinePaths();
  const inboxPath = path.join(paths.inbox, fileName);
  const processingPath = path.join(paths.processing, fileName);
  const completedPath = path.join(paths.completed, fileName);
  const failedPath = path.join(paths.failed, fileName);

  const logs: JobLogEntry[] = [];
  const startedAt = new Date().toISOString();
  let rawRecord: Record<string, unknown> = {};
  let jobId = fileName.replace(/\.json$/i, "");
  let outputVideoPath: string | null = null;

  if (!(await fileExists(inboxPath))) {
    return {
      fileName,
      jobId,
      status: "failed",
      error: `Inbox file no longer exists: ${fileName}`,
    };
  }

  // Step 1: Atomically claim job by moving inbox -> processing
  await moveFileAtomic(inboxPath, processingPath);
  logs.push(makeLog("queue", `Moved ${fileName} from inbox to processing.`));

  try {
    rawRecord = await readJsonFile<Record<string, unknown>>(processingPath);
    if (typeof rawRecord.jobId === "string" && rawRecord.jobId.trim()) {
      jobId = rawRecord.jobId.trim();
    }

    // Step 2: Validate JobInput schema + referenced template schema
    const parsedJob = JobInputSchema.safeParse(rawRecord);
    if (!parsedJob.success) {
      const details = parsedJob.error.issues
        .map((issue) => `${issue.path.join(".") || "job"}: ${issue.message}`)
        .join("; ");
      throw new Error(`Invalid job schema: ${details}`);
    }
    const job = parsedJob.data;
    jobId = job.jobId;

    const template = await loadTemplateManifest(job.templateId);
    if (!template) {
      throw new Error(
        `Template "${job.templateId}" not found in templates/registry.json, presets/, or custom/.`,
      );
    }

    const parsedProps = validateInputPropsForTemplate(template, job.inputProps);
    if (!parsedProps.success) {
      const details = parsedProps.error.issues
        .map((issue) => `${issue.path.join(".") || "inputProps"}: ${issue.message}`)
        .join("; ");
      throw new Error(`Invalid inputProps for template "${template.id}": ${details}`);
    }

    logs.push(
      makeLog(
        "validate",
        `Validated job "${jobId}" against template "${template.id}" (${template.aspectRatio}, ${template.durationInSeconds}s @ ${template.fps}fps).`,
      ),
    );

    const processingRecord: JobRecord = {
      ...job,
      status: "processing",
      startedAt,
      logs,
    };
    await writeJsonAtomic(processingPath, processingRecord);

    // Step 3: Notify render start
    sendDesktopNotification({
      title: "Render Started",
      message: `Rendering ${jobId} using template "${template.name}"`,
    });
    logs.push(makeLog("notify", "Sent Render Started desktop notification."));

    // Step 4: Render MP4 locally with Remotion
    console.log(`[pipeline] Rendering job ${jobId} (${template.id})...`);
    const renderResult = await renderTemplateToMp4({
      jobId,
      template,
      inputProps: job.inputProps,
      onProgress: (percent) => {
        console.log(`[pipeline] Render ${jobId}: ${percent}%`);
      },
    });
    outputVideoPath = renderResult.outputVideoPath;

    logs.push(
      makeLog(
        "render",
        `Rendered MP4 to ${outputVideoPath} (${renderResult.width}x${renderResult.height}, ${renderResult.durationInFrames} frames).`,
      ),
    );

    await writeJsonAtomic(processingPath, {
      ...processingRecord,
      outputVideoPath,
      logs,
    });

    // Step 5: Notify render complete & upload start
    sendDesktopNotification({
      title: "Render Complete — Uploading to YouTube",
      message: `${jobId} rendered successfully. Starting resumable YouTube upload.`,
    });
    logs.push(
      makeLog("notify", "Sent Render Complete — Uploading to YouTube notification."),
    );

    // Step 6: Silent YouTube OAuth2 upload + publishAt schedule
    console.log(`[pipeline] Uploading job ${jobId} to YouTube...`);
    const uploadResult = await uploadVideoToYouTube({
      videoFilePath: outputVideoPath,
      metadata: job.youtube,
    });

    const completedAt = new Date().toISOString();
    logs.push(
      makeLog(
        "upload",
        `Uploaded to YouTube (${uploadResult.youtubeUrl})${uploadResult.scheduledAt ? ` scheduled for ${uploadResult.scheduledAt}` : ""}.`,
      ),
    );
    logs.push(makeLog("complete", `Job ${jobId} completed end-to-end.`));

    const completedRecord: JobRecord = {
      ...job,
      status: "completed",
      startedAt,
      completedAt,
      outputVideoPath,
      youtubeVideoId: uploadResult.youtubeVideoId,
      youtubeUrl: uploadResult.youtubeUrl,
      scheduledAt: uploadResult.scheduledAt,
      error: null,
      stack: null,
      logs,
    };

    await writeJsonAtomic(completedPath, completedRecord);
    if (await fileExists(processingPath)) {
      const fs = await import("node:fs/promises");
      await fs.unlink(processingPath);
    }

    sendDesktopNotification({
      title: "Upload Complete",
      message: `${jobId} scheduled on YouTube: ${uploadResult.youtubeUrl}`,
    });

    return {
      fileName,
      jobId,
      status: "completed",
      outputVideoPath,
      youtubeUrl: uploadResult.youtubeUrl,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    const errorStack = err instanceof Error ? (err.stack ?? null) : null;
    const failedAt = new Date().toISOString();

    console.error(`[pipeline] Job ${jobId} failed: ${errorMessage}`);
    logs.push(makeLog("error", errorMessage));

    const failedRecord = {
      ...rawRecord,
      jobId,
      status: "failed",
      startedAt,
      failedAt,
      outputVideoPath,
      error: errorMessage,
      stack: errorStack,
      logs,
    };

    await writeJsonAtomic(failedPath, failedRecord);
    if (await fileExists(processingPath)) {
      const fs = await import("node:fs/promises");
      await fs.unlink(processingPath);
    }

    sendDesktopNotification({
      title: "Job Failed",
      message: `${jobId}: ${errorMessage}`,
    });

    return {
      fileName,
      jobId,
      status: "failed",
      outputVideoPath,
      error: errorMessage,
    };
  }
}

/**
 * Drains all pending JSON files currently sitting in data/inbox/ sequentially.
 */
export async function processAllInboxJobs(): Promise<JobProcessOutcome[]> {
  await ensurePipelineDirs();
  const paths = getPipelinePaths();
  const files = await listJsonFiles(paths.inbox);
  const outcomes: JobProcessOutcome[] = [];

  for (const fileName of files) {
    const outcome = await processInboxJobFile(fileName);
    outcomes.push(outcome);
  }

  return outcomes;
}
