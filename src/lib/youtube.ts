import fs from "node:fs";
import path from "node:path";
import { google } from "googleapis";
import { getEnv, hasYouTubeCredentials } from "@/lib/env";
import type { YouTubeMetadata } from "@/lib/schemas";

export class YouTubeCredentialsMissingError extends Error {
  constructor(missingKeys: string[]) {
    super(
      `YouTube upload skipped/failed: missing environment variable(s): ${missingKeys.join(", ")}. Populate them in .env or .env.local to enable automated uploads.`,
    );
    this.name = "YouTubeCredentialsMissingError";
  }
}

export interface UploadVideoOptions {
  videoFilePath: string;
  metadata: YouTubeMetadata;
}

export interface UploadVideoResult {
  youtubeVideoId: string;
  youtubeUrl: string;
  scheduledAt: string | null;
  channelUrl: string;
}

function toUtcIsoString(publishAt: string | null): string | null {
  if (!publishAt) return null;
  const parsed = new Date(publishAt);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid youtube.publishAt timestamp: "${publishAt}"`);
  }
  return parsed.toISOString();
}

/**
 * Performs a silent OAuth2 refresh-token exchange and resumable upload
 * to YouTube Data API v3, scheduling public release via status.publishAt.
 */
export async function uploadVideoToYouTube(
  options: UploadVideoOptions,
): Promise<UploadVideoResult> {
  const env = getEnv();
  const missing: string[] = [];
  if (!env.YOUTUBE_CLIENT_ID.trim()) missing.push("YOUTUBE_CLIENT_ID");
  if (!env.YOUTUBE_CLIENT_SECRET.trim()) missing.push("YOUTUBE_CLIENT_SECRET");
  if (!env.YOUTUBE_REFRESH_TOKEN.trim()) missing.push("YOUTUBE_REFRESH_TOKEN");

  if (!hasYouTubeCredentials(env) || missing.length > 0) {
    throw new YouTubeCredentialsMissingError(missing);
  }

  if (!fs.existsSync(options.videoFilePath)) {
    throw new Error(`Rendered video file not found at ${options.videoFilePath}`);
  }

  const scheduledAt = toUtcIsoString(options.metadata.publishAt);
  const categoryId =
    options.metadata.categoryId?.trim() || env.YOUTUBE_DEFAULT_CATEGORY_ID;
  const selfDeclaredMadeForKids =
    typeof options.metadata.madeForKids === "boolean"
      ? options.metadata.madeForKids
      : env.YOUTUBE_DEFAULT_MADE_FOR_KIDS;

  const oauth2Client = new google.auth.OAuth2(
    env.YOUTUBE_CLIENT_ID,
    env.YOUTUBE_CLIENT_SECRET,
  );
  oauth2Client.setCredentials({
    refresh_token: env.YOUTUBE_REFRESH_TOKEN,
  });

  // Derive rootUrl cleanly from configured YOUTUBE_API_BASE_URL (default https://www.googleapis.com)
  const apiUrl = new URL(env.YOUTUBE_API_BASE_URL);
  const uploadUrl = new URL(env.YOUTUBE_UPLOAD_BASE_URL);

  const youtube = google.youtube({
    version: "v3",
    auth: oauth2Client,
    rootUrl: apiUrl.origin,
  });

  const fileSize = fs.statSync(options.videoFilePath).size;
  const uploadParams: {
    part: string[];
    requestBody: {
      snippet: {
        title: string;
        description: string;
        tags: string[];
        categoryId: string;
      };
      status: {
        privacyStatus: "private";
        publishAt?: string;
        selfDeclaredMadeForKids: boolean;
      };
    };
    media: {
      mimeType: string;
      body: fs.ReadStream;
    };
  } = {
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: options.metadata.title.slice(0, 100),
        description: options.metadata.description,
        tags: options.metadata.tags,
        categoryId,
      },
      status: {
        // YouTube requires privacyStatus="private" when publishAt is set
        privacyStatus: "private",
        selfDeclaredMadeForKids,
        ...(scheduledAt ? { publishAt: scheduledAt } : {}),
      },
    },
    media: {
      mimeType: "video/mp4",
      body: fs.createReadStream(options.videoFilePath),
    },
  };

  console.log(
    `[youtube] Starting resumable upload (${(fileSize / (1024 * 1024)).toFixed(2)} MB) via ${uploadUrl.origin}${uploadUrl.pathname}`,
  );

  const response = await youtube.videos.insert(uploadParams, {
    timeout: 10 * 60 * 1000,
    ...(uploadUrl.origin !== apiUrl.origin
      ? { url: `${uploadUrl.origin}${uploadUrl.pathname}/videos` }
      : {}),
  });

  const youtubeVideoId = response.data.id;
  if (!youtubeVideoId) {
    throw new Error("YouTube API returned an empty video ID after upload.");
  }

  // Optional custom thumbnail upload when thumbnailPath exists on disk
  if (options.metadata.thumbnailPath) {
    const resolvedThumb = path.isAbsolute(options.metadata.thumbnailPath)
      ? options.metadata.thumbnailPath
      : path.resolve(process.cwd(), options.metadata.thumbnailPath);

    if (fs.existsSync(resolvedThumb)) {
      const ext = path.extname(resolvedThumb).toLowerCase();
      const mimeType =
        ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
      await youtube.thumbnails.set({
        videoId: youtubeVideoId,
        media: {
          mimeType,
          body: fs.createReadStream(resolvedThumb),
        },
      });
    }
  }

  return {
    youtubeVideoId,
    youtubeUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
    scheduledAt,
    channelUrl: env.YOUTUBE_CHANNEL_URL,
  };
}
