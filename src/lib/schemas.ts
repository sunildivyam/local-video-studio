import { z } from "zod";

export const AspectRatioSchema = z.enum(["9:16", "16:9", "1:1"]);
export type AspectRatio = z.infer<typeof AspectRatioSchema>;

export const ASPECT_RATIO_DIMENSIONS: Record<
  AspectRatio,
  { width: number; height: number; label: string }
> = {
  "9:16": { width: 1080, height: 1920, label: "Vertical Short (1080×1920)" },
  "16:9": { width: 1920, height: 1080, label: "Widescreen (1920×1080)" },
  "1:1": { width: 1080, height: 1080, label: "Square (1080×1080)" },
};

export const FieldTypeSchema = z.enum([
  "text",
  "multiline",
  "color",
  "mediaUrl",
  "list",
]);
export type FieldType = z.infer<typeof FieldTypeSchema>;

export const TemplateFieldSchema = z.object({
  key: z
    .string()
    .min(1)
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "Use camelCase alphanumeric field keys"),
  label: z.string().min(1),
  type: FieldTypeSchema,
  required: z.boolean().default(true),
  placeholder: z.string().optional(),
  helperText: z.string().optional(),
  defaultValue: z.unknown().optional(),
});
export type TemplateField = z.infer<typeof TemplateFieldSchema>;

export const LayerAnimationSchema = z.enum([
  "fade-in",
  "slide-up",
  "zoom-pulse",
  "typewriter",
]);
export type LayerAnimation = z.infer<typeof LayerAnimationSchema>;

export const LayerKindSchema = z.enum([
  "text",
  "badge",
  "card",
  "media",
  "divider",
]);
export type LayerKind = z.infer<typeof LayerKindSchema>;

export const TemplateLayerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: LayerKindSchema.default("text"),
  fieldKey: z.string().optional(),
  staticText: z.string().optional(),
  animation: LayerAnimationSchema.default("slide-up"),
  startSecond: z.number().min(0).default(0),
  durationSecond: z.number().min(0.2).default(5),
  x: z.number().min(0).max(100).default(8),
  y: z.number().min(0).max(100).default(20),
  widthPercent: z.number().min(10).max(100).default(84),
  fontSize: z.number().min(14).max(180).default(56),
  fontWeight: z.enum(["400", "500", "600", "700", "800"]).default("700"),
  textAlign: z.enum(["left", "center", "right"]).default("left"),
  color: z.string().default("#f8fafc"),
  backgroundColor: z.string().default("transparent"),
  borderRadius: z.number().min(0).max(80).default(16),
  padding: z.number().min(0).max(80).default(0),
});
export type TemplateLayer = z.infer<typeof TemplateLayerSchema>;

export const TemplateThemeSchema = z.object({
  backgroundColor: z.string().default("#090b0f"),
  surfaceColor: z.string().default("#141820"),
  primaryColor: z.string().default("#f97316"),
  secondaryColor: z.string().default("#14b8a6"),
  textColor: z.string().default("#f4f6f8"),
  mutedColor: z.string().default("#98a2b3"),
});
export type TemplateTheme = z.infer<typeof TemplateThemeSchema>;

export const TemplateLayoutSchema = z.enum([
  "mini-explainer-ai",
  "silent-chart-stat",
  "systems-workflow",
  "code-tip-reel",
  "before-after-reveal",
  "pov-micro-story",
  "quick-fact-myth",
  "ambient-focus-loop",
  "countdown-top-3",
  "explainer-slide-16x9",
  "daily-rashifal-hindi",
  "custom-layers",
]);
export type TemplateLayout = z.infer<typeof TemplateLayoutSchema>;

export const TemplateManifestSchema = z.object({
  id: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use kebab-case ID (a-z, 0-9, hyphens)"),
  name: z.string().min(2).max(100),
  description: z.string().default(""),
  category: z.string().default("Custom"),
  source: z.enum(["preset", "custom"]).default("custom"),
  layout: TemplateLayoutSchema.default("custom-layers"),
  aspectRatio: AspectRatioSchema.default("9:16"),
  width: z.number().int().min(320).max(3840).default(1080),
  height: z.number().int().min(320).max(3840).default(1920),
  fps: z.number().int().min(15).max(60).default(30),
  durationInSeconds: z.number().min(3).max(300).default(20),
  theme: TemplateThemeSchema.default({
    backgroundColor: "#090b0f",
    surfaceColor: "#141820",
    primaryColor: "#f97316",
    secondaryColor: "#14b8a6",
    textColor: "#f4f6f8",
    mutedColor: "#98a2b3",
  }),
  beats: z
    .object({
      hookEndSeconds: z.number().min(0.5).default(2),
      coreEndSeconds: z.number().min(1).default(16),
    })
    .default({ hookEndSeconds: 2, coreEndSeconds: 16 }),
  fields: z.array(TemplateFieldSchema).min(1),
  layers: z.array(TemplateLayerSchema).default([]),
  defaultProps: z.record(z.string(), z.unknown()).default({}),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type TemplateManifest = z.infer<typeof TemplateManifestSchema>;

export const RegistryEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(""),
  category: z.string().default("General"),
  source: z.enum(["preset", "custom"]),
  layout: TemplateLayoutSchema,
  aspectRatio: AspectRatioSchema,
  width: z.number().int(),
  height: z.number().int(),
  fps: z.number().int(),
  durationInSeconds: z.number(),
  manifestPath: z.string().min(1),
  updatedAt: z.string().optional(),
});
export type RegistryEntry = z.infer<typeof RegistryEntrySchema>;

export const TemplateRegistrySchema = z.object({
  version: z.literal(1).default(1),
  updatedAt: z.string(),
  templates: z.array(RegistryEntrySchema),
});
export type TemplateRegistry = z.infer<typeof TemplateRegistrySchema>;

export const YouTubeMetadataSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(5000).default(""),
  tags: z.array(z.string().min(1)).default([]),
  categoryId: z.string().min(1).default("28"),
  madeForKids: z.boolean().default(false),
  publishAt: z.string().nullable().default(null),
  thumbnailPath: z.string().nullable().default(null),
});
export type YouTubeMetadata = z.infer<typeof YouTubeMetadataSchema>;

export const JobInputSchema = z.object({
  jobId: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/, "Job ID may only contain letters, numbers, _ and -"),
  templateId: z.string().min(2),
  createdAt: z.string().min(1),
  inputProps: z.record(z.string(), z.unknown()).default({}),
  youtube: YouTubeMetadataSchema,
});
export type JobInput = z.infer<typeof JobInputSchema>;

export const JobLogEntrySchema = z.object({
  timestamp: z.string(),
  stage: z.enum(["queue", "validate", "render", "upload", "notify", "complete", "error"]),
  message: z.string(),
});
export type JobLogEntry = z.infer<typeof JobLogEntrySchema>;

export const JobRecordSchema = JobInputSchema.extend({
  status: z
    .enum(["inbox", "processing", "completed", "failed"])
    .optional(),
  startedAt: z.string().optional(),
  completedAt: z.string().optional(),
  failedAt: z.string().optional(),
  outputVideoPath: z.string().nullable().optional(),
  youtubeVideoId: z.string().nullable().optional(),
  youtubeUrl: z.string().nullable().optional(),
  scheduledAt: z.string().nullable().optional(),
  error: z.string().nullable().optional(),
  stack: z.string().nullable().optional(),
  logs: z.array(JobLogEntrySchema).optional(),
  _fileName: z.string().optional(),
});
export type JobRecord = z.infer<typeof JobRecordSchema>;

export type QueueStatus = "inbox" | "processing" | "completed" | "failed";

/**
 * Dynamically builds a Zod schema from a TemplateManifest's fields[]
 * so both the Job Input Feed UI and the worker validate inputProps identically.
 */
export function buildInputPropsZodSchema(template: TemplateManifest) {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const field of template.fields) {
    let fieldSchema: z.ZodTypeAny;

    switch (field.type) {
      case "list":
        fieldSchema = z.union([
          z.array(z.string()),
          z.array(z.record(z.string(), z.unknown())),
        ]);
        if (field.required) {
          fieldSchema = z
            .union([
              z.array(z.string()).min(1, `${field.label} requires at least one item`),
              z
                .array(z.record(z.string(), z.unknown()))
                .min(1, `${field.label} requires at least one item`),
            ]);
        }
        break;
      case "color":
        fieldSchema = z
          .string()
          .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, `${field.label} must be a hex color`);
        if (!field.required) {
          fieldSchema = fieldSchema.optional().or(z.literal(""));
        }
        break;
      case "mediaUrl":
        fieldSchema = z.string().refine(
          (value) => {
            if (!value) return !field.required;
            return (
              value.startsWith("http://") ||
              value.startsWith("https://") ||
              value.startsWith("/") ||
              value.startsWith("./") ||
              value.startsWith("data:")
            );
          },
          { message: `${field.label} must be a valid URL or local path` },
        );
        if (!field.required) {
          fieldSchema = fieldSchema.optional();
        }
        break;
      case "multiline":
      case "text":
      default:
        fieldSchema = field.required
          ? z.string().min(1, `${field.label} is required`)
          : z.string().optional();
        break;
    }

    shape[field.key] = fieldSchema;
  }

  return z.object(shape).passthrough();
}

export function validateInputPropsForTemplate(
  template: TemplateManifest,
  inputProps: Record<string, unknown>,
) {
  const schema = buildInputPropsZodSchema(template);
  return schema.safeParse(inputProps);
}

export function getEffectiveInputProps(
  template: TemplateManifest,
  inputProps: Record<string, unknown> = {},
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...template.defaultProps };
  for (const field of template.fields) {
    if (inputProps[field.key] !== undefined && inputProps[field.key] !== "") {
      merged[field.key] = inputProps[field.key];
    } else if (merged[field.key] === undefined && field.defaultValue !== undefined) {
      merged[field.key] = field.defaultValue;
    }
  }
  for (const [k, v] of Object.entries(inputProps)) {
    if (v !== undefined) {
      merged[k] = v;
    }
  }
  return merged;
}
