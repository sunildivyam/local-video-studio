import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

let dotEnvLoaded = false;

function loadDotEnvIfPresent(): void {
  if (dotEnvLoaded) return;
  dotEnvLoaded = true;

  const cwd = process.cwd();
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.join(cwd, filename);
    if (!fs.existsSync(filePath)) continue;
    try {
      const content = fs.readFileSync(filePath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx === -1) continue;
        const key = line.slice(0, eqIdx).trim();
        if (!key || process.env[key] !== undefined) continue;
        let value = line.slice(eqIdx + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        process.env[key] = value;
      }
    } catch {
      // Ignore unreadable env files; schema defaults apply.
    }
  }
}

const booleanString = (fallback: boolean) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === "") return fallback;
      return val.toLowerCase() === "true" || val === "1";
    });

const envSchema = z.object({
  // YouTube Data API v3
  YOUTUBE_CLIENT_ID: z.string().default(""),
  YOUTUBE_CLIENT_SECRET: z.string().default(""),
  YOUTUBE_REFRESH_TOKEN: z.string().default(""),
  YOUTUBE_CHANNEL_URL: z
    .string()
    .url()
    .default("https://www.youtube.com/@YourChannel"),
  YOUTUBE_API_BASE_URL: z
    .string()
    .url()
    .default("https://www.googleapis.com/youtube/v3"),
  YOUTUBE_UPLOAD_BASE_URL: z
    .string()
    .url()
    .default("https://www.googleapis.com/upload/youtube/v3"),
  YOUTUBE_DEFAULT_CATEGORY_ID: z.string().min(1).default("28"),
  YOUTUBE_DEFAULT_MADE_FOR_KIDS: booleanString(false),

  // Local Pipeline Paths & Automation
  PIPELINE_INBOX_DIR: z.string().min(1).default("./data/inbox"),
  PIPELINE_PROCESSING_DIR: z.string().min(1).default("./data/processing"),
  PIPELINE_COMPLETED_DIR: z.string().min(1).default("./data/completed"),
  PIPELINE_FAILED_DIR: z.string().min(1).default("./data/failed"),
  PIPELINE_OUTPUT_DIR: z.string().min(1).default("./data/outputs"),
  PIPELINE_AUTO_WATCH: booleanString(true),
  PIPELINE_NOTIFICATIONS_ENABLED: booleanString(true),
  REMOTION_CONCURRENCY: z
    .string()
    .optional()
    .transform((val) => {
      const parsed = Number.parseInt(val ?? "2", 10);
      return Number.isFinite(parsed) && parsed >= 1 && parsed <= 16 ? parsed : 2;
    }),
});

export type AppEnv = z.infer<typeof envSchema>;

export function getEnv(): AppEnv {
  loadDotEnvIfPresent();
  const parsed = envSchema.safeParse({
    YOUTUBE_CLIENT_ID: process.env.YOUTUBE_CLIENT_ID,
    YOUTUBE_CLIENT_SECRET: process.env.YOUTUBE_CLIENT_SECRET,
    YOUTUBE_REFRESH_TOKEN: process.env.YOUTUBE_REFRESH_TOKEN,
    YOUTUBE_CHANNEL_URL: process.env.YOUTUBE_CHANNEL_URL || undefined,
    YOUTUBE_API_BASE_URL: process.env.YOUTUBE_API_BASE_URL || undefined,
    YOUTUBE_UPLOAD_BASE_URL: process.env.YOUTUBE_UPLOAD_BASE_URL || undefined,
    YOUTUBE_DEFAULT_CATEGORY_ID:
      process.env.YOUTUBE_DEFAULT_CATEGORY_ID || undefined,
    YOUTUBE_DEFAULT_MADE_FOR_KIDS: process.env.YOUTUBE_DEFAULT_MADE_FOR_KIDS,
    PIPELINE_INBOX_DIR: process.env.PIPELINE_INBOX_DIR || undefined,
    PIPELINE_PROCESSING_DIR: process.env.PIPELINE_PROCESSING_DIR || undefined,
    PIPELINE_COMPLETED_DIR: process.env.PIPELINE_COMPLETED_DIR || undefined,
    PIPELINE_FAILED_DIR: process.env.PIPELINE_FAILED_DIR || undefined,
    PIPELINE_OUTPUT_DIR: process.env.PIPELINE_OUTPUT_DIR || undefined,
    PIPELINE_AUTO_WATCH: process.env.PIPELINE_AUTO_WATCH,
    PIPELINE_NOTIFICATIONS_ENABLED: process.env.PIPELINE_NOTIFICATIONS_ENABLED,
    REMOTION_CONCURRENCY: process.env.REMOTION_CONCURRENCY,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return parsed.data;
}

export function resolvePipelinePath(relativeOrAbsolute: string): string {
  return path.isAbsolute(relativeOrAbsolute)
    ? relativeOrAbsolute
    : path.resolve(process.cwd(), relativeOrAbsolute);
}

export function getPipelinePaths() {
  const env = getEnv();
  return {
    inbox: resolvePipelinePath(env.PIPELINE_INBOX_DIR),
    processing: resolvePipelinePath(env.PIPELINE_PROCESSING_DIR),
    completed: resolvePipelinePath(env.PIPELINE_COMPLETED_DIR),
    failed: resolvePipelinePath(env.PIPELINE_FAILED_DIR),
    outputs: resolvePipelinePath(env.PIPELINE_OUTPUT_DIR),
    templatesDir: resolvePipelinePath("./templates"),
    presetsDir: resolvePipelinePath("./templates/presets"),
    customDir: resolvePipelinePath("./templates/custom"),
    registryFile: resolvePipelinePath("./templates/registry.json"),
  };
}

export function hasYouTubeCredentials(env: AppEnv = getEnv()): boolean {
  return Boolean(
    env.YOUTUBE_CLIENT_ID.trim() &&
      env.YOUTUBE_CLIENT_SECRET.trim() &&
      env.YOUTUBE_REFRESH_TOKEN.trim(),
  );
}
