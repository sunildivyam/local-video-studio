import fs from "node:fs/promises";
import path from "node:path";
import { getPipelinePaths } from "@/lib/env";
import {
  JobRecord,
  JobRecordSchema,
  QueueStatus,
  RegistryEntry,
  TemplateManifest,
  TemplateManifestSchema,
  TemplateRegistry,
  TemplateRegistrySchema,
} from "@/lib/schemas";

export async function ensurePipelineDirs(): Promise<void> {
  const paths = getPipelinePaths();
  await Promise.all([
    fs.mkdir(paths.inbox, { recursive: true }),
    fs.mkdir(paths.processing, { recursive: true }),
    fs.mkdir(paths.completed, { recursive: true }),
    fs.mkdir(paths.failed, { recursive: true }),
    fs.mkdir(paths.outputs, { recursive: true }),
    fs.mkdir(paths.presetsDir, { recursive: true }),
    fs.mkdir(paths.customDir, { recursive: true }),
  ]);
}

/**
 * Atomic JSON writer: writes to a temporary sibling file then renames over target.
 */
export async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`,
  );
  const serialized = JSON.stringify(data, null, 2) + "\n";
  await fs.writeFile(tempPath, serialized, "utf8");
  await fs.rename(tempPath, filePath);
}

export async function readJsonFile<T = unknown>(filePath: string): Promise<T> {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw) as T;
}

export async function moveFileAtomic(sourcePath: string, targetPath: string): Promise<void> {
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  try {
    await fs.rename(sourcePath, targetPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EXDEV") {
      await fs.copyFile(sourcePath, targetPath);
      await fs.unlink(sourcePath);
    } else {
      throw err;
    }
  }
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export function getQueueDir(status: QueueStatus): string {
  const paths = getPipelinePaths();
  switch (status) {
    case "inbox":
      return paths.inbox;
    case "processing":
      return paths.processing;
    case "completed":
      return paths.completed;
    case "failed":
      return paths.failed;
  }
}

export async function listJsonFiles(dir: string): Promise<string[]> {
  await fs.mkdir(dir, { recursive: true });
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json") && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .sort();
}

export async function listJobsInQueue(status: QueueStatus): Promise<JobRecord[]> {
  const dir = getQueueDir(status);
  const files = await listJsonFiles(dir);
  const jobs: JobRecord[] = [];

  for (const fileName of files) {
    const fullPath = path.join(dir, fileName);
    try {
      const raw = await readJsonFile<Record<string, unknown>>(fullPath);
      const parsed = JobRecordSchema.safeParse({
        ...raw,
        status,
        _fileName: fileName,
      });
      if (parsed.success) {
        jobs.push(parsed.data);
      } else {
        jobs.push({
          jobId:
            typeof raw.jobId === "string"
              ? raw.jobId
              : fileName.replace(/\.json$/i, ""),
          templateId:
            typeof raw.templateId === "string" ? raw.templateId : "unknown",
          createdAt:
            typeof raw.createdAt === "string"
              ? raw.createdAt
              : new Date().toISOString(),
          inputProps:
            raw.inputProps && typeof raw.inputProps === "object"
              ? (raw.inputProps as Record<string, unknown>)
              : {},
          youtube: {
            title:
              typeof (raw.youtube as { title?: unknown } | undefined)?.title === "string"
                ? ((raw.youtube as { title: string }).title)
                : fileName,
            description: "",
            tags: [],
            categoryId: "28",
            madeForKids: false,
            publishAt: null,
            thumbnailPath: null,
          },
          status,
          error:
            typeof raw.error === "string"
              ? raw.error
              : `Schema validation issue: ${parsed.error.issues[0]?.message ?? "invalid JSON"}`,
          _fileName: fileName,
        });
      }
    } catch (err) {
      jobs.push({
        jobId: fileName.replace(/\.json$/i, ""),
        templateId: "unknown",
        createdAt: new Date().toISOString(),
        inputProps: {},
        youtube: {
          title: fileName,
          description: "",
          tags: [],
          categoryId: "28",
          madeForKids: false,
          publishAt: null,
          thumbnailPath: null,
        },
        status,
        error: err instanceof Error ? err.message : "Failed to parse JSON",
        _fileName: fileName,
      });
    }
  }

  return jobs.sort((a, b) => {
    const tA = new Date(a.completedAt ?? a.failedAt ?? a.startedAt ?? a.createdAt).getTime();
    const tB = new Date(b.completedAt ?? b.failedAt ?? b.startedAt ?? b.createdAt).getTime();
    return tB - tA;
  });
}

export async function getQueueSnapshot() {
  await ensurePipelineDirs();
  const [inbox, processing, completed, failed] = await Promise.all([
    listJobsInQueue("inbox"),
    listJobsInQueue("processing"),
    listJobsInQueue("completed"),
    listJobsInQueue("failed"),
  ]);

  return {
    counts: {
      inbox: inbox.length,
      processing: processing.length,
      completed: completed.length,
      failed: failed.length,
      total: inbox.length + processing.length + completed.length + failed.length,
    },
    jobs: {
      inbox,
      processing,
      completed,
      failed,
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function readRegistry(): Promise<TemplateRegistry> {
  const paths = getPipelinePaths();
  await ensurePipelineDirs();
  if (!(await fileExists(paths.registryFile))) {
    const empty: TemplateRegistry = {
      version: 1,
      updatedAt: new Date().toISOString(),
      templates: [],
    };
    await writeJsonAtomic(paths.registryFile, empty);
    return empty;
  }
  const raw = await readJsonFile(paths.registryFile);
  return TemplateRegistrySchema.parse(raw);
}

export async function loadTemplateManifest(id: string): Promise<TemplateManifest | null> {
  const paths = getPipelinePaths();
  const registry = await readRegistry();
  const entry = registry.templates.find((t) => t.id === id);

  const candidates: string[] = [];
  if (entry) {
    candidates.push(
      path.isAbsolute(entry.manifestPath)
        ? entry.manifestPath
        : path.resolve(process.cwd(), entry.manifestPath),
    );
  }
  candidates.push(path.join(paths.customDir, `${id}.json`));
  candidates.push(path.join(paths.presetsDir, `${id}.json`));

  for (const candidate of candidates) {
    if (await fileExists(candidate)) {
      const raw = await readJsonFile(candidate);
      return TemplateManifestSchema.parse(raw);
    }
  }
  return null;
}

export async function listAllTemplates(): Promise<TemplateManifest[]> {
  await ensurePipelineDirs();
  const registry = await readRegistry();
  const seen = new Set<string>();
  const templates: TemplateManifest[] = [];

  for (const entry of registry.templates) {
    const manifest = await loadTemplateManifest(entry.id);
    if (manifest && !seen.has(manifest.id)) {
      seen.add(manifest.id);
      templates.push(manifest);
    }
  }

  // Fallback discovery if any JSON files exist in presets/ or custom/ not yet listed
  const paths = getPipelinePaths();
  for (const [dir, source] of [
    [paths.presetsDir, "preset"],
    [paths.customDir, "custom"],
  ] as const) {
    const files = await listJsonFiles(dir);
    for (const file of files) {
      try {
        const raw = await readJsonFile(path.join(dir, file));
        const parsed = TemplateManifestSchema.safeParse({
          ...(raw as Record<string, unknown>),
          source,
        });
        if (parsed.success && !seen.has(parsed.data.id)) {
          seen.add(parsed.data.id);
          templates.push(parsed.data);
        }
      } catch {
        // Skip invalid manifest files during listing.
      }
    }
  }

  return templates;
}

export async function saveCustomTemplate(manifestInput: TemplateManifest): Promise<{
  manifest: TemplateManifest;
  manifestPath: string;
}> {
  await ensurePipelineDirs();
  const paths = getPipelinePaths();
  const now = new Date().toISOString();

  const manifest = TemplateManifestSchema.parse({
    ...manifestInput,
    source: "custom",
    updatedAt: now,
    createdAt: manifestInput.createdAt ?? now,
  });

  const targetFile = path.join(paths.customDir, `${manifest.id}.json`);
  const relativeManifestPath = `./templates/custom/${manifest.id}.json`;

  await writeJsonAtomic(targetFile, manifest);

  const registry = await readRegistry();
  const nextEntry: RegistryEntry = {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description,
    category: manifest.category,
    source: "custom",
    layout: manifest.layout,
    aspectRatio: manifest.aspectRatio,
    width: manifest.width,
    height: manifest.height,
    fps: manifest.fps,
    durationInSeconds: manifest.durationInSeconds,
    manifestPath: relativeManifestPath,
    updatedAt: now,
  };

  const existingIndex = registry.templates.findIndex((t) => t.id === manifest.id);
  const nextTemplates = [...registry.templates];
  if (existingIndex >= 0) {
    nextTemplates[existingIndex] = nextEntry;
  } else {
    nextTemplates.push(nextEntry);
  }

  await writeJsonAtomic(paths.registryFile, {
    version: 1,
    updatedAt: now,
    templates: nextTemplates,
  } satisfies TemplateRegistry);

  return {
    manifest,
    manifestPath: relativeManifestPath,
  };
}
