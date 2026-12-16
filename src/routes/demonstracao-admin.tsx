import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { IntegrationTabs } from "../components/integration-tabs";
import { Tabs, TabsList, TabsTrigger } from "../components/ui/tabs";
import { parseConfig, validate } from "../lib/integrations";
import { SITE } from "../lib/public-site";
export const Route = createFileRoute("/demonstracao-admin")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Demonstração | Felipe Solutions" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  beforeLoad: () => {
    if (typeof window !== "undefined" && location.origin === SITE) throw notFound();
  },
  component: Demo,
});
function Demo() {
  const [config, set] = useState(() => parseConfig(null, true));
  const [message, show] = useState("");
  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <p className="eyebrow">Felipe Solutions · Demonstração</p>
      <h1 className="my-2 text-3xl font-bold">Configurações do site</h1>
      <p className="text-sm text-muted-foreground">
        Teste os controles sem gravar alterações. Os dados voltam ao estado inicial ao recarregar.
      </p>
      <Tabs defaultValue="tags" className="mt-6">
        <TabsList className="h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="seo">SEO</TabsTrigger>
          <TabsTrigger value="tags">Integrações</TabsTrigger>
          <TabsTrigger value="events">Eventos e conversões</TabsTrigger>
          <TabsTrigger value="privacy">Privacidade e segurança</TabsTrigger>
        </TabsList>
        <IntegrationTabs
          config={config}
          change={(v) => {
            set(v);
            show("");
          }}
          demoMode
          contact={<p>WhatsApp · conexão simulada</p>}
          privacy={<p>Política de privacidade e termos · links de demonstração</p>}
        />
      </Tabs>
      <div className="sticky bottom-3 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background p-3 shadow-lg">
        <p role="status" className="text-sm">
          {message || "Apenas simulação"}
        </p>
        <button
          className="button-gold rounded-lg px-4 py-2 font-semibold"
          onClick={() => show(validate(config) || "Campos válidos. Nada foi enviado ou salvo.")}
        >
          Testar configuração
        </button>
      </div>
    </main>
  );
}
