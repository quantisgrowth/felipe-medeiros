import { parseConfig } from "../lib/integrations";
import type { SiteSettings } from "../lib/site-settings";
import { SITE } from "@/lib/public-site";
import { createFileRoute } from "@tanstack/react-router";
import { faqItems, LandingPage } from "@/components/landing-page";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: ({ matches }) => ({
    meta: (() => {
      const seo = parseConfig((matches[0]?.loaderData as SiteSettings | undefined)?.integrations);
      return [
        { title: seo.title || "Felipe Medeiros | Vendas, CRM, IA e Automação Comercial" },
        {
          name: "description",
          content:
            seo.description ||
            "Estruture sua operação comercial com CRM, WhatsApp, inteligência artificial e automações. Solicite um diagnóstico estratégico com Felipe Medeiros.",
        },
        {
          property: "og:title",
          content: seo.title || "Transforme sua operação comercial com estratégia, IA e automação",
        },
        {
          property: "og:description",
          content:
            seo.description ||
            "Diagnóstico, implementação de CRM, agentes de IA, automações e treinamento para empresas que querem vender com mais organização e controle.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: `${SITE}/` },
        { name: "twitter:card", content: "summary_large_image" },
      ];
    })(),
    links: [{ rel: "canonical", href: `${SITE}/` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Person",
          name: "Felipe Medeiros",
          url: SITE,
          knowsAbout: ["Vendas", "CRM", "Automação comercial"],
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqItems.map(([question, answer]) => ({
            "@type": "Question",
            name: question,
            acceptedAnswer: { "@type": "Answer", text: answer },
          })),
        }),
      },
    ],
  }),
  component: LandingPage,
});
