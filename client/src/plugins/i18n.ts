import { EVENT_TYPE } from "@/constants";
import { createI18n } from "vue-i18n";
import EventBus from "./event-bus";

type Messages = Record<string, Record<string, unknown>>;

function loadLocaleMessages(): Messages {
  const locales = import.meta.glob<{ default: Messages[string] }>(
    "../locales/*.json",
    { eager: true }
  );
  const messages: Messages = {};
  Object.keys(locales).forEach(key => {
    const matched = key.match(/([A-Za-z0-9-_]+)\.json$/i);
    if (matched) {
      messages[matched[1]] = locales[key].default;
    }
  });
  return messages;
}

export const i18nPlugin = createI18n({
  legacy: false,
  locale: navigator.language.split("-")[0],
  fallbackLocale: "en",
  warnHtmlMessage: false,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  messages: loadLocaleMessages() as any
});

// Global composer: `i18n.t(...)`, and `i18n.locale.value` for the locale.
const i18n = i18nPlugin.global;

EventBus.$on(EVENT_TYPE.AUTH_CHANGE, ({ isAuthenticated, locale }) => {
  if (isAuthenticated && locale) {
    i18n.locale.value = locale;
  }
});

export default i18n;
