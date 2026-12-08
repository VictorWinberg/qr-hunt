import { App } from "vue";
import * as Sentry from "@sentry/vue";
import { DEPLOYED_HOSTNAMES } from "@/constants";

const publicKey = "785c1ccde4314c398c91d4b78e9ae3ee";
const domain = "o1006021.ingest.sentry.io";
const projectId = "5966493";

export function initSentry(app: App): void {
  if (!import.meta.env.PROD) return;
  if (!DEPLOYED_HOSTNAMES.includes(location.hostname)) return;
  Sentry.init({
    app,
    dsn: `https://${publicKey}@${domain}/${projectId}`,
    beforeSend: (event, hint) => {
      if (hint) {
        console.error(hint.originalException || hint.syntheticException);
      }
      return event;
    },
    // Set tracesSampleRate to 1.0 to capture 100%
    // of transactions for performance monitoring.
    // We recommend adjusting this value in production
    tracesSampleRate: 0.2
  });
}
