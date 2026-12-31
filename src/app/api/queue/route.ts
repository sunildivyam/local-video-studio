import path from "node:path";
import { NextResponse } from "next/server";
import { getEnv, getPipelinePaths, hasYouTubeCredentials } from "@/lib/env";
import {
  ensurePipelineDirs,
  getQueueSnapshot,
  loadTemplateManifest,
  writeJsonAtomic,
} from "@/lib/fs-store";
import {
  JobInputSchema,
  validateInputPropsForTemplate,
} from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const env = getEnv();
    const snapshot = await getQueueSnapshot();
    return NextResponse.json({
      ...snapshot,
      env: {
        youtubeConfigured: hasYouTubeCredentials(env),
        youtubeChannelUrl: env.YOUTUBE_CHANNEL_URL,
        autoWatch: env.PIPELINE_AUTO_WATCH,
        notificationsEnabled: env.PIPELINE_NOTIFICATIONS_ENABLED,
        remotionConcurrency: env.REMOTION_CONCURRENCY,
        inboxDir: env.PIPELINE_INBOX_DIR,
        outputDir: env.PIPELINE_OUTPUT_DIR,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to read queue status" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensurePipelineDirs();
    const body = (await request.json()) as Record<string, unknown>;
    const env = getEnv();

    const parsedJob = JobInputSchema.safeParse({
      ...body,
      createdAt:
        typeof body.createdAt === "string" && body.createdAt.trim()
          ? body.createdAt
          : new Date().toISOString(),
      youtube: {
        ...((body.youtube && typeof body.youtube === "object"
          ? body.youtube
          : {}) as Record<string, unknown>),
        categoryId:
          ((body.youtube as Record<string, unknown> | undefined)?.categoryId as string | undefined) ||
          env.YOUTUBE_DEFAULT_CATEGORY_ID,
        madeForKids:
          typeof (body.youtube as Record<string, unknown> | undefined)?.madeForKids === "boolean"
            ? (body.youtube as Record<string, unknown>).madeForKids
            : env.YOUTUBE_DEFAULT_MADE_FOR_KIDS,
      },
    });

    if (!parsedJob.success) {
      return NextResponse.json(
        {
          error: "Invalid job payload",
          issues: parsedJob.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const template = await loadTemplateManifest(parsedJob.data.templateId);
    if (!template) {
      return NextResponse.json(
        { error: `Template "${parsedJob.data.templateId}" was not found.` },
        { status: 404 },
      );
    }

    const propsValidation = validateInputPropsForTemplate(
      template,
      parsedJob.data.inputProps,
    );
    if (!propsValidation.success) {
      return NextResponse.json(
        {
          error: `Validation failed for template "${template.name}"`,
          issues: propsValidation.error.issues.map((issue) => ({
            path: `inputProps.${issue.path.join(".")}`,
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const paths = getPipelinePaths();
    const fileName = `${parsedJob.data.jobId}.json`;
    const targetPath = path.join(paths.inbox, fileName);
    await writeJsonAtomic(targetPath, parsedJob.data);

    return NextResponse.json(
      {
        job: parsedJob.data,
        fileName,
        path: `${env.PIPELINE_INBOX_DIR}/${fileName}`,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to enqueue job" },
      { status: 500 },
    );
  }
}
