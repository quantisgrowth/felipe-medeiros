export const vendors = {
  gtm: [
    "Google Tag Manager",
    /^GTM-[A-Z0-9]{4,20}$/,
    "https://tagmanager.google.com/",
    "GTM-WV8R8B68",
  ],
  ga: ["Google Analytics 4", /^G-[A-Z0-9]{5,20}$/, "https://analytics.google.com/", "G-L3ZFEEFT2N"],
  clarity: [
    "Microsoft Clarity",
    /^[a-z0-9]{5,25}$/,
    "https://clarity.microsoft.com/",
    "zu2dhwrv1u",
  ],
  meta: ["Meta Pixel", /^\d{8,20}$/, "https://eventsmanager.facebook.com/", "1097987166632347"],
  linkedin: [
    "LinkedIn Insight Tag",
    /^\d{4,15}$/,
    "https://www.linkedin.com/campaignmanager/",
    "11566529",
  ],
  ads: ["Google Ads", /^AW-\d{5,15}$/, "https://ads.google.com/", ""],
  tiktok: ["TikTok Pixel", /^[A-Z0-9]{15,32}$/, "https://ads.tiktok.com/", ""],
} as const;
export type Vendor = keyof typeof vendors;
export const keys = Object.keys(vendors) as Vendor[];
export const events = {
  page_view: "Visualização de página",
  cta_whatsapp_click: "Clique no WhatsApp",
  diagnostic_form_start: "Início do formulário",
  diagnostic_form_submit: "Tentativa de envio",
  diagnostic_form_success: "Formulário enviado com sucesso",
  diagnostic_form_error: "Erro no formulário",
  thank_you_page_view: "Página de agradecimento",
  services_view: "Serviços",
  projects_view: "Projetos",
  scroll_75: "Rolagem de 75%",
  linkedin_click: "Clique no LinkedIn",
  file_download: "Clique para baixar material",
};
export type EventKey = keyof typeof events;
export const eventKeys = Object.keys(events) as EventKey[];
export type Config = {
  mode: "gtm" | "direct";
  banner: boolean;
  analytics: boolean;
  marketing: boolean;
  message: string;
  title: string;
  description: string;
  image: string;
  ids: Record<Vendor, string>;
  enabled: Partial<Record<Vendor, boolean>>;
  events: Partial<Record<EventKey, boolean>>;
};
export function parseConfig(raw: unknown, seed = false): Config {
  const c = (raw ?? {}) as Partial<Config>;
  const text = (s: unknown, n: number) => (typeof s === "string" ? s.trim().slice(0, n) : "");
  const ids = {} as Config["ids"],
    enabled: Config["enabled"] = {},
    flags: Config["events"] = {};
  for (const k of keys) {
    const id = text(c.ids?.[k] ?? (seed ? vendors[k][3] : ""), 50);
    ids[k] = id;
    enabled[k] = c.enabled?.[k] === true && vendors[k][1].test(id);
  }
  for (const k of eventKeys) flags[k] = c.events?.[k] !== false;
  const image = text(c.image, 500);
  return {
    ids,
    enabled,
    events: flags,
    mode: c.mode === "direct" ? "direct" : "gtm",
    banner: c.banner !== false,
    analytics: c.analytics !== false,
    marketing: c.marketing !== false,
    message:
      text(c.message, 400) ||
      "Você decide se podemos medir visitas e personalizar anúncios. Altere sua escolha em Cookies.",
    title: text(c.title, 80),
    description: text(c.description, 180),
    image: /^https:\/\//.test(image) ? image : "",
  };
}
export function validate(c: Config) {
  for (const k of keys)
    if ((c.ids[k] || c.enabled[k]) && !vendors[k][1].test(c.ids[k]))
      return "Confira o identificador de " + vendors[k][0];
  if (c.image) {
    try {
      if (new URL(c.image).protocol !== "https:") throw Error();
    } catch {
      return "Informe uma imagem com URL HTTPS válida.";
    }
  }
  if (c.banner && !c.message.trim()) return "Informe a mensagem de cookies.";
  return "";
}
export function permitted(c: Config, choice: { analytics: boolean; marketing: boolean }) {
  const analytics = c.banner && c.analytics && choice.analytics,
    marketing = c.banner && c.marketing && choice.marketing;
  return keys.filter(
    (k) =>
      c.enabled[k] &&
      vendors[k][1].test(c.ids[k]) &&
      (c.mode === "gtm"
        ? k === "gtm" && (analytics || marketing)
        : k !== "gtm" && (["ga", "clarity"].includes(k) ? analytics : marketing)),
  );
}
