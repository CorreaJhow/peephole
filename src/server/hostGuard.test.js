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
