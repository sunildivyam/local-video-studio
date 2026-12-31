import { getEnv, hasYouTubeCredentials } from "@/lib/env";
import { getQueueSnapshot, listAllTemplates } from "@/lib/fs-store";
import { QueueDashboard } from "@/components/queue-dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const env = getEnv();
  const [snapshot, templates] = await Promise.all([
    getQueueSnapshot(),
    listAllTemplates(),
  ]);

  return (
    <QueueDashboard
      initialQueue={{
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
      }}
      initialTemplates={templates}
    />
  );
}
