import notifier from "node-notifier";
import { getEnv } from "@/lib/env";

export interface NotificationPayload {
  title: string;
  message: string;
  subtitle?: string;
}

export function sendDesktopNotification(payload: NotificationPayload): void {
  try {
    const env = getEnv();
    if (!env.PIPELINE_NOTIFICATIONS_ENABLED) {
      return;
    }

    notifier.notify(
      {
        title: `Local Video Studio — ${payload.title}`,
        message: payload.message,
        subtitle: payload.subtitle,
        sound: false,
        wait: false,
      },
      (err) => {
        if (err) {
          // Non-fatal in headless environments without a desktop notification daemon
          console.debug("[notify] Desktop notification skipped:", err.message);
        }
      },
    );
  } catch (err) {
    console.debug(
      "[notify] Desktop notification unavailable:",
      err instanceof Error ? err.message : String(err),
    );
  }
}
