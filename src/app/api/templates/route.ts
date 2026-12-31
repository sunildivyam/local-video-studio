import { NextResponse } from "next/server";
import { listAllTemplates, readRegistry, saveCustomTemplate } from "@/lib/fs-store";
import { ASPECT_RATIO_DIMENSIONS, TemplateManifestSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [templates, registry] = await Promise.all([
      listAllTemplates(),
      readRegistry(),
    ]);
    return NextResponse.json({
      templates,
      registry,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load templates" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const aspectRatio =
      body.aspectRatio === "16:9" || body.aspectRatio === "1:1" || body.aspectRatio === "9:16"
        ? body.aspectRatio
        : "9:16";
    const dims = ASPECT_RATIO_DIMENSIONS[aspectRatio];

    const parsed = TemplateManifestSchema.safeParse({
      ...body,
      source: "custom",
      layout: body.layout ?? "custom-layers",
      aspectRatio,
      width: typeof body.width === "number" ? body.width : dims.width,
      height: typeof body.height === "number" ? body.height : dims.height,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid template manifest",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const result = await saveCustomTemplate(parsed.data);
    return NextResponse.json(
      {
        template: result.manifest,
        manifestPath: result.manifestPath,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save custom template" },
      { status: 500 },
    );
  }
}
