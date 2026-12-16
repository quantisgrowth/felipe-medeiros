import type { Config, Vendor, EventKey } from "./integrations";
type Queue = ((...args: unknown[]) => void) & {
  q?: unknown[][];
  queue?: unknown[][];
  callMethod?: (...args: unknown[]) => void;
  loaded?: boolean;
  version?: string;
  push?: Queue;
};
type PixelWindow = Window & {
  clarity?: Queue;
  lintrk?: Queue;
  _linkedin_data_partner_ids?: string[];
  _fbq?: Queue;
  ttq?: unknown[][] & { page?: () => void; track?: (name: string) => void };
  TiktokAnalyticsObject?: string;
};
function script(name: string, src: string) {
  if (document.getElementById("fm-" + name)) return;
  const el = document.createElement("script");
  el.async = true;
  el.id = "fm-" + name;
  el.src = src;
  document.head.append(el);
}
function queue() {
  const f: Queue = (...args) => {
    f.q!.push(args);
  };
  f.q = [];
  return f;
}
export function installDirect(c: Config, list: Vendor[]) {
  const w = window as PixelWindow;
  const ids = c.ids;
  const google = (["ga", "ads"] as const).filter((k) => list.includes(k));
  if (google.length) {
    w.dataLayer ??= [];
    w.gtag = function () {
      w.dataLayer!.push(arguments as unknown as Record<string, unknown>);
    };
    const ads = list.includes("ads") ? "granted" : "denied";
    w.gtag("consent", "default", {
      analytics_storage: list.includes("ga") ? "granted" : "denied",
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: ads,
    });
    w.gtag("js", new Date());
    for (const k of google) w.gtag("config", ids[k], { send_page_view: false });
    script("google", "https://www.googletagmanager.com/gtag/js?id=" + ids[google[0]!]);
  }
  if (list.includes("clarity")) {
    w.clarity ??= queue();
    w.clarity("consentv2", { analytics_Storage: "granted", ad_Storage: "denied" });
    script("clarity", "https://www.clarity.ms/tag/" + ids.clarity);
  }
  if (list.includes("meta")) {
    const f: Queue = (...args) => {
      if (f.callMethod) f.callMethod(...args);
      else f.queue!.push(args);
    };
    f.queue = [];
    f.loaded = true;
    f.version = "2.0";
    f.push = f;
    w.fbq = w._fbq = f;
    f("set", "autoConfig", false, ids.meta);
    f("init", ids.meta);
    script("meta", "https://connect.facebook.net/en_US/fbevents.js");
  }
  if (list.includes("linkedin")) {
    w._linkedin_data_partner_ids = [ids.linkedin];
    w.lintrk ??= queue();
    script("linkedin", "https://snap.licdn.com/li.lms-analytics/insight.min.js");
  }
  if (list.includes("tiktok")) {
    const q: NonNullable<PixelWindow["ttq"]> = [];
    w.TiktokAnalyticsObject = "ttq";
    w.ttq = q;
    q.page = () => q.push(["page"]);
    q.track = (name) => q.push(["track", name]);
    Object.assign(q, {
      _i: { [ids.tiktok]: [] },
      _t: { [ids.tiktok]: Date.now() },
      _o: { [ids.tiktok]: {} },
    });
    script(
      "tiktok",
      "https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" + ids.tiktok + "&lib=ttq",
    );
  }
}
export function sendDirect(c: Config, list: Vendor[], event: EventKey) {
  const w = window as PixelWindow;
  const page = event === "page_view",
    lead = event === "diagnostic_form_success";
  if (list.includes("ga"))
    w.gtag?.("event", lead ? "generate_lead" : event, {
      send_to: c.ids.ga,
      page_location: location.origin + location.pathname,
    });
  if (list.includes("ads") && page) w.gtag?.("event", "page_view", { send_to: c.ids.ads });
  if (list.includes("meta")) {
    if (page || lead) w.fbq?.("track", page ? "PageView" : "Lead");
    else w.fbq?.("trackCustom", event);
  }
  if (list.includes("tiktok")) {
    if (page) w.ttq?.page?.();
    else w.ttq?.track?.(lead ? "SubmitForm" : event);
  }
  if (list.includes("clarity")) w.clarity?.("event", event);
}
