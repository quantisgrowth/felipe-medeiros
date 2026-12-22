import { SITE } from "@/lib/public-site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  Bot,
  Calculator,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  MessageCircle,
  Play,
  Sparkles,
  Workflow,
  X,
} from "lucide-react";
import { Header, Footer, FloatingWhatsApp } from "@/components/landing-page";
import { Button } from "@/components/ui/button";
import { useSiteSettings } from "@/lib/site-settings-context";
import { getWhatsAppUrl } from "@/lib/site-settings";
import { trackEvent } from "@/lib/analytics";
import { ProjectContentRenderer } from "@/components/project-demos";
import {
  DEFAULT_PROJECTS,
  type Project,
} from "@/lib/projects";

const title = "Ferramentas de diagnóstico comercial | Felipe Medeiros";
const description =
  "Estime as perdas do seu funil de vendas e avalie a maturidade da sua operação comercial com duas ferramentas interativas.";
const canonical = `${SITE}/projetos`;

export const Route = createFileRoute("/projetos")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: canonical },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: canonical }],
  }),
  component: ProjectsPage,
});

// Demonstrações públicas independentes do catálogo de clientes.
const tools = DEFAULT_PROJECTS.filter(({id}) =>
  id === "calc-vazamento" || id === "matriz-maturidade"
);

export function ProjectsPage() {
  const settings = useSiteSettings();
  const [activeProject, setActiveProject] = useState<Project | null>(null);

  function getCategoryBadge(cat: Project["category"]) {
    switch (cat) {
      case "ia":
        return { label: "Agente de IA", icon: Bot, color: "text-purple-400 bg-purple-500/10 border-purple-500/30" };
      case "diagnostico":
        return { label: "Diagnóstico", icon: Calculator, color: "text-[#dfb743] bg-[#c59b27]/15 border-[#c59b27]/30" };
      case "playbook":
        return { label: "PDF / Guia", icon: FileText, color: "text-blue-400 bg-blue-500/10 border-blue-500/30" };
      case "crm":
        return { label: "Automação CRM", icon: Workflow, color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" };
      default:
        return { label: "Projeto", icon: Layers, color: "text-amber-400 bg-amber-500/10 border-amber-500/30" };
    }
  }

  return (
    <>
      <Header />
      <main className="min-h-screen bg-background">
        {/* Hero da Página de Projetos */}
        <section className="relative overflow-hidden bg-deep pb-16 pt-24 text-inverse sm:pt-32">
          <div className="editorial-grid pointer-events-none absolute inset-0 opacity-15" aria-hidden="true" />
          <div className="container-shell relative z-10">
            <span className="eyebrow block">Ferramentas interativas</span>
            <h1 className="page-title text-inverse">
              Onde sua equipe pode{" "}
              <em className="editorial-emphasis font-serif">recuperar vendas?</em>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-inverse-muted sm:text-lg sm:leading-8">
              Simule o impacto de respostas demoradas ou avalie como sua equipe acompanha as oportunidades. As estimativas dependem dos dados que você informar.
            </p>

          </div>
        </section>

        {/* Grid de Projetos */}
        <section className="section-space bg-surface">
          <div className="container-shell">
              <div className="grid gap-7 md:grid-cols-2">
                {tools.map((project) => {
                  const badge = getCategoryBadge(project.category);
                  const Icon = badge.icon;
                  const isPdf = project.contentType === "pdf";

                  return (
                    <article
                      key={project.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-xs transition-all hover:shadow-md"
                    >
                      {/* Top Banner / Cover */}
                      <div className="relative flex h-44 flex-col justify-between overflow-hidden bg-gradient-to-br from-deep via-primary to-primary p-5 text-inverse">
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${badge.color}`}
                          >
                            <Icon className="size-3.5" />
                            {badge.label}
                          </span>
                          {project.isFeatured && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-gold-light">
                              <Sparkles className="size-3.5" /> Destaque
                            </span>
                          )}
                        </div>

                        <div>
                          <p className="text-xs font-medium text-inverse-muted">
                            {isPdf ? "Documento Estratégico" : "Ferramenta Interativa"}
                          </p>
                          <h3 className="mt-1 line-clamp-2 text-lg font-bold text-inverse">
                            {project.title}
                          </h3>
                        </div>
                      </div>

                      {/* Card Content */}
                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                            {project.description}
                          </p>

                          {/* Tags */}
                          {project.tags.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-1.5">
                              {project.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Card Action Buttons */}
                        <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
                          <Button
                            onClick={() => {
                              setActiveProject(project);
                            }}
                            className="button-gold flex-1 gap-2 text-xs font-bold"
                          >
                            {isPdf ? (
                              <>
                                <Eye className="size-4" /> Ver / Baixar PDF
                              </>
                            ) : (
                              <>
                                <Play className="size-4" /> Testar Ferramenta
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
          </div>
        </section>

        {/* Modal Responsivo de Visualização do Projeto (PC e Mobile) */}
        {activeProject && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 md:p-6 animate-in fade-in duration-200"
            onClick={() => setActiveProject(null)}
          >
            <div
              className="relative flex flex-col w-full h-full sm:h-[90vh] sm:max-h-[920px] sm:max-w-6xl rounded-none sm:rounded-2xl bg-background border-0 sm:border sm:border-border shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-inverse/10 bg-primary px-4 sm:px-6 py-3.5 text-inverse shrink-0">
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gold-light">
                      {activeProject.contentType === "pdf" ? "Material em PDF" : "Demonstração Interativa"}
                    </span>
                    {activeProject.isFeatured && (
                      <span className="text-[10px] font-bold text-gold-light/90 hidden sm:inline-flex items-center gap-1">
                        • Destaque
                      </span>
                    )}
                  </div>
                  <h2 className="text-base sm:text-lg md:text-xl font-bold truncate text-inverse">
                    {activeProject.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(activeProject.fileUrl || activeProject.externalUrl) && (
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="text-inverse-muted hover:text-inverse hover:bg-inverse/10 text-xs hidden sm:inline-flex gap-1.5"
                    >
                      <a
                        href={activeProject.fileUrl || activeProject.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink className="size-3.5" /> Abrir em nova aba
                      </a>
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveProject(null)}
                    className="rounded-lg p-1.5 text-inverse-muted transition-colors hover:bg-inverse/10 hover:text-inverse cursor-pointer"
                    aria-label="Fechar"
                  >
                    <X className="size-6" />
                  </button>
                </div>
              </div>

              {/* Modal Body: Adaptável a PC e Mobile, sem aspecto quadrado fixo */}
              <div className="flex-1 min-h-0 overflow-y-auto bg-surface p-4 sm:p-6 flex flex-col">
                <ProjectContentRenderer
                  project={activeProject}
                  settings={settings}
                  onClose={() => setActiveProject(null)}
                />
              </div>

              {/* Modal Footer CTA */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-4 border-t border-border bg-background px-4 sm:px-6 py-3 shrink-0">
                <p className="text-xs text-muted-foreground text-center sm:text-left">
                  Quer estruturar uma solução personalizada como essa na sua empresa?
                </p>
                <Button asChild size="sm" className="button-gold shrink-0 text-xs font-bold gap-1.5">
                  <a
                    href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, "")}?text=${encodeURIComponent(
                      `Olá Felipe, estive olhando o projeto "${activeProject.title}" e gostaria de conversar.`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="size-3.5" /> Conversar no WhatsApp
                  </a>
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* CTA Final */}
        <section className="border-t border-inverse/10 bg-deep py-20 text-inverse">
          <div className="container-shell max-w-4xl text-center">
            <span className="eyebrow block">Próximo Passo</span>
            <h2 className="section-title text-inverse">
              Tem uma necessidade específica ou ideia de projeto?
            </h2>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-inverse-muted sm:text-lg">
              Desenvolvo diagnósticos personalizados, agentes de IA com regras de negócio e esteiras
              de automação desenhadas para a realidade da sua equipe comercial.
            </p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="button-gold">
                <a href="/#diagnostico">
                  Solicitar diagnóstico estratégico <ArrowRight className="size-4" />
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="button-outline-dark">
                <a
                  href={getWhatsAppUrl(settings)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackEvent("cta_whatsapp_click", { label: "projects_page_bottom" })}
                >
                  <MessageCircle className="size-4" /> Falar com Felipe no WhatsApp
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <FloatingWhatsApp />
    </>
  );
}

