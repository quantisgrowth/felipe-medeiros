import { useState, useEffect } from "react";
import { TabsContent } from "./ui/tabs";
import {
  permitted,
  vendors,
  keys,
  events,
  eventKeys,
  type Config,
  type Vendor,
} from "../lib/integrations";
import { getSupabaseClient } from "../lib/supabase";
import { createServerFn } from "@tanstack/react-start";
import { ExternalLink } from "lucide-react";
const serverStatus = createServerFn({ method: "GET" }).handler(async () => {
  const env = typeof process === "undefined" ? {} : process.env;
  return {
    crm: !!env["DATACRAZY_WEBHOOK_URL"],
    hook: !!env["LEAD_WEBHOOK_URL"],
    history: !!env["SUPABASE_SERVICE_ROLE_KEY"],
    turnstile: !!env["TURNSTILE_SECRET_KEY"] && !!import.meta.env["VITE_TURNSTILE_SITE_KEY"],
  };
});
type Delivery = {
  id: string;
  created_at: string;
  destination: string;
  status: string;
  http_status: number | null;
};
const box = "rounded-2xl border border-border bg-surface p-5 space-y-5";
const heading = "text-xl font-semibold tracking-tight";
const hint = "text-sm text-muted-foreground";
function Toggle({
  label,
  on,
  change,
}: {
  label: string;
  on: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
      <input
        className="size-4 accent-[#997134]"
        type="checkbox"
        checked={on}
        onChange={(e) => change(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function Connections() {
  const [state, setState] = useState<Awaited<ReturnType<typeof serverStatus>>>();
  const [rows, setRows] = useState<Delivery[]>([]);
  const [status, setStatus] = useState("Consultando…");
  const [failed, setFailed] = useState(false);
  async function load() {
    setStatus("Consultando…");
    try {
      const result = await serverStatus();
      setState(result);
      if (!result.history) {
        setStatus("Registro de entregas desativado neste ambiente.");
        return;
      }
      const { data, error } = await getSupabaseClient()
        .from("delivery_history")
        .select("id,created_at,destination,status,http_status")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      setRows(data);
      setStatus(data.length ? "Últimas 50 tentativas, no máximo." : "Sem tentativas registradas.");
    } catch {
      setStatus("Histórico indisponível. Confira a configuração do servidor e a migração.");
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <section className="space-y-4 border-t pt-5">
      <h3 className={heading}>Conexões comerciais</h3>
      <p className={hint}>
        Os destinos são configurados no servidor. A confirmação HTTP indica que o destino aceitou a
        solicitação. Confira a criação do negócio no CRM.
      </p>
      {(
        [
          ["DataCrazy", "crm"],
          ["Webhook", "hook"],
          ["Cloudflare Turnstile", "turnstile"],
        ] as const
      ).map(([label, k]) => (
        <div key={k} className="flex justify-between gap-3 text-sm">
          <strong>{label}</strong>
          <span>
            {!state
              ? "Sem verificação"
              : state[k]
                ? "Configurado no servidor"
                : "Configuração pendente"}
          </span>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">Histórico de entregas</h4>
        <button type="button" onClick={() => void load()} className="text-sm underline">
          Atualizar
        </button>
      </div>
      <Toggle label="Mostrar apenas falhas" on={failed} change={setFailed} />
      <p aria-live="polite" className={hint}>
        {status}
      </p>
      {rows
        .filter((r) => !failed || r.status === "failed")
        .map((r) => (
          <div className="flex flex-wrap justify-between gap-2 border-t pt-2 text-sm" key={r.id}>
            <time>{new Date(r.created_at).toLocaleString("pt-BR")}</time>
            <span>{r.destination}</span>
            <strong>
              {r.status === "accepted" ? "Aceito" : "Falha"} {r.http_status}
            </strong>
          </div>
        ))}
    </section>
  );
}
export function IntegrationTabs({
  config: c,
  change,
  privacy,
  contact,
  demoMode = false,
}: {
  demoMode?: boolean;
  config: Config;
  change: (c: Config) => void;
  privacy: React.ReactNode;
  contact: React.ReactNode;
}) {
  const set = (patch: Partial<Config>) => change({ ...c, ...patch });
  const [result, test] = useState<Partial<Record<Vendor, string>>>({});
  const [demo, simulate] = useState("");
  const [probe, setProbe] = useState<Vendor | null>(null);
  const advanced = c.mode === "gtm";
  return (
    <>
      <TabsContent value="seo" className={box}>
        <h2 className={heading}>Pesquisa e compartilhamento</h2>
        <p className={hint}>
          Título e descrição da página inicial. Deixe em branco para usar o conteúdo original.
        </p>
        {(
          [
            ["title", "Título", 80],
            ["description", "Descrição", 180],
            ["image", "Imagem social padrão (HTTPS)", 500],
          ] as const
        ).map(([k, label, n]) => (
          <label key={k} className="block space-y-2 text-sm">
            <span>
              {label} · {c[k].length}/{n}
            </span>
            <input
              className="form-control"
              value={c[k]}
              maxLength={n}
              onChange={(e) => set({ [k]: e.target.value })}
            />
          </label>
        ))}
        <div className="rounded-lg border bg-white p-4">
          <small>www.felipe.solutions</small>
          <p className="break-words text-lg text-blue-800">
            {c.title || "Felipe Medeiros | Vendas, CRM, IA e Automação Comercial"}
          </p>
          <p className="break-words text-sm">
            {c.description ||
              "Estruture sua operação comercial com CRM, WhatsApp, inteligência artificial e automações. Solicite um diagnóstico estratégico com Felipe Medeiros."}
          </p>
        </div>
        <a
          className="underline"
          href="https://search.google.com/search-console?resource_id=sc-domain%3Afelipe.solutions"
          target="_blank"
          rel="noreferrer"
        >
          Abrir Search Console
        </a>
      </TabsContent>
      <TabsContent value="tags" className={box}>
        <h2 className={heading}>Integrações</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["gtm", "direct"] as const).map((m) => (
            <label
              key={m}
              className={
                "cursor-pointer rounded-xl border p-4 " +
                (m === c.mode ? "border-[#aa8343] bg-[#aa8343]/10" : "")
              }
            >
              <input
                type="radio"
                name="mode"
                checked={c.mode === m}
                onChange={() => {
                  set({ mode: m, enabled: {} });
                  test({});
                }}
              />{" "}
              <strong>{m === "gtm" ? "Avançada · GTM" : "Simplificada · Direta"}</strong>
              <p className={hint}>
                {m === "gtm"
                  ? "Gerencie os disparos no contêiner."
                  : "Carregue cada ferramenta pelo site."}
              </p>
            </label>
          ))}
        </div>
        <p className={hint}>
          Trocar o modo desmarca as ativações e mantém os IDs. A validação local confere apenas o
          formato. Verifique o recebimento na plataforma.
        </p>
        {import.meta.env["VITE_ENABLE_GTM"] !== "true" && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
            Rastreadores bloqueados neste ambiente. Salvar não libera a coleta externa.
          </p>
        )}
        {keys.map((k) => {
          const [name, pattern, url] = vendors[k],
            active = advanced === (k === "gtm"),
            id = c.ids[k];
          return (
            <section key={k} className="space-y-3 border-t pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 font-semibold"
                >
                  {name}
                  <ExternalLink size={14} />
                </a>
                {active ? (
                  <Toggle
                    label="Ativar"
                    on={!!c.enabled[k]}
                    change={(v) => set({ enabled: { ...c.enabled, [k]: v } })}
                  />
                ) : (
                  <small className={hint}>Somente referência</small>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  className="form-control min-w-0 flex-1"
                  aria-label={name + " ID"}
                  value={id}
                  maxLength={50}
                  placeholder="ID público"
                  onChange={(e) => {
                    set({ ids: { ...c.ids, [k]: e.target.value.trim() } });
                    test({ ...result, [k]: "" });
                  }}
                />
                <button
                  className="rounded-lg border px-3 text-sm"
                  type="button"
                  onClick={() =>
                    test({ ...result, [k]: pattern.test(id) ? "Formato válido" : "Confira o ID" })
                  }
                >
                  Validar ID
                </button>
                <button
                  className="rounded-lg border px-3 text-sm"
                  type="button"
                  onClick={() => setProbe(probe === k ? null : k)}
                >
                  Testar regras
                </button>
              </div>
              <p role="status" className={hint}>
                {result[k] || (id ? "ID informado" : "Sem ID")}
              </p>
              {probe === k && (
                <div className="rounded-lg bg-muted p-3 text-sm">
                  <strong>Simulação local de consentimento</strong>
                  <p>Sem disparo externo. Considera as escolhas atuais com o servidor liberado.</p>
                  {(
                    [
                      ["Recusa", false, false],
                      ["Só análise", true, false],
                      ["Só marketing", false, true],
                      ["Ambos", true, true],
                    ] as const
                  ).map(([label, analytics, marketing]) => (
                    <div key={label} className="mt-1 flex justify-between">
                      <span>{label}</span>
                      <strong>
                        {permitted(c, { analytics, marketing }).includes(k)
                          ? "Permitido"
                          : "Bloqueado"}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
        <h3 className={heading}>WhatsApp</h3>
        {contact}
        {demoMode ? (
          <div className="rounded-xl border p-4 text-sm">
            DataCrazy, webhook e Turnstile · sem acesso ao servidor na demonstração. Nenhum lead
            real será consultado.
          </div>
        ) : (
          <Connections />
        )}
      </TabsContent>
      <TabsContent value="events" className={box}>
        <h2 className={heading}>Eventos e conversões</h2>
        <p className={hint}>
          Controle os eventos emitidos pelo site. No GTM, revise também os gatilhos automáticos. A
          simulação não envia dados.
        </p>
        {eventKeys.map((k) => (
          <div key={k} className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div>
              <Toggle
                label={events[k]}
                on={!!c.events[k]}
                change={(v) => {
                  set({ events: { ...c.events, [k]: v } });
                  simulate("");
                }}
              />
              <code className="text-xs text-muted-foreground">{k}</code>
            </div>
            <button
              className="text-sm underline"
              type="button"
              onClick={() =>
                simulate(
                  events[k] +
                    " · " +
                    (c.events[k] ? "Evento habilitado na configuração" : "Evento bloqueado"),
                )
              }
            >
              Simular
            </button>
          </div>
        ))}
        {demo && (
          <p role="status" className="sticky bottom-24 rounded-lg border bg-background p-3">
            {demo}
          </p>
        )}
      </TabsContent>
      <TabsContent value="privacy" className={box}>
        <h2 className={heading}>Privacidade e segurança</h2>
        <Toggle
          label="Exibir banner de cookies"
          on={c.banner}
          change={(banner) => set({ banner })}
        />
        <p className={hint}>
          Com o banner desligado, a coleta opcional fica bloqueada. O visitante pode recusar todas
          as categorias opcionais.
        </p>
        <label className="block">
          Mensagem do banner
          <textarea
            className="form-control mt-2 h-auto py-3"
            rows={4}
            maxLength={400}
            value={c.message}
            onChange={(e) => set({ message: e.target.value })}
          />
        </label>
        <Toggle
          label="Análise e gravações de sessão"
          on={c.analytics}
          change={(analytics) => set({ analytics })}
        />
        <Toggle
          label="Marketing e remarketing"
          on={c.marketing}
          change={(marketing) => set({ marketing })}
        />
        {privacy}
        <p className={hint}>
          Consulte o status do Turnstile em Integrações. As chaves privadas ficam no servidor.
        </p>
      </TabsContent>
    </>
  );
}
