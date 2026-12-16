import { useEffect, useRef, useState } from "react";
type Widget = {
  render: (el: HTMLElement, opts: Record<string, string>) => string;
  remove: (id: string) => void;
};
export function Verification() {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const key = import.meta.env["VITE_TURNSTILE_SITE_KEY"];
  useEffect(() => {
    if (!key) return;
    const w = window as Window & { turnstile?: Widget };
    let id: string | undefined;
    const mount = () => {
      if (box.current && w.turnstile)
        id = w.turnstile.render(box.current, {
          sitekey: key,
          action: "diagnostico",
          size: "flexible",
        });
    };
    const fail = () => setFailed(true);
    const script =
      document.querySelector<HTMLScriptElement>("#fm-turnstile") ??
      document.createElement("script");
    if (w.turnstile) mount();
    else {
      script.addEventListener("load", mount);
      script.addEventListener("error", fail);
      if (!script.id) {
        script.id = "fm-turnstile";
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        document.head.append(script);
      }
    }
    return () => {
      script.removeEventListener("load", mount);
      script.removeEventListener("error", fail);
      if (id) w.turnstile?.remove(id);
    };
  }, [key]);
  return key ? (
    <>
      <div ref={box} />
      {failed && (
        <p role="alert">Verificação indisponível. Recarregue a página ou use o WhatsApp.</p>
      )}
    </>
  ) : null;
}
