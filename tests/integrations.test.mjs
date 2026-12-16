import test from "node:test";
import assert from "node:assert/strict";
import { parseConfig, validate, permitted, keys } from "../src/lib/integrations.ts";
const all = { analytics: true, marketing: true };
const config = () => {
  const c = parseConfig(null, true);
  for (const k of keys) c.enabled[k] = Boolean(c.ids[k]);
  return c;
};
test("IDs cadastrados não ativam tags", () =>
  assert.deepEqual(permitted(parseConfig(null, true), all), []));
test("GTM exclui scripts diretos mesmo com os dois habilitados", () =>
  assert.deepEqual(permitted(config(), all), ["gtm"]));
test("recusa e banner desligado bloqueiam todos os fornecedores", () => {
  const c = config();
  for (const mode of ["gtm", "direct"]) {
    c.mode = mode;
    c.banner = true;
    assert.deepEqual(permitted(c, { analytics: false, marketing: false }), []);
    c.banner = false;
    assert.deepEqual(permitted(c, all), []);
  }
});
test("modo direto separa finalidades", () => {
  const c = config();
  c.mode = "direct";
  assert.deepEqual(permitted(c, { analytics: true, marketing: false }), ["ga", "clarity"]);
  assert.deepEqual(permitted(c, { analytics: false, marketing: true }), ["meta", "linkedin"]);
  c.analytics = false;
  assert.deepEqual(permitted(c, all), ["meta", "linkedin"]);
});
test("IDs malformados não são executados e eventos desligados são preservados", () => {
  const c = config();
  c.ids.gtm = "GTM-1234&x=1";
  c.events.file_download = false;
  assert.ok(validate(c));
  assert.deepEqual(permitted(c, all), []);
  assert.equal(parseConfig(c).events.file_download, false);
});
test("modo direto só conta lead após sucesso e separa PageView de conversão", async () => {
  const { installDirect, sendDirect } = await import("../src/lib/direct.ts");
  const scripts = [];
  globalThis.window = {};
  globalThis.document = {
    getElementById: () => null,
    createElement: () => ({}),
    head: { append: (s) => scripts.push(s) },
  };
  try {
    const c = config();
    c.mode = "direct";
    const list = permitted(c, { analytics: false, marketing: true });
    installDirect(c, list);
    assert.deepEqual(
      scripts.map((s) => s.id),
      ["fm-meta", "fm-linkedin"],
    );
    for (const event of [
      "page_view",
      "diagnostic_form_submit",
      "diagnostic_form_error",
      "diagnostic_form_success",
    ])
      sendDirect(c, list, event);
    assert.deepEqual(
      window.fbq.queue.filter((row) => row[0] === "track"),
      [
        ["track", "PageView"],
        ["track", "Lead"],
      ],
    );
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});
test("análise sem marketing nega publicidade antes de configurar o GA4", async () => {
  const { installDirect } = await import("../src/lib/direct.ts");
  const scripts = [];
  globalThis.window = {};
  globalThis.document = {
    getElementById: () => null,
    createElement: () => ({}),
    head: { append: (s) => scripts.push(s) },
  };
  try {
    const c = config();
    c.mode = "direct";
    installDirect(c, permitted(c, { analytics: true, marketing: false }));
    assert.deepEqual(
      scripts.map((s) => s.id),
      ["fm-google", "fm-clarity"],
    );
    const [cmd, stage, permissions] = window.dataLayer[0];
    assert.deepEqual([cmd, stage], ["consent", "default"]);
    assert.equal(permissions.analytics_storage, "granted");
    assert.equal(permissions.ad_storage, "denied");
    assert.equal(permissions.ad_user_data, "denied");
    assert.equal(permissions.ad_personalization, "denied");
    assert.equal(window.dataLayer[2][2].send_page_view, false);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});
