export type AnalyticsEvent =
  | "cta_whatsapp_click"
  | "diagnostic_form_start"
  | "diagnostic_form_submit"
  | "diagnostic_form_success"
  | "diagnostic_form_error"
  | "thank_you_page_view"
  | "services_view"
  | "projects_view"
  | "scroll_75"
  | "linkedin_click";

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

const UTM_STORAGE_KEY = "fm_session_utms";
const UTM_PARAM_NAMES = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
] as const;

export function captureUtms(): void {
  if (typeof window === "undefined" || !allowed() || !readChoice()?.analytics) return;
  try {
    const params = new URLSearchParams(window.location.search);
    const existingRaw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    const current: Record<string, string> = existingRaw ? JSON.parse(existingRaw) : {};

    let changed = false;
    UTM_PARAM_NAMES.forEach((key) => {
      const val = params.get(key);
      if (val && val.trim()) {
        current[key] = val.trim().slice(0, 200);
        changed = true;
      }
    });

    if (changed) {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(current));
    }
  } catch {
    // sessionStorage unavailable or blocked by privacy modes
  }
}

export function getStoredUtms(): Record<string, string> {
  const result: Record<string, string> = {};
  if (!allowed() || !readChoice()?.analytics) return result;

  try {
    if (window.sessionStorage) {
      const stored = window.sessionStorage.getItem(UTM_STORAGE_KEY);
      if (stored) {
        Object.assign(result, JSON.parse(stored));
      }
    }
  } catch {
    // ignore
  }

  try {
    const params = new URLSearchParams(window.location.search);
    UTM_PARAM_NAMES.forEach((key) => {
      const val = params.get(key);
      if (val && val.trim()) {
        result[key] = val.trim().slice(0, 200);
      }
    });
  } catch {
    // ignore
  }

  return result;
}

export function trackEvent(event: AnalyticsEvent, detail: Record<string, unknown> = {}) {
  if (!allowed()) return;
  const choice = readChoice();
  if (!choice?.analytics && !choice?.marketing) return;
  window.dataLayer ??= [];
  window.dataLayer.push({
    event,
    ...(typeof detail["label"] === "string" ? { label: detail["label"].slice(0, 100) } : {}),
  });
}

export type Choice = { analytics: boolean; marketing: boolean };
export const consentKey = "fm_consent_v1";
export function readChoice(): Choice | null {
  try {
    const value = JSON.parse(localStorage.getItem(consentKey) || "null");
    return typeof value?.analytics === "boolean" && typeof value?.marketing === "boolean"
      ? { analytics: value.analytics, marketing: value.marketing }
      : null;
  } catch {
    return null;
  }
}
export function allowed() {
  return (
    typeof window !== "undefined" &&
    window.location.hostname === "www.felipe.solutions" &&
    /^\/(produtos-e-servicos|projetos|obrigado)?\/?$/.test(window.location.pathname) &&
    !/(access_token|refresh_token|code|token_hash)=/.test(location.search + location.hash)
  );
}
export function startTags(choice: Choice) {
  if (
    !allowed() ||
    (!choice.analytics && !choice.marketing) ||
    import.meta.env["VITE_ENABLE_GTM"] !== "true" ||
    document.getElementById("fm-gtm")
  )
    return;
  window.dataLayer ??= [];
  const granted = (ok: boolean) => (ok ? "granted" : "denied");
  function command(..._args: unknown[]) {
    window.dataLayer!.push(arguments as unknown as Record<string, unknown>);
  }
  command("consent", "default", {
    analytics_storage: granted(choice.analytics),
    ad_storage: granted(choice.marketing),
    ad_user_data: granted(choice.marketing),
    ad_personalization: granted(choice.marketing),
  });
  window.dataLayer.push({
    "gtm.start": Date.now(),
    event: "gtm.js",
    fm_analytics: choice.analytics,
    fm_marketing: choice.marketing,
  });
  const tag = document.createElement("script");
  tag.id = "fm-gtm";
  tag.async = true;
  tag.src = "https://www.googletagmanager.com/gtm.js?id=GTM-WV8R8B68";
  document.head.append(tag);
}
