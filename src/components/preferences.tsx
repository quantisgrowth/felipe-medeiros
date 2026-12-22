import { useSiteSettings } from "../lib/site-settings-context";
import { parseConfig } from "../lib/integrations";
import { getSafeExternalUrl } from "../lib/site-settings";
import { useEffect, useState, useRef } from "react";
import {
  allowed,
  readChoice,
  consentKey,
  startTags,
  captureUtms,
  trackEvent,
  type Choice,
} from "../lib/analytics";
import { recordPageView } from "../lib/track-page-view";

const none = { analytics: false, marketing: false };
export function Preferences({ path }: { path: string }) {
  const settings = useSiteSettings();
  const c = parseConfig(settings.integrations);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [choice, setChoice] = useState(none);
  const [saved, setSaved] = useState<Choice | null>(null);
  const last = useRef("");
  const [error, setError] = useState(false);
  useEffect(() => {
    const value = readChoice();
    setSaved(value);
    setChoice(value ?? none);
    setOpen(!value);
    const sync = (ev: StorageEvent) => {
      if (ev.key === consentKey) location.reload();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!saved || !allowed() || !c.banner) return;
    startTags(
      { analytics: saved.analytics && c.analytics, marketing: saved.marketing && c.marketing },
      c,
    );
    if (last.current !== path) {
      last.current = path;
      trackEvent("page_view");
      if (saved.analytics && c.analytics && c.events.page_view) {
        captureUtms();
        const source = new URLSearchParams(location.search).get("utm_source") || "";
        let referrer = "";
        try {
          referrer = new URL(document.referrer).origin;
        } catch {
          /* direct */
        }
        void recordPageView({ data: { path, referrer, utmSource: source } }).catch(() => {});
      }
      if (path === "/obrigado") trackEvent("thank_you_page_view");
      if (path === "/projetos") trackEvent("projects_view");
      if (path === "/produtos-e-servicos") trackEvent("services_view");
    }
    const scroll = () => {
      if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight * 0.75) {
        trackEvent("scroll_75");
        window.removeEventListener("scroll", scroll);
      }
    };
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, [path, saved]);
  function save(next: Choice) {
    next = { analytics: c.analytics && next.analytics, marketing: c.marketing && next.marketing };
    try {
      localStorage.setItem(consentKey, JSON.stringify(next));
    } catch {
      setError(true);
      return;
    }
    if (!next.analytics) {
      try {
        sessionStorage.removeItem("fm_session_utms");
      } catch {
        /* storage disabled */
      }
    }
    setError(false);
    setChoice(next);
    setOpen(false);
    setSaved(next);
    if (saved && (saved.analytics !== next.analytics || saved.marketing !== next.marketing))
      location.reload();
  }
  if (path.startsWith("/demonstracao-admin") || !c.banner || (!c.analytics && !c.marketing))
    return null;
  if (path.startsWith("/manager-felipe")) return null;
  if (!open)
    return (
      <button
        className="fixed bottom-3 left-3 z-40 rounded-full border bg-white px-3 py-2 text-xs text-black shadow"
        onClick={() => setOpen(true)}
      >
        Cookies
      </button>
    );
  return (
    <aside
      aria-label="Preferências de cookies"
      className="fixed bottom-3 left-3 sm:left-auto sm:right-3 z-50 max-h-[80dvh] w-[min(26rem,calc(100vw-1.5rem))] overflow-auto rounded-2xl border bg-white p-4 text-sm leading-relaxed text-slate-900 shadow-xl"
    >
      <p className="mb-2">{c.message}</p>
      <button type="button" className="mr-4 font-semibold underline" aria-expanded={custom} onClick={() => setCustom(!custom)}>Personalizar cookies</button>
      <a
        className="underline"
        href={getSafeExternalUrl(settings.privacyUrl, "/privacidade.html")}
        target="_blank"
        rel="noreferrer"
      >
        Política de privacidade
      </a>
      <div hidden={!custom}><div className="my-3 grid gap-2">
        {(["analytics", "marketing"] as const)
          .filter((k) => c[k])
          .map((k) => (
            <label key={k} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={choice[k]}
                onChange={(e) => setChoice({ ...choice, [k]: e.target.checked })}
              />
              {k === "analytics"
                ? "Análise de uso e gravações de sessão"
                : "Marketing e remarketing"}
            </label>
          ))}
      </div></div>
      <div className="mt-3 flex flex-wrap gap-2">
        {["Recusar opcionais", "Aceitar todos", "Salvar escolhas"].slice(0,custom ? 3 : 2).map((label, i) => (
          <button
            key={label}
            className="rounded-lg border border-slate-500 px-2 py-2 text-xs hover:bg-slate-100"
            onClick={() =>
              save([none, { analytics: c.analytics, marketing: c.marketing }, choice][i] ?? none)
            }
          >
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert">
          Não foi possível salvar. O rastreamento opcional continua desativado se você ainda não
          consentiu.
        </p>
      )}
    </aside>
  );
}
