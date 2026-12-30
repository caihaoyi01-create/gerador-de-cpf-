// Stage 0 telemetry & privacy test for index.html inline tool script.
// Verifies enumerated GA4 events fire only on explicit user actions and
// never include generated CPFs, validator inputs, or exported data.
//   node --test ops/tests/telemetry.test.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";

function extractToolScript(html) {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    (m) => m[1],
  );
  const tool = scripts.find((s) => s.includes("window.CPFTool"));
  assert.ok(tool, "inline tool script must exist");
  return tool;
}

class FakeClassList {
  set = new Set();
  add(c) {
    this.set.add(c);
  }
  remove(c) {
    this.set.delete(c);
  }
  toggle(c, force) {
    if (force === undefined) {
      if (this.set.has(c)) {
        this.set.delete(c);
        return false;
      }
      this.set.add(c);
      return true;
    }
    force ? this.set.add(c) : this.set.delete(c);
    return force;
  }
}

class FakeEl {
  constructor(id = "", dataset = {}) {
    this.id = id;
    this.dataset = dataset;
    this.value = "";
    this.checked = true;
    this.textContent = "";
    this.innerHTML = "";
    this.className = "";
    this.content = "";
    this.classList = new FakeClassList();
    this.attrs = {};
    this.listeners = {};
  }
  addEventListener(ev, fn) {
    (this.listeners[ev] ||= []).push(fn);
  }
  async fire(ev, payload = {}) {
    for (const fn of this.listeners[ev] || []) {
      await fn({ target: this, preventDefault() {}, ...payload });
    }
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
  }
  getAttribute(k) {
    return this.attrs[k];
  }
  scrollIntoView() {}
  click() {}
  closest() {
    return null;
  }
}

test("Stage 0 telemetry fires enumerated events and leaks zero CPF digits", async () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const script = extractToolScript(html);

  const ids = {
    "cpf-main": new FakeEl("cpf-main"),
    "copy-main": new FakeEl("copy-main"),
    "copy-all": new FakeEl("copy-all"),
    "export-toggle": new FakeEl("export-toggle"),
    "export-menu": new FakeEl("export-menu"),
    "meta-description": new FakeEl("meta-description"),
    uf: new FakeEl("uf"),
    qty: new FakeEl("qty"),
    punctuation: new FakeEl("punctuation"),
    generate: new FakeEl("generate"),
    count: new FakeEl("count"),
    results: new FakeEl("results"),
    validator: new FakeEl("validator"),
    validation: new FakeEl("validation"),
    toast: new FakeEl("toast"),
    tool: new FakeEl("tool"),
    "panel-generate": new FakeEl("panel-generate"),
    "panel-validate": new FakeEl("panel-validate"),
    "pro-probe": new FakeEl("pro-probe"),
    "pro-probe-cta": new FakeEl("pro-probe-cta"),
    "pro-nav-cta": new FakeEl("pro-nav-cta"),
  };
  ids.qty.value = "5";
  ids.punctuation.checked = true;

  const langPt = new FakeEl("", { lang: "pt" });
  const langEn = new FakeEl("", { lang: "en" });
  const modeValid = new FakeEl("", { mode: "valid" });
  const modeInvalid = new FakeEl("", { mode: "invalid" });
  const exportCsv = new FakeEl("", { export: "csv" });

  const docListeners = {};
  const document = {
    documentElement: { lang: "pt-BR" },
    title: "",
    body: { append() {} },
    createElement: () => new FakeEl(),
    addEventListener(ev, fn) {
      (docListeners[ev] ||= []).push(fn);
    },
    querySelector(sel) {
      if (sel.startsWith("#")) return ids[sel.slice(1)] || new FakeEl(sel);
      return new FakeEl(sel);
    },
    querySelectorAll(sel) {
      if (sel === "[data-lang]") return [langPt, langEn];
      if (sel === "[data-mode]") return [modeValid, modeInvalid];
      if (sel === "[data-export]") return [exportCsv];
      return [];
    },
  };

  const events = [];
  const window = {
    addEventListener() {},
    gtag(cmd, name, params) {
      if (cmd === "event") {
        events.push({ name, params: JSON.parse(JSON.stringify(params || {})) });
      }
    },
  };

  const ctx = vm.createContext({
    window,
    document,
    location: new URL("https://www.geradordecpf.app/?lang=en"),
    URL,
    URLSearchParams,
    Blob,
    navigator: { clipboard: { writeText: async () => {} } },
    localStorage: { getItem: () => null, setItem() {} },
    history: { replaceState() {} },
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
  });
  ctx.URL.createObjectURL = () => "blob:mock";
  ctx.URL.revokeObjectURL = () => {};

  vm.runInContext(script, ctx);

  // 1. Page boot must NOT fire user actions; EN title must stay untouched; Pro link synced.
  assert.equal(events.length, 0, "initial boot must emit 0 events");
  assert.equal(
    document.title,
    "Free CPF Generator — valid Brazilian CPFs for testing",
    "EN title must remain untouched to protect #2 US ranking",
  );
  assert.equal(
    html.includes(
      "<title>Gerador de CPF Válido para Testes — Com/Sem Pontos, Lote e Grátis</title>",
    ),
    true,
    "PT static title must include stage 1 CTR hooks",
  );
  assert.equal(
    ids["pro-probe-cta"].href,
    "https://app.geradordecpf.app/pro?lang=en&src=tool_bar",
  );

  // 2. Explicit generate click
  await ids.generate.fire("click");
  assert.equal(events.at(-1).name, "cpf_generate");
  assert.deepEqual(events.at(-1).params, {
    lang: "en",
    mode: "valid",
    qty_bucket: "2-10",
    punctuated: true,
  });

  // 3. Copy main & copy all
  await ids["copy-main"].fire("click");
  assert.deepEqual(events.at(-1), {
    name: "cpf_copy",
    params: { lang: "en", scope: "main" },
  });
  await ids["copy-all"].fire("click");
  assert.deepEqual(events.at(-1), {
    name: "cpf_copy",
    params: { lang: "en", scope: "all", qty_bucket: "2-10" },
  });

  // 4. Export CSV
  await exportCsv.fire("click");
  assert.deepEqual(events.at(-1), {
    name: "cpf_export",
    params: { lang: "en", format: "csv", qty_bucket: "2-10" },
  });

  // 5. Batch limit hit (>100) upgrades Pro probe link source and fires event
  ids.qty.value = "250";
  await ids.qty.fire("change");
  assert.deepEqual(events.at(-1), {
    name: "batch_limit_hit",
    params: { lang: "en" },
  });
  assert.equal(
    ids["pro-probe-cta"].href,
    "https://app.geradordecpf.app/pro?lang=en&src=batch_limit",
  );
  await ids["pro-probe-cta"].fire("click");
  assert.deepEqual(events.at(-1), {
    name: "pro_cta_click",
    params: { lang: "en", source: "batch_limit", placement: "bar" },
  });
  // The header entry follows the same link and says where the click came from.
  assert.equal(ids["pro-nav-cta"].href, ids["pro-probe-cta"].href);
  await ids["pro-nav-cta"].fire("click");
  assert.deepEqual(events.at(-1), {
    name: "pro_cta_click",
    params: { lang: "en", source: "batch_limit", placement: "header" },
  });

  // 6. Validate 11 digits (only fires once per completed entry, no CPF digits leaked)
  const sampleValidCpf = "52998224725";
  ids.validator.value = sampleValidCpf;
  await ids.validator.fire("input");
  assert.deepEqual(events.at(-1), {
    name: "cpf_validate",
    params: { lang: "en", is_valid: true },
  });
  // Typing again without dropping below 11 digits shouldn't double-fire
  const countBefore = events.length;
  await ids.validator.fire("input");
  assert.equal(events.length, countBefore);

  // 7. Manual language switch also updates Pro link to /pt/pro
  await langPt.fire("click");
  assert.deepEqual(events.at(-1), {
    name: "lang_switch",
    params: { to_lang: "pt" },
  });
  assert.equal(
    ids["pro-probe-cta"].href,
    "https://app.geradordecpf.app/pt/pro?lang=pt&src=batch_limit",
  );

  // 8. CPFTool.applySettings must NOT double-fire cpf_generate
  const beforeApply = events.length;
  assert.equal(
    ctx.window.CPFTool.applySettings({
      mode: "invalid",
      region: "8",
      quantity: 12,
      punctuation: false,
    }),
    true,
  );
  assert.equal(events.length, beforeApply);

  // 9. Strict privacy check: zero 11-digit CPF strings anywhere in GA4 payloads
  const serialized = JSON.stringify(events);
  assert.doesNotMatch(serialized, /\d{11}/, "no 11-digit number may be sent");
  assert.equal(
    serialized.includes("52998224725"),
    false,
    "validator CPF must never appear in telemetry",
  );
});
