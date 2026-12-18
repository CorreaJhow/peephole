import { test } from "node:test";
import assert from "node:assert/strict";
import { hostGuard } from "./hostGuard.js";

function run(headers) {
  const guard = hostGuard(["localhost", "127.0.0.1"]);
  let status = 200;
  let passed = false;
  const res = { status: (s) => ((status = s), res), send: () => res };
  guard({ headers }, res, () => (passed = true));
  return passed ? 200 : status;
}

test("aceita localhost e 127.0.0.1 com porta", () => {
  assert.equal(run({ host: "localhost:4173" }), 200);
  assert.equal(run({ host: "127.0.0.1:4173" }), 200);
});

test("bloqueia Host de outro dominio (DNS rebinding)", () => {
  assert.equal(run({ host: "evil.com:4173" }), 403);
  assert.equal(run({ host: "127.0.0.1.evil.com" }), 403);
});

test("bloqueia request sem Host", () => {
  assert.equal(run({}), 403);
});

test("bloqueia Origin de outro site mesmo com Host valido", () => {
  assert.equal(run({ host: "127.0.0.1:4173", origin: "https://evil.com" }), 403);
  assert.equal(run({ host: "127.0.0.1:4173", origin: "null" }), 403);
});

test("aceita Origin da propria maquina", () => {
  assert.equal(run({ host: "127.0.0.1:4173", origin: "http://127.0.0.1:4173" }), 200);
});

// PWA (spec 2026-12-18-pwa): HTTPS pelo `tailscale serve` chega com o nome .ts.net da máquina.
function runTs(headers) {
  const guard = hostGuard(["localhost", "127.0.0.1", "meu-pc.tail1234.ts.net", "meu-pc"]);
  let passed = false;
  const res = { status: () => res, send: () => res };
  guard({ headers }, res, () => (passed = true));
  return passed;
}

test("aceita o .ts.net da propria maquina (tailscale serve)", () => {
  assert.equal(runTs({ host: "meu-pc.tail1234.ts.net", origin: "https://meu-pc.tail1234.ts.net" }), true);
});

test("recusa outro .ts.net, mesmo da mesma tailnet", () => {
  assert.equal(runTs({ host: "outro-pc.tail1234.ts.net" }), false);
  assert.equal(runTs({ host: "meu-pc.tail1234.ts.net", origin: "https://outro-pc.tail1234.ts.net" }), false);
  assert.equal(runTs({ host: "meu-pc.tail9999.ts.net" }), false);
});

test("recusa requisicao que chega pelo Tailscale Funnel (internet)", () => {
  assert.equal(runTs({ host: "meu-pc.tail1234.ts.net", "tailscale-funnel-request": "?1" }), false);
});
