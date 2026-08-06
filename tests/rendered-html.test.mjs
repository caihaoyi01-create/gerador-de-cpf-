import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the CPF Lab landing page and SEO metadata", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html[^>]+lang="pt-BR"/i);
  assert.match(html, /<title>[^<]*Gerador de CPF[^<]*CPF Lab[^<]*<\/title>/i);
  assert.match(html, /<meta[^>]+name="description"[^>]+Gerador de CPF/i);
  assert.match(html, /<h1>Gerador de CPF/i);
  assert.match(html, /application\/ld\+json/i);
  assert.match(html, /"@type":"FAQPage"/i);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|Building your site/i);
});

test("server-renders the accessible CPF generator and validator entry points", async () => {
  const response = await render();
  const html = await response.text();

  assert.match(html, /id="gerador"/i);
  assert.match(html, /role="tablist"/i);
  assert.match(html, /role="tab"[^>]+aria-selected="true"[^>]*>Gerar CPF<\/button>/i);
  assert.match(html, /role="tab"[^>]+aria-selected="false"[^>]*>Validar CPF<\/button>/i);
  assert.match(html, /Processamento local/i);
  assert.match(html, /<option value="100">100 CPFs<\/option>/i);
  assert.match(html, /Ba(hia|ía) e Sergipe/i);
  assert.match(html, /aria-live="polite"/i);
  assert.match(html, /Use somente em ambientes de teste/i);
});
