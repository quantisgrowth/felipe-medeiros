import { SITE } from "@/lib/public-site";
import { notFound } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { AdminDashboard } from "@/components/admin-dashboard";

export const Route = createFileRoute("/manager-felipe/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [{ title: "Admin | Felipe Medeiros" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  beforeLoad: () => {
    if (typeof window !== "undefined" && window.location.origin !== SITE) throw notFound();
  },
  component: AdminDashboard,
});
