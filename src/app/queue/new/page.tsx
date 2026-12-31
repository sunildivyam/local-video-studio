import { getEnv } from "@/lib/env";
import { listAllTemplates } from "@/lib/fs-store";
import { JobComposer } from "@/components/job-composer";

export const dynamic = "force-dynamic";

export default async function NewJobPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const env = getEnv();
  const [templates, params] = await Promise.all([
    listAllTemplates(),
    searchParams,
  ]);

  const now = new Date();
  const stamp = now.toISOString().slice(11, 19).replace(/:/g, "");
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  tomorrow.setMinutes(0, 0, 0);
  const initialPublishAt = tomorrow.toISOString().slice(0, 16);

  return (
    <JobComposer
      templates={templates}
      initialTemplateId={params.template}
      initialJobId={`job-${stamp}`}
      initialPublishAt={initialPublishAt}
      defaultCategoryId={env.YOUTUBE_DEFAULT_CATEGORY_ID}
      defaultMadeForKids={env.YOUTUBE_DEFAULT_MADE_FOR_KIDS}
    />
  );
}
