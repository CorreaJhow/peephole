import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// Roda o sw.js num "navegador" de mentira e anota tudo que ele tenta guardar.
function loadSw({ online = true } = {}) {
  const listeners = {};
  const cacheCalls = [];
  const caches = new Proxy(
    {},
    {
      get: (_, name) => async (...args) => {
        cacheCalls.push(name);
        return name === "keys" ? ["velho"] : true;
      },
    },
  );
  const self = {
    addEventListener: (type, fn) => (listeners[type] = fn),
    skipWaiting: () => {},
    clients: { claim: async () => {} },
  };
  const fetch = async () => {
    if (!online) throw new TypeError("offline");
    return new Response("ok");
  };
  vm.runInNewContext(fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8"), { self, caches, fetch, Response });
  const fire = (request) => {
    let responded = null;
    listeners.fetch({ request, respondWith: (p) => (responded = p) });
    return responded;
  };
  return { listeners, cacheCalls, fire };
}

const req = (path, mode = "cors") => ({ url: `https://meu-pc.tail1234.ts.net${path}`, mode, method: "GET" });

test("service worker não guarda /api, stream, foto nem página logada", async () => {
  const sw = loadSw();
  for (const p of ["/api/camera", "/api/ws", "/api/motion/live", "/api/frame.jpeg", "/app.js", "/icon-192.png"]) {
    assert.equal(sw.fire(req(p)), null, p); // nem intercepta: vai direto pra rede
  }
  const page = await sw.fire(req("/", "navigate"));
  assert.equal(await page.text(), "ok");
  assert.ok(!sw.cacheCalls.some((c) => ["open", "put", "add", "addAll", "match"].includes(c)), sw.cacheCalls.join());
});

test("sem rede, mostra 'sem conexão com o Peephole'", async () => {
  const sw = loadSw({ online: false });
  const page = await sw.fire(req("/", "navigate"));
  assert.match(await page.text(), /sem conexão com o Peephole/i);
});

test("ao ativar, apaga qualquer cache antigo", async () => {
  const sw = loadSw();
  let wait;
  sw.listeners.activate({ waitUntil: (p) => (wait = p) });
  await wait;
  assert.deepEqual(sw.cacheCalls, ["keys", "delete"]);
});
