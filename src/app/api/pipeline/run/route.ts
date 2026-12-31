import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getPipelinePaths } from "@/lib/env";
import { listJsonFiles } from "@/lib/fs-store";

export const dynamic = "force-dynamic";

/**
 * Triggers a one-shot run of scripts/worker.ts OUTSIDE Next.js route bundling.
 * Zero @remotion/bundler or @remotion/renderer imports live in this route.
 */
export async function POST() {
  try {
    const paths = getPipelinePaths();
    const pendingFiles = await listJsonFiles(paths.inbox);

    if (pendingFiles.length === 0) {
      return NextResponse.json({
        started: false,
        pendingCount: 0,
        message: "Inbox is empty — drop a job JSON into data/inbox/ or create one in New Job.",
      });
    }

    const workerScript = path.resolve(process.cwd(), "scripts", "worker.ts");
    const localTsx = path.resolve(process.cwd(), "node_modules", ".bin", "tsx");
    const command = fs.existsSync(localTsx) ? localTsx : "npx";
    const args = fs.existsSync(localTsx)
      ? [workerScript, "--once"]
      : ["tsx", workerScript, "--once"];

    const child = spawn(command, args, {
      cwd: process.cwd(),
      detached: true,
      stdio: "ignore",
      env: process.env,
    });
    child.unref();

    return NextResponse.json({
      started: true,
      pid: child.pid ?? null,
      pendingCount: pendingFiles.length,
      files: pendingFiles,
      message: `Dispatched local worker for ${pendingFiles.length} pending job(s). Queue status refreshes automatically.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to launch worker process",
      },
      { status: 500 },
    );
  }
}
