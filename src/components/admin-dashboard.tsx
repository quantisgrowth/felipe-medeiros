import {Connections,IntegrationTabs} from "./integration-tabs";
import {ChevronUp, ChevronDown, LayoutDashboard, Users, Send, FolderOpen, Images, ClipboardList, Search, Plug, Activity, ShieldCheck, UserPlus, KeyRound, ArrowRight} from "lucide-react";
import {parseConfig,validate} from "../lib/integrations";
import { DEFAULT_ROLES, DEFAULT_SEGMENTS, normalizeOptions } from "@/lib/form-options";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  Copy,
  ExternalLink,
  FileText,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PhotoCropDialog } from "@/components/photo-crop-dialog";
import type { CroppedImageVariants } from "@/lib/image-crop";
import { getSupabaseClient } from "@/lib/supabase";
import { settingsToRow, type SiteSettings, DEFAULT_SITE_SETTINGS } from "@/lib/site-settings";
import {
  checkProjectsTableExists,
  CREATE_PROJECTS_TABLE_SQL,
  deleteProject,
  fetchProjects,
  saveProject,
  uploadProjectFile,
  type Project,
  type ProjectContentType,
} from "@/lib/projects";

type LoadState = "unavailable" | "checking" | "ready" | "unauthenticated";

const navigation = [
  ["Visão geral", [
    ["metricas", "Dashboard", LayoutDashboard],
    ["leads", "Leads", Users],
    ["crm", "Entregas do CRM", Send],
  ]],
  ["Site", [
    ["conteudo", "Conteúdo", FileText],
    ["projetos", "Projetos e materiais", FolderOpen],
    ["fotos", "Fotos", Images],
    ["formulario", "Formulário", ClipboardList],
  ]],
  ["Marketing", [
    ["seo", "SEO", Search],
    ["tags", "Integrações", Plug],
    ["events", "Eventos e conversões", Activity],
  ]],
  ["Configurações", [
    ["privacy", "Privacidade e segurança", ShieldCheck],
    ["equipe", "Equipe", UserPlus],
    ["seguranca", "Senha", KeyRound],
  ]],
] as const;
const sections = navigation.flatMap<readonly [string,string,typeof FileText]>(([,items]) => items);
const editable = new Set(["conteudo","fotos","formulario","seo","tags","events","privacy"]);

export function AdminDashboard() {
  const [section,setSection] = useState("metricas");
  const titleRef = useRef<HTMLHeadingElement>(null);
  function openSection(next:string) {
    setSection(next);
    requestAnimationFrame(()=>{titleRef.current?.focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"});});
  }
  const navigate = useNavigate();
  const supabase = getSupabaseClient();
  const [loadState, setLoadState] = useState<LoadState>("checking");
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [config,setConfig]=useState(()=>parseConfig(null,true));
  const [saving, setSaving] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");

  useEffect(() => {
    const active = true;

    async function bootstrap() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!active) return;

      if (!sessionData.session) {
        setLoadState("unauthenticated");
        navigate({ to: "/manager-felipe/login" });
        return;
      }

      setUserEmail(sessionData.session.user.email ?? "");

      // Login alone is not admin authorization. The allowlist is enforced again by RLS.
      const { data: membership, error: membershipError } = await supabase
        .from("site_admins")
        .select("user_id")
        .eq("user_id", sessionData.session.user.id)
        .maybeSingle();

      if (membershipError || !membership) {
        await supabase.auth.signOut();
        setLoadState("unauthenticated");
        toast.error("Esta conta não tem permissão para acessar o painel administrativo.");
        navigate({ to: "/manager-felipe/login" });
        return;
      }

      const { data, error } = await supabase
        .from("site_settings")
        .select("whatsapp_number,whatsapp_message,email,linkedin_url,privacy_url,terms_url,ga_measurement_id,meta_pixel_id,footer_tagline,hero_photo_url,about_photo_url,form_roles,form_segments,integrations")
        .eq("id", true)
        .maybeSingle();

      if (!active) return;

      if (error || !data) {
        toast.error("Não foi possível carregar as configurações. Verifique a migração de integrações.");
        setLoadState("unavailable");return;
      } else {
        const initial=parseConfig(data.integrations,true);
        if(!data.integrations){
          if(data.ga_measurement_id)initial.ids.ga=data.ga_measurement_id;
          if(data.meta_pixel_id)initial.ids.meta=data.meta_pixel_id;
        }
        setConfig(initial);
        setSettings({
          whatsappNumber: data.whatsapp_number,
          whatsappMessage: data.whatsapp_message,
          email: data.email,
          linkedinUrl: data.linkedin_url,
          privacyUrl: data.privacy_url,
          termsUrl: data.terms_url,
          gaMeasurementId: data.ga_measurement_id,
          metaPixelId: data.meta_pixel_id,
          customHeadScripts: "",
          footerTagline: data.footer_tagline,
          heroPhotoUrl: data.hero_photo_url,
          aboutPhotoUrl: data.about_photo_url,
          leadWebhookUrl: "",
          notificationEmail: "",
          formRoles: normalizeOptions(data.form_roles, DEFAULT_ROLES),
          formSegments: normalizeOptions(data.form_segments, DEFAULT_SEGMENTS),
        });
      }
      setLoadState("ready");
    }

    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue=validate(config);
    if(issue){toast.error(issue);return}
    if([settings.privacyUrl,settings.termsUrl].some(link=>link&&!/^https:\/\//i.test(link))){toast.error("Confira os links HTTPS em Privacidade.");return}
    if (
      ![settings.formRoles, settings.formSegments].every((options) =>
        options.length > 0 && options.every((_,i)=>!optionError(options,i)),
      )
    ) {
      openSection("formulario"); toast.error("Revise as opções vazias ou repetidas antes de salvar.");
      return;
    }
    setSaving(true);
    const { error,data:updated } = await supabase
      .from("site_settings")
      .update((({ custom_head_scripts, lead_webhook_url, notification_email, ...publicSettings }) => ({...publicSettings,integrations:parseConfig(config)}))(settingsToRow(settings)))
      .eq("id", true).select("integrations").single();
    setSaving(false);

    if (error||!updated) {
      toast.error("Não foi possível salvar", { description: error?.message??"Confira suas permissões." });
      return;
    }
    toast.success("Configurações salvas. Recarregue o site para conferir.");
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate({ to: "/manager-felipe/login" });
  }

  function update<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  if(loadState==="unavailable")return <main className="p-8">Configurações indisponíveis. Confira as permissões e a migração de integrações antes de editar.</main>;
  if (loadState !== "ready") {
    return (
      <main className="grid min-h-screen place-items-center bg-background">
        <p className="text-muted-foreground">Carregando…</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f6f8] text-slate-900">
      <Tabs value={section} onValueChange={openSection} orientation="vertical" activationMode="manual" className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="bg-[#0b2034] text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
          <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4 lg:py-6">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#ccad7b]/50 font-serif text-lg text-[#e1c28c]">FM</span>
            <div><p className="font-semibold">Felipe Medeiros</p><p className="text-[10px] tracking-[.18em] uppercase text-[#d3b681]">Administração</p></div>
            <button type="button" onClick={handleSignOut} className="ml-auto p-2 lg:hidden" aria-label="Sair"><LogOut className="size-5"/></button>
          </div>
          <div className="px-4 pb-4 lg:hidden">
            <select aria-label="Módulo do painel" className="w-full rounded-lg border border-white/20 bg-[#162f48] p-3 text-base" value={section} onChange={e=>openSection(e.target.value)}>
            {navigation.map(([group,items])=><optgroup key={group} label={group}>{items.map(([key,label])=><option key={key} value={key}>{label}</option>)}</optgroup>)}
            </select>
          </div>
          <TabsList aria-label="Módulos do painel" className="hidden h-auto w-full flex-col items-stretch justify-start gap-1 rounded-none bg-transparent px-3 pb-6 lg:flex">
            {navigation.map(([group,items])=><div key={group} role="presentation">
              <p className="mb-2 mt-5 px-3 text-[10px] font-bold uppercase tracking-[.17em] text-[#cbb28a]">{group}</p>
              {items.map(([key,label,Icon])=><TabsTrigger key={key} value={key} className="my-0.5 flex w-full justify-start gap-3 rounded-lg px-3 py-2.5 text-slate-200 hover:bg-white/10 data-[state=active]:bg-[#e2c697] data-[state=active]:text-[#0b2034]">
                <Icon className="size-4 shrink-0"/>{label}
              </TabsTrigger>)}
            </div>)}
          </TabsList>
          <div className="mt-auto hidden border-t border-white/10 p-5 lg:block">
            <p className="truncate text-xs text-slate-300">{userEmail}</p>
            <button type="button" onClick={handleSignOut} className="mt-3 flex items-center gap-2 text-sm hover:underline"><LogOut className="size-4"/> Sair</button>
          </div>
        </aside>
        <div className="mx-auto w-full min-w-0 max-w-7xl px-4 pb-12 sm:px-7 xl:px-10">
          <header className="flex flex-wrap items-center justify-between gap-3 py-6 sm:py-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{navigation.find(([,items])=>items.some(([key])=>key===section))?.[0]}</p>
              <h1 ref={titleRef} tabIndex={-1} className="mt-1 text-2xl font-bold tracking-tight outline-none sm:text-3xl">{sections.find(([key])=>key===section)?.[1]}</h1>
            </div>
            <Button variant="outline" asChild><a href="/" target="_blank" rel="noreferrer">Ver site <ExternalLink className="size-4"/></a></Button>
          </header>
          <div className="[&_[role=tabpanel]]:min-w-0 [&_[role=tabpanel]]:rounded-2xl [&_[role=tabpanel]]:border-slate-200 [&_[role=tabpanel]]:bg-white [&_[role=tabpanel]]:shadow-sm max-sm:[&_[role=tabpanel]]:p-4">
          <TabsContent value="crm" className="border p-6"><Connections /></TabsContent>
          <form onSubmit={handleSave}>
            <TabsContent
              value="conteudo"
              className="space-y-6 rounded-lg border border-border bg-surface p-6"
            >
              <Field label="E-mail de contato">
                <input
                  type="email"
                  className="form-control"
                  value={settings.email}
                  onChange={(e) => update("email", e.target.value)}
                />
              </Field>
              <Field label="Frase do rodapé">
                <input
                  className="form-control"
                  value={settings.footerTagline}
                  onChange={(e) => update("footerTagline", e.target.value)}
                />
              </Field>
              <Field label="Link do LinkedIn">
                <input
                  className="form-control"
                  value={settings.linkedinUrl}
                  onChange={(e) => update("linkedinUrl", e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                />
              </Field>
              </TabsContent>

            <TabsContent
              value="formulario"
              className="space-y-6 rounded-lg border border-border bg-surface p-6"
            >
              <h2 className="text-xl font-bold">Opções do formulário de diagnóstico</h2>
              <p className="text-sm text-muted-foreground">
                Edite cada opção e use as setas para definir a ordem. Confira a prévia antes de clicar em “Salvar alterações”.
              </p>
              <div className="grid items-start gap-5 xl:grid-cols-2">
                <OptionList title="Cargos" noun="cargo" items={settings.formRoles} change={v=>update("formRoles",v)}/>
                <OptionList title="Segmentos" noun="segmento" items={settings.formSegments} change={v=>update("formSegments",v)}/>
              </div>
            </TabsContent>

            <TabsContent
              value="fotos"
              className="space-y-6 rounded-lg border border-border bg-surface p-6"
            >
              <PhotoField
                label="Foto de destaque (topo da página)"
                value={settings.heroPhotoUrl}
                onUploaded={(url) => update("heroPhotoUrl", url)}
                aspect={4 / 5}
                maxDimension={1200}
                smallDimension={600}
                recommendedDimensions="1600×2000px (retrato, proporção 4:5)"
                maxSourceMB={15}
              />
              <PhotoField
                label="Foto da seção 'Sobre'"
                value={settings.aboutPhotoUrl}
                onUploaded={(url) => update("aboutPhotoUrl", url)}
                aspect={1}
                maxDimension={480}
                smallDimension={256}
                recommendedDimensions="1200×1200px (quadrada)"
                maxSourceMB={10}
                circular
              />
            </TabsContent>

            <IntegrationTabs config={config} change={setConfig} contact={<> <Field label="Número do WhatsApp (com DDI e DDD, só números)">
                <input
                  className="form-control"
                  value={settings.whatsappNumber}
                  onChange={(e) => update("whatsappNumber", e.target.value)}
                  placeholder="5515981103345"
                />
              </Field>
              <Field label="Mensagem inicial do WhatsApp">
                <textarea
                  className="form-control h-auto resize-y py-3"
                  rows={3}
                  value={settings.whatsappMessage}
                  onChange={(e) => update("whatsappMessage", e.target.value)}
                />
              </Field>
              </>} privacy={<> <Field label="Link da Política de Privacidade">
                <input
                  className="form-control"
                  value={settings.privacyUrl}
                  onChange={(e) => update("privacyUrl", e.target.value)}
                  placeholder="https://..."
                />
              </Field>
              <Field label="Link dos Termos de Uso">
                <input
                  className="form-control"
                  value={settings.termsUrl}
                  onChange={(e) => update("termsUrl", e.target.value)}
                  placeholder="https://..."
                />
              </Field>
            </>}/>
            {editable.has(section) && (
            <div className="sticky bottom-4 mt-6 flex justify-end">
              <Button type="submit" size="lg" className="button-gold shadow-lg" disabled={saving}>
                {saving ? "Salvando…" : "Salvar alterações"}
              </Button>
            </div>
            )}
          </form>

          <TabsContent value="projetos" className="rounded-lg border border-border bg-surface p-6">
            <ProjectsManager />
          </TabsContent>

          <TabsContent value="leads" className="rounded-lg border border-border bg-surface p-6">
            <LeadsList />
          </TabsContent>

          <TabsContent value="metricas" className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {(["leads","crm"] as const).map(key=>{
                const Icon=key==="leads"?Users:Send;
                return <button type="button" key={key} onClick={()=>openSection(key)} className="flex items-center gap-4 rounded-xl bg-[#102a43] p-5 text-left text-white hover:bg-[#193b5a]">
                  <Icon className="size-5 shrink-0 text-[#e2c697]"/>
                  <span><strong className="block">{key==="leads"?"Solicitações recebidas":"Entregas do CRM"}</strong><span className="text-sm text-slate-300">{key==="leads"?"Consultar leads e notificações":"Verificar o webhook e as falhas"}</span></span>
                  <ArrowRight className="ml-auto size-4 shrink-0"/>
                </button>
              })}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><PageViewMetrics /></div>
          </TabsContent>

          <TabsContent value="equipe" className="rounded-lg border border-border bg-surface p-6">
            <InviteTeammate />
          </TabsContent>

          <TabsContent value="seguranca" className="rounded-lg border border-border bg-surface p-6">
            <ChangePassword />
          </TabsContent>
          </div>
        </div>
      </Tabs>
    </main>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label className="text-foreground">{label}</Label>
      <div className="mt-1.5">{children}</div>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function PhotoField({
  label,
  value,
  onUploaded,
  aspect,
  maxDimension,
  smallDimension,
  recommendedDimensions,
  maxSourceMB,
  circular = false,
}: {
  label: string;
  value: string;
  onUploaded: (url: string) => void;
  aspect: number;
  maxDimension: number;
  smallDimension: number;
  recommendedDimensions: string;
  maxSourceMB: number;
  circular?: boolean;
}) {
  const supabase = getSupabaseClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingImageSrc, setPendingImageSrc] = useState<string | null>(null);

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > maxSourceMB * 1024 * 1024) {
      toast.error(`A imagem original precisa ter até ${maxSourceMB}MB.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setPendingImageSrc(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function handleCropConfirm({ large, small }: CroppedImageVariants) {
    setPendingImageSrc(null);
    setUploading(true);

    const imageId = crypto.randomUUID();
    const largePath = `${imageId}-large.webp`;
    const smallPath = `${imageId}-small.webp`;
    const [largeUpload, smallUpload] = await Promise.all([
      supabase.storage.from("site-photos").upload(largePath, large, {
        upsert: false,
        cacheControl: "31536000",
        contentType: "image/webp",
      }),
      supabase.storage.from("site-photos").upload(smallPath, small, {
        upsert: false,
        cacheControl: "31536000",
        contentType: "image/webp",
      }),
    ]);
    setUploading(false);

    const uploadError = largeUpload.error ?? smallUpload.error;
    if (uploadError) {
      toast.error("Não foi possível enviar a foto", { description: uploadError.message });
      return;
    }

    const { data } = supabase.storage.from("site-photos").getPublicUrl(largePath);
    onUploaded(data.publicUrl);
    toast.success('Foto enviada! Clique em "Salvar alterações" para publicar.');
  }

  return (
    <div>
      <Label className="text-foreground">{label}</Label>
      <div className="mt-2 flex items-center gap-4">
        {value ? (
          <img
            src={value}
            alt=""
            className={`size-20 border border-border object-cover ${circular ? "rounded-full" : "rounded-lg"}`}
          />
        ) : (
          <div className="grid size-20 place-items-center rounded-lg border border-dashed border-border text-muted-foreground">
            <UploadCloud className="size-6" />
          </div>
        )}
        <div>
          <Button
            type="button"
            variant="outline"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? "Enviando…" : "Trocar foto"}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFile}
          />
        </div>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Ideal: {recommendedDimensions}. Envie o arquivo original em até {maxSourceMB}MB — depois de
        recortar, nós otimizamos automaticamente o tamanho pra não pesar o carregamento do site.
      </p>

      {pendingImageSrc && (
        <PhotoCropDialog
          imageSrc={pendingImageSrc}
          aspect={aspect}
          maxDimension={maxDimension}
          smallDimension={smallDimension}
          onCancel={() => setPendingImageSrc(null)}
          onConfirm={handleCropConfirm}
        />
      )}
    </div>
  );
}

type Lead = {
  id: string;
  created_at: string;
  name: string;
  company: string;
  role: string;
  whatsapp: string;
  email: string;
  segment: string;
  monthly_leads: string;
  team_size: string;
  main_challenge: string;
  tools?: string[];
  source: string;
};

function LeadsList() {
  const supabase = getSupabaseClient();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [notificationEmail, setNotificationEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadNotificationEmail() {
      const { data, error } = await supabase
        .from("site_settings_private")
        .select("notification_email")
        .eq("id", true)
        .maybeSingle();
      if (active && error) {
        toast.error("Não foi possível carregar o e-mail de notificação.", {
          description: error.message,
        });
      }
      if (active && data) setNotificationEmail(data.notification_email);
    }
    loadNotificationEmail();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSaveEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingEmail(true);
    const { data: sessionData } = await supabase.auth.getSession();
    const { error } = await supabase
      .from("site_settings_private")
      .update({
        notification_email: notificationEmail.trim(),
        updated_at: new Date().toISOString(),
        updated_by: sessionData.session?.user.id ?? null,
      })
      .eq("id", true);
    setSavingEmail(false);

    if (error) {
      toast.error("Não foi possível salvar", { description: error.message });
      return;
    }
    toast.success(
      notificationEmail
        ? "Pronto! Você vai receber um e-mail a cada nova solicitação."
        : "Notificação por e-mail desativada.",
    );
  }

  useEffect(() => {
    let active = true;
    async function load() {
      const { data, error } = await supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (!active) return;
      if (error) {
        toast.error("Não foi possível carregar os leads.", { description: error.message });
        setLeads([]);
        return;
      }
      setLeads(data ?? []);
    }
    load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (leads === null) {
    return (
      <div>
        <NotificationEmailForm
          value={notificationEmail}
          onChange={setNotificationEmail}
          onSubmit={handleSaveEmail}
          saving={savingEmail}
        />
        <p className="mt-6 text-sm text-muted-foreground">Carregando…</p>
      </div>
    );
  }

  return (
    <div>
      <NotificationEmailForm
        value={notificationEmail}
        onChange={setNotificationEmail}
        onSubmit={handleSaveEmail}
        saving={savingEmail}
      />

      {leads.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          Nenhuma solicitação recebida ainda. Assim que alguém preencher o formulário do site, vai
          aparecer aqui.
        </p>
      ) : (
        <div className="mt-8">
          <h2 className="text-lg font-bold text-foreground">Solicitações recebidas</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {leads.length} {leads.length === 1 ? "solicitação" : "solicitações"} — clique em uma
            linha pra ver os detalhes.
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-4">Data</th>
                  <th className="py-2 pr-4">Nome</th>
                  <th className="py-2 pr-4">Empresa</th>
                  <th className="py-2 pr-4">WhatsApp</th>
                  <th className="py-2 pr-4">E-mail</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => setSelected(lead)}
                    className="cursor-pointer border-b border-border/60 hover:bg-muted/40"
                  >
                    <td className="py-2 pr-4 whitespace-nowrap text-muted-foreground">
                      {new Date(lead.created_at).toLocaleString("pt-BR")}
                    </td>
                    <td className="py-2 pr-4 font-medium text-foreground">{lead.name}</td>
                    <td className="py-2 pr-4">{lead.company}</td>
                    <td className="py-2 pr-4">{lead.whatsapp}</td>
                    <td className="py-2 pr-4">{lead.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selected?.name}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-2 text-sm">
              <DetailRow label="Empresa" value={selected.company} />
              <DetailRow label="Cargo" value={selected.role} />
              <DetailRow label="WhatsApp" value={selected.whatsapp} />
              <DetailRow label="E-mail" value={selected.email} />
              <DetailRow label="Segmento" value={selected.segment} />
              <DetailRow label="Volume de leads" value={selected.monthly_leads} />
              <DetailRow label="Tamanho da equipe" value={selected.team_size} />
              <DetailRow label="Origem" value={selected.source} />
              <DetailRow
                label="Ferramentas atuais"
                value={selected.tools?.join(", ") || "Nenhuma informada"}
              />
              <div>
                <p className="font-semibold text-foreground">Principal desafio</p>
                <p className="mt-1 text-muted-foreground">{selected.main_challenge}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NotificationEmailForm({
  value,
  onChange,
  onSubmit,
  saving,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  saving: boolean;
}) {
  return (
    <form onSubmit={onSubmit} className="max-w-md border-b border-border pb-6">
      <h2 className="text-lg font-bold text-foreground">Receber por e-mail</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Toda vez que alguém enviar o formulário do site, avisamos nesse e-mail. Deixe em branco pra
        desativar.
      </p>
      <div className="mt-4 flex gap-3">
        <input
          type="email"
          className="form-control"
          placeholder="seu@email.com"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <Button type="submit" disabled={saving} className="shrink-0">
          {saving ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

type PageViewStats = {
  total_views: number;
  unique_visitors: number;
  views_today: number;
  unique_today: number;
  by_device: Array<{ device_type: string; views: number; unique_visitors: number }>;
  by_source: Array<{ source: string; views: number; unique_visitors: number }>;
  daily: Array<{ day: string; views: number; unique_visitors: number }>;
};

const DEVICE_LABELS: Record<string, string> = {
  desktop: "Computador",
  mobile: "Celular",
  tablet: "Tablet",
};

function isoDateDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

function PageViewMetrics() {
  const supabase = getSupabaseClient();
  const [leadCount,setLeadCount]=useState<number|null|undefined>();
  const [stats, setStats] = useState<PageViewStats | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(isoDateDaysAgo(29));
  const [endDate, setEndDate] = useState(isoDateDaysAgo(0));

  useEffect(() => {
    let active = true;
    async function load() {
      setStats(null);
      setErrorMessage(null);
      setLeadCount(undefined);
      if(!startDate || !endDate || startDate>endDate){setErrorMessage("Selecione um período válido.");return;}
      const until = new Date(endDate+"T00:00:00Z");
      until.setUTCDate(until.getUTCDate()+1);
      void supabase.from("leads").select("created_at",{count:"exact",head:true})
        .gte("created_at",startDate+"T00:00:00Z").lt("created_at",until.toISOString())
        .then(({count,error})=>{if(active)setLeadCount(error?null:count);});
      const { data, error } = await supabase.rpc("get_page_view_stats", {
        p_start: `${startDate}T00:00:00Z`,
        p_end: `${endDate}T23:59:59Z`,
      });
      if (!active) return;
      if (error) {
        setErrorMessage(error.message);
        return;
      }
      setStats(data as PageViewStats);
    }
    load();
    return () => {
      active = false;
    };
  }, [supabase, startDate, endDate]);

  function setRange(days: number) {
    setStartDate(isoDateDaysAgo(days-1));
    setEndDate(isoDateDaysAgo(0));
  }

  return (
    <div>
      <h2 className="text-lg font-bold text-foreground">Desempenho do site</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Período em UTC. Impressões = quantas vezes o site foi aberto. Visitantes únicos = quantos IPs diferentes
        entraram (contamos por um hash do IP, não guardamos o IP em texto puro).
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor="metrics-start" className="text-xs">
            De
          </Label>
          <input
            id="metrics-start"
            type="date"
            className="form-control mt-1"
            value={startDate}
            max={endDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="metrics-end" className="text-xs">
            Até
          </Label>
          <input
            id="metrics-end"
            type="date"
            className="form-control mt-1"
            value={endDate}
            min={startDate}
            max={isoDateDaysAgo(0)}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setRange(7)}>
            7 dias
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setRange(30)}>
            30 dias
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setRange(90)}>
            90 dias
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setRange(3650)}>
            10 anos
          </Button>
        </div>
      </div>

      {errorMessage && (
        <p className="mt-4 text-sm text-destructive">
          Não foi possível carregar as métricas: {errorMessage}
        </p>
      )}

      {!stats && !errorMessage && <p className="mt-6 text-sm text-muted-foreground">Carregando…</p>}

      {stats && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <div className="rounded-lg bg-[#112d47] p-4 text-white"><p className="text-2xl font-bold">{leadCount===undefined?"…":leadCount===null?"—":leadCount.toLocaleString("pt-BR")}</p><p className="mt-1 text-xs text-slate-200">{leadCount===null?"Leads indisponíveis":"Leads no período"}</p></div>
            <StatCard label="Impressões (período)" value={stats.total_views} />
            <StatCard label="Visitantes únicos (período)" value={stats.unique_visitors} />
            <StatCard label="Impressões hoje" value={stats.views_today} />
            <StatCard label="Únicos hoje" value={stats.unique_today} />
          </div>

          <div className="mt-8 grid gap-8 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-foreground">Computador x Celular</h3>
              <BreakdownTable
                rows={stats.by_device.map((row) => ({
                  label: DEVICE_LABELS[row.device_type] ?? row.device_type,
                  views: row.views,
                  unique_visitors: row.unique_visitors,
                }))}
                totalViews={stats.total_views}
                emptyMessage="Sem dados nesse período."
              />
            </div>

            <div>
              <h3 className="text-sm font-bold text-foreground">De onde vêm as visitas</h3>
              <BreakdownTable
                rows={stats.by_source.map((row) => ({
                  label: row.source === "direto" ? "Acesso direto" : row.source,
                  views: row.views,
                  unique_visitors: row.unique_visitors,
                }))}
                totalViews={stats.total_views}
                emptyMessage="Sem dados nesse período."
              />
            </div>
          </div>

          {stats.daily.length > 0 && (
            <div className="mt-8">
              <h3 className="text-sm font-bold text-foreground">Por dia</h3>
              <div className="mt-3 max-h-80 overflow-y-auto overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                      <th className="py-2 pr-4">Dia</th>
                      <th className="py-2 pr-4">Impressões</th>
                      <th className="py-2 pr-4">Únicos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.daily.map((row) => (
                      <tr key={row.day} className="border-b border-border/60">
                        <td className="py-2 pr-4 whitespace-nowrap text-muted-foreground">
                          {new Date(row.day).toLocaleDateString("pt-BR",{timeZone:"UTC"})}
                        </td>
                        <td className="py-2 pr-4 font-medium text-foreground">{row.views}</td>
                        <td className="py-2 pr-4">{row.unique_visitors}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function BreakdownTable({
  rows,
  totalViews,
  emptyMessage,
}: {
  rows: Array<{ label: string; views: number; unique_visitors: number }>;
  totalViews: number;
  emptyMessage: string;
}) {
  if (rows.length === 0) {
    return <p className="mt-3 text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[280px] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs uppercase text-muted-foreground">
            <th className="py-2 pr-4">Origem</th>
            <th className="py-2 pr-4">Impressões</th>
            <th className="py-2 pr-4">%</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-border/60">
              <td className="py-2 pr-4 font-medium text-foreground">{row.label}</td>
              <td className="py-2 pr-4">{row.views}</td>
              <td className="py-2 pr-4 text-muted-foreground">
                {totalViews > 0 ? Math.round((row.views / totalViews) * 100) : 0}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <p className="text-2xl font-bold text-foreground">{value.toLocaleString("pt-BR")}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <p>
      <span className="font-semibold text-foreground">{label}:</span>{" "}
      <span className="text-muted-foreground">{value}</span>
    </p>
  );
}

function ChangePassword() {
  const supabase = getSupabaseClient();
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    if (password.length < 8) {
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("As senhas não coincidem.");
      return;
    }

    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (error) {
      toast.error("Não foi possível salvar a senha", { description: error.message });
      return;
    }
    (event.target as HTMLFormElement).reset();
    toast.success("Senha atualizada!");
  }

  return (
    <div className="max-w-md">
      <h2 className="text-lg font-bold text-foreground">Definir / trocar senha</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Use isso logo após entrar por um link de convite, ou sempre que quiser trocar sua senha de
        acesso ao admin.
      </p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <Label htmlFor="password">Nova senha</Label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="form-control mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="confirmPassword">Confirmar senha</Label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="form-control mt-1.5"
          />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "Salvando…" : "Salvar senha"}
        </Button>
      </form>
    </div>
  );
}

function InviteTeammate() {
  const supabase = getSupabaseClient();
  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviting(true);

    const { error } = await supabase.functions.invoke("invite-admin", {
      body: { email: email.trim() },
    });

    setInviting(false);

    if (error) {
      toast.error("Não foi possível enviar o convite", { description: error.message });
      return;
    }

    toast.success(`Convite enviado para ${email}.`);
    setEmail("");
  }

  return (
    <div className="max-w-md">
      <h2 className="text-lg font-bold text-foreground">Convidar pessoas para o admin</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        A pessoa recebe um e-mail com um link para criar a própria senha e acessar este painel. Todo
        mundo convidado tem o mesmo acesso (pode editar tudo e convidar outras pessoas).
      </p>
      <form onSubmit={handleInvite} className="mt-5 flex gap-3">
        <input
          type="email"
          required
          placeholder="email@agencia.com"
          className="form-control"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" disabled={inviting} className="shrink-0">
          {inviting ? "Enviando…" : "Convidar"}
        </Button>
      </form>
    </div>
  );
}

function ProjectsManager() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [openModal, setOpenModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tableExists, setTableExists] = useState<boolean | null>(null);
  const [showSqlModal, setShowSqlModal] = useState(false);

  // Form states
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Project["category"]>("diagnostico");
  const [contentType, setContentType] = useState<ProjectContentType>("pdf");
  const [description, setDescription] = useState("");
  const [tagsStr, setTagsStr] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true);
    const data = await fetchProjects();
    setProjects(data);
    const exists = await checkProjectsTableExists();
    setTableExists(exists);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setCategory("diagnostico");
    setContentType("pdf");
    setDescription("");
    setTagsStr("");
    setFileUrl("");
    setExternalUrl("");
    setIsFeatured(false);
  }

  function handleOpenNew() {
    resetForm();
    setOpenModal(true);
  }

  function handleEdit(project: Project) {
    setEditingId(project.id);
    setTitle(project.title);
    setCategory(project.category);
    setContentType(project.contentType);
    setDescription(project.description);
    setTagsStr(project.tags.join(", "));
    setFileUrl(project.fileUrl || "");
    setExternalUrl(project.externalUrl || "");
    setIsFeatured(Boolean(project.isFeatured));
    setOpenModal(true);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 30 * 1024 * 1024) {
      toast.error("O arquivo deve ter até 30MB.");
      return;
    }

    setUploading(true);
    const res = await uploadProjectFile(file, contentType === "pdf" ? "pdf" : "tools");
    setUploading(false);

    if (res.error || !res.url) {
      toast.error("Erro no envio do arquivo", { description: res.error });
      return;
    }

    setFileUrl(res.url);
    toast.success("Arquivo enviado com sucesso!");
  }

  async function handleSaveProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("O título é obrigatório.");
      return;
    }

    const tags = tagsStr
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const targetUrl = fileUrl || externalUrl;
    if (!targetUrl && contentType !== "link") {
      toast.error("Faça o upload do arquivo ou informe o link.");
      return;
    }

    const slug = title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 60);

    const res = await saveProject({
      ...(editingId ? { id: editingId } : {}),
      title,
      slug,
      category,
      contentType,
      description,
      fileUrl: targetUrl,
      externalUrl,
      tags,
      isFeatured,
    });

    if (!res.success) {
      toast.error("Erro ao salvar projeto", { description: res.error });
      return;
    }

    toast.success(editingId ? "Projeto atualizado com sucesso!" : "Projeto salvo e publicado com sucesso!");
    setOpenModal(false);
    resetForm();
    load();
  }

  async function handleDelete(id: string, projectTitle: string) {
    if (!confirm(`Tem certeza que deseja excluir "${projectTitle}"?`)) return;
    const res = await deleteProject(id);
    if (!res.success) {
      toast.error("Erro ao excluir", { description: res.error });
      return;
    }
    toast.success("Projeto excluído.");
    load();
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h2 className="text-lg font-bold text-foreground">Projetos, Ferramentas & Materiais</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Suba relatórios em PDF, calculadoras interativas ou ferramentas de IA para exibir na página de Projetos do seu site.
          </p>
        </div>
        <Button onClick={handleOpenNew} className="button-gold gap-2 shrink-0">
          <Plus className="size-4" /> Novo Projeto / Material
        </Button>
      </div>

      {/* Alerta caso a tabela no Supabase ainda não tenha sido criada */}
      {tableExists === false && (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="font-bold flex items-center gap-1.5 text-sm text-amber-800 dark:text-amber-200">
              <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
              Sincronização com Supabase pendente
            </span>
            <p className="mt-1 text-muted-foreground text-xs leading-relaxed">
              Suas exclusões e edições estão funcionando neste navegador. Para salvar de forma permanente no banco de dados para todos os visitantes do site, execute o script SQL de 1 clique no Supabase.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowSqlModal(true)}
            className="shrink-0 text-xs font-bold border-amber-500/40 hover:bg-amber-500/20"
          >
            Ver Script SQL
          </Button>
        </div>
      )}

      {/* Listagem */}
      {loading ? (
        <p className="py-8 text-sm text-muted-foreground">Carregando projetos...</p>
      ) : projects.length === 0 ? (
        <div className="py-12 text-center">
          <FileText className="mx-auto size-12 text-muted-foreground/60" />
          <p className="mt-3 font-semibold text-foreground">Nenhum projeto cadastrado no banco</p>
          <p className="text-xs text-muted-foreground">Clique em "Novo Projeto / Material" para começar.</p>
        </div>
      ) : (
        <div className="mt-6 divide-y divide-border">
          {projects.map((p) => (
            <div key={p.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-foreground text-sm">{p.title}</span>
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                    {p.contentType.toUpperCase()}
                  </span>
                  {p.isFeatured && (
                    <span className="text-[10px] font-bold text-gold px-1.5 py-0.5 rounded bg-gold/10">
                      ★ Destaque
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{p.description}</p>
                {p.tags.length > 0 && (
                  <p className="text-[11px] text-muted-foreground/80 mt-1">Tags: {p.tags.join(", ")}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {p.fileUrl && (
                  <Button asChild variant="outline" size="sm">
                    <a href={p.fileUrl} target="_blank" rel="noreferrer" className="gap-1.5 text-xs">
                      <ExternalLink className="size-3.5" /> Ver Arquivo
                    </a>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEdit(p)}
                  className="gap-1.5 text-xs text-foreground hover:bg-muted"
                >
                  <Pencil className="size-3.5" /> Editar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDelete(p.id, p.title)}
                  className="text-destructive hover:bg-destructive/10 text-xs"
                  title="Excluir projeto"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog para Adicionar ou Editar */}
      <Dialog
        open={openModal}
        onOpenChange={(isOpen) => {
          setOpenModal(isOpen);
          if (!isOpen) resetForm();
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Editar Projeto / Material" : "Adicionar Novo Projeto / Material"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveProject} className="space-y-4 mt-2">
            <div>
              <Label htmlFor="proj-title">Título do Projeto / Conteúdo</Label>
              <input
                id="proj-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Diagnóstico Comercial de Operações B2B"
                className="form-control"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="proj-category">Categoria</Label>
                <select
                  id="proj-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Project["category"])}
                  className="form-control"
                >
                  <option value="diagnostico">Diagnóstico / Calculadora</option>
                  <option value="ia">Agente de IA</option>
                  <option value="playbook">Playbook / Guia PDF</option>
                  <option value="crm">CRM & Automação</option>
                  <option value="web">Web & Landing Page</option>
                  <option value="outro">Outro</option>
                </select>
              </div>

              <div>
                <Label htmlFor="proj-type">Tipo de Arquivo</Label>
                <select
                  id="proj-type"
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as ProjectContentType)}
                  className="form-control"
                >
                  <option value="pdf">Documento PDF (.pdf)</option>
                  <option value="html">Ferramenta HTML (.html)</option>
                  <option value="link">Link Externo</option>
                </select>
              </div>
            </div>

            {contentType !== "link" ? (
              <div>
                <Label>Upload do Arquivo ({contentType.toUpperCase()})</Label>
                <div className="mt-1 flex flex-col gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept={contentType === "pdf" ? ".pdf" : ".html"}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="w-full justify-center gap-2 border-dashed h-14"
                  >
                    <UploadCloud className="size-5" />
                    {uploading
                      ? "Enviando arquivo para o servidor..."
                      : fileUrl
                        ? "Substituir arquivo selecionado"
                        : `Clique para selecionar arquivo .${contentType}`}
                  </Button>
                  {fileUrl && (
                    <div className="flex items-center justify-between rounded-md border border-border bg-muted/50 px-3 py-2 text-xs">
                      <span className="truncate max-w-[280px] text-muted-foreground font-mono">
                        {fileUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFileUrl("")}
                        className="text-[11px] font-semibold text-destructive hover:underline ml-2 shrink-0"
                      >
                        Remover
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <Label htmlFor="proj-ext">URL Externa</Label>
                <input
                  id="proj-ext"
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="form-control"
                />
              </div>
            )}

            <div>
              <Label htmlFor="proj-desc">Descrição / Resumo</Label>
              <textarea
                id="proj-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Breve resumo sobre o problema que o material ou ferramenta soluciona..."
                className="form-control h-auto py-2"
              />
            </div>

            <div>
              <Label htmlFor="proj-tags">Tags (separadas por vírgula)</Label>
              <input
                id="proj-tags"
                value={tagsStr}
                onChange={(e) => setTagsStr(e.target.value)}
                placeholder="Ex: DataCrazy, n8n, WhatsApp API"
                className="form-control"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="size-4 rounded accent-primary"
              />
              Destacar este projeto no topo da página
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setOpenModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={uploading} className="button-gold">
                {editingId ? "Salvar Alterações" : "Salvar e Publicar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog com o Script SQL do Supabase */}
      <Dialog open={showSqlModal} onOpenChange={setShowSqlModal}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Instalar Tabela 'projects' no Supabase</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-xs mt-2">
            <p className="text-muted-foreground leading-relaxed">
              Para persistir seus projetos, edições e arquivos diretamente no banco de dados do Supabase na nuvem, basta rodar o comando abaixo:
            </p>
            <ol className="list-decimal list-inside space-y-1.5 font-semibold text-foreground">
              <li>Clique no botão abaixo para abrir o SQL Editor do seu projeto Supabase.</li>
              <li>Cole o código SQL e clique no botão verde <strong>Run</strong>.</li>
              <li>Recarregue o painel. Pronto!</li>
            </ol>

            <div>
              <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
                <a
                  href="https://supabase.com/dashboard/project/cnstabbralxsvftsvxug/sql/new"
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink className="size-3.5" /> Abrir SQL Editor do Supabase
                </a>
              </Button>
            </div>

            <div className="relative">
              <pre className="p-3 bg-muted rounded-lg font-mono text-[11px] overflow-x-auto max-h-56 text-foreground border border-border">
                {CREATE_PROJECTS_TABLE_SQL}
              </pre>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(CREATE_PROJECTS_TABLE_SQL);
                  toast.success("Script SQL copiado!");
                }}
                className="absolute top-2 right-2 button-gold gap-1 text-[11px] h-7 px-2.5"
              >
                <Copy className="size-3" /> Copiar SQL
              </Button>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="button" onClick={() => setShowSqlModal(false)}>
                Fechar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function optionError(items: string[], index: number) {
  const key = (s: string) => s.trim().replace(/\s+/g," ").normalize("NFC").toLocaleLowerCase("pt-BR");
  const value = key(items[index]);
  if (!value) return "Preencha ou remova esta opção.";
  const first = items.findIndex(item => key(item) === value);
  return first === index ? "" : "Repete a opção " + (first+1) + ".";
}

function OptionList({title, noun, items, change}:{
  title:string; noun:string; items:string[]; change:(next:string[])=>void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const errors = items.map((_,i)=>optionError(items,i));
  const preview = items.filter((_,i)=>!errors[i]).map(s=>s.trim());
  function apply(next:string[], index:number) {
    change(next);
    requestAnimationFrame(()=>root.current?.querySelectorAll("input")[index]?.focus());
  }
  function add(){
    const blank=items.findIndex(x=>!x.trim());
    if(blank>=0){root.current?.querySelectorAll("input")[blank]?.focus();return;}
    const pos=items.at(-1)?.trim().toLowerCase()==="outro"?items.length-1:items.length;
    const next=items.slice();
    next.splice(pos,0,"");
    apply(next,pos);
  }
  function move(i:number,j:number){
    const next=items.slice();
    [next[i],next[j]]=[next[j],next[i]];
    apply(next,j);
  }
  const action="grid size-8 shrink-0 place-items-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-25 focus-visible:ring-2";
  return <div ref={root} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
    <div className="bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-[#102a43]">{title} <span className="ml-1 rounded-full bg-slate-200 px-2 py-1 text-xs">{items.length}</span></h3>
        <Button type="button" size="sm" onClick={add}><Plus className="size-4"/>Adicionar {noun}</Button>
      </div>
      <label className="mt-4 block text-xs font-semibold text-slate-600">Prévia no formulário
        <select key={JSON.stringify(preview)} defaultValue="" className="mt-1 block w-full min-w-0 rounded-lg border bg-white p-2 text-sm font-normal">
          <option disabled value="">Selecione uma opção</option>
          {preview.map(v=><option key={v}>{v}</option>)}
        </select>
      </label>
    </div>
    <ol className="divide-y border-t">
      {items.map((value,i)=>{
        const name=noun+" "+(i+1);
        return <li key={i} className="px-2 py-2 focus-within:bg-amber-50/50">
          <div className="flex flex-wrap items-center gap-1">
            <span className="w-6 text-center text-xs tabular-nums text-slate-500">{i+1}</span>
            <input type="text" aria-label={name} aria-invalid={!!errors[i]} value={value}
              className="min-w-0 flex-1 basis-40 rounded-md border px-2 py-2 text-sm aria-invalid:border-red-500 focus:ring-2 focus:ring-[#c5a570]"
              onChange={e=>change(items.map((s,j)=>i===j?e.target.value:s))}
              onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}}}
              onPaste={e=>{if(/[\r\n]/.test(e.clipboardData.getData("text").trim())){e.preventDefault();toast.error("Cole apenas uma opção por vez.");}}}/>
            <div className="ml-auto flex">
              <button type="button" className={action} aria-label={"Subir "+name} title="Subir" disabled={!i} onClick={()=>move(i,i-1)}><ChevronUp className="size-4"/></button>
              <button type="button" className={action} aria-label={"Descer "+name} title="Descer" disabled={i===items.length-1} onClick={()=>move(i,i+1)}><ChevronDown className="size-4"/></button>
              <button type="button" className={action+" hover:text-red-700"} aria-label={"Remover "+name} title="Remover" disabled={items.length===1} onClick={()=>{if(!value.trim()||window.confirm("Remover “"+value+"” da lista?"))apply(items.filter((_,j)=>i!==j),Math.min(i,items.length-2));}}><Trash2 className="size-4"/></button>
            </div>
          </div>
          {errors[i]&&<p role="alert" className="ml-7 text-xs text-red-700">{errors[i]}</p>}
        </li>
      })}
    </ol>
  </div>;
}
