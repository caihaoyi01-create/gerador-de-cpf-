// AC03 regression (from the 2026-12-20 pre-push review): switching accounts in
// another tab must never leave the previous account's slots on screen.
//   node --test ops/tests/account-switch.test.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
class El {
  children = [];
  str = "";
  handlers = {};
  set textContent(s) {
    this.str = s;
    this.children = [];
  }
  get textContent() {
    return [this.str, ...this.children.map((c) => c.textContent)].join(" ");
  }
  appendChild(n) {
    this.children.push(n);
  }
  insertBefore(n) {
    this.appendChild(n);
  }
  addEventListener(k, f) {
    this.handlers[k] = f;
  }
  setAttribute() {}
  querySelector() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
  focus() {}
}
// Isolated rendering probe. The mock HTTP server only returns synthetic settings.
for (const sameName of [false, true])
  test(
    "AC03: switch users, " +
      (sameName ? "identical" : "different") +
      " display data",
    async () => {
      const area = new El(),
        header = new El(),
        doc = new El();
      Object.assign(doc, {
        head: new El(),
        documentElement: { lang: "en" },
        querySelector: (s) =>
          s.includes("format-row") ? { parentNode: area } : header,
        createElement: () => new El(),
        getElementById: () => null,
      });
      const window = new El();
      window.CPF_ACCOUNT_CONFIG = {
        accountEnabled: true,
        presetsEnabled: true,
        appOrigin: "http://localhost:3000",
      };
      const s = {
        slot: 1,
        mode: "mixed",
        quantity: 37,
        region: "8",
        punctuation: true,
      };
      window.CPFTool = { getSettings: () => s };
      let name = "Tester A",
        current = "A",
        reads = 0,
        release;
      const fetch = async (url) => {
        if (url.endsWith("/me"))
          return Response.json({
            loggedIn: true,
            user: { name, avatar: null },
          });
        reads++;
        if (current === "A") return Response.json({ items: [s] });
        return new Promise(
          (r) => (release = () => r(Response.json({ items: [] }))),
        );
      };
      const ctx = vm.createContext({
        window,
        document: doc,
        fetch,
        URL,
        setTimeout,
        clearTimeout,
        AbortController,
        MutationObserver: class {
          observe() {}
        },
      });
      for (const script of ["account", "presets"])
        vm.runInContext(
          readFileSync(
            new URL(
              "../../assets/js/" + script + ".js",
              import.meta.url,
            ),
            "utf8",
          ),
          ctx,
        );
      const tick = () => new Promise((r) => setImmediate(r));
      await tick();
      const [bar, panel] = area.children[0].children;
      bar.children[2].handlers.click();
      await tick();

      assert.match(
        panel.textContent,
        /37 CPFs/,
        "control: A must have a loaded preset",
      );
      current = "B";
      if (!sameName) name = "Tester B";
      await window.CPFAccount.refresh();
      await tick();
      const stale = !panel.hidden && panel.textContent.includes("37 CPFs");
      console.log({ sameName, reads, stale });
      if (release) {
        release();
        await tick();
      }
      assert.equal(
        stale,
        false,
        "A settings are still visible after /api/me resolved for B",
      );
    },
  );
