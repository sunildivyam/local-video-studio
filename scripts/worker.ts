import path from "node:path";
import chokidar from "chokidar";
import { getEnv, getPipelinePaths } from "../src/lib/env";
import { ensurePipelineDirs } from "../src/lib/fs-store";
import { processAllInboxJobs, processInboxJobFile } from "../src/lib/pipeline";

const isOneShot = process.argv.includes("--once");
const processingSet = new Set<string>();
let activeRun = false;

async function handleFile(filePath: string) {
  const fileName = path.basename(filePath);
  if (!fileName.endsWith(".json") || fileName.startsWith(".")) {
    return;
  }
  if (processingSet.has(fileName)) {
    return;
  }
  processingSet.add(fileName);
  try {
    const outcome = await processInboxJobFile(fileName);
    console.log(
      `[worker] Finished ${outcome.jobId} (${outcome.fileName}) -> ${outcome.status}`,
      outcome.error ? `(${outcome.error})` : "",
    );
  } finally {
    processingSet.delete(fileName);
  }
}

async function runDrainOnce() {
  if (activeRun) return;
  activeRun = true;
  try {
    const outcomes = await processAllInboxJobs();
    if (outcomes.length === 0) {
      console.log("[worker] Inbox is empty. Nothing to process.");
    } else {
      console.log(`[worker] Processed ${outcomes.length} job(s).`);
      for (const item of outcomes) {
        console.log(
          `  - ${item.jobId}: ${item.status}${item.youtubeUrl ? ` (${item.youtubeUrl})` : ""}${item.error ? ` — ${item.error}` : ""}`,
        );
      }
    }
  } finally {
    activeRun = false;
  }
}

async function main() {
  const env = getEnv();
  const paths = getPipelinePaths();
  await ensurePipelineDirs();

  console.log("========================================");
  console.log(" Local Video Studio — Pipeline Worker");
  console.log("========================================");
  console.log(`Inbox directory:      ${paths.inbox}`);
  console.log(`Processing directory: ${paths.processing}`);
  console.log(`Completed directory:  ${paths.completed}`);
  console.log(`Failed directory:     ${paths.failed}`);
  console.log(`Output directory:     ${paths.outputs}`);
  console.log(`Remotion concurrency: ${env.REMOTION_CONCURRENCY}`);
  console.log(`Auto-watch enabled:   ${env.PIPELINE_AUTO_WATCH}`);
  console.log(`One-shot mode:        ${isOneShot}`);

  if (isOneShot || !env.PIPELINE_AUTO_WATCH) {
    await runDrainOnce();
    return;
  }

  console.log(`[worker] Watching ${paths.inbox} for incoming job JSON files...`);

  const watcher = chokidar.watch(paths.inbox, {
    ignoreInitial: false,
    depth: 0,
    awaitWriteFinish: {
      stabilityThreshold: 400,
      pollInterval: 100,
    },
  });

  watcher.on("add", (filePath) => {
    void handleFile(filePath);
  });

  watcher.on("error", (error) => {
    console.error("[worker] Watcher error:", error);
  });

  const shutdown = async () => {
    console.log("\n[worker] Shutting down watcher...");
    await watcher.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error("[worker] Fatal error:", err);
  process.exit(1);
});
