import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import express from "express";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createSession, setupRoutes, requireAuth } from "./auth.js";

// App de teste só em 127.0.0.1, porta escolhida pelo sistema, fechada no fim.
async function start(file) {
  const config = { passwordHash: bcrypt.hashSync("senha-de-teste", 4) };
  const app = express();
  app.use(createSession("segredo-de-teste", file));
  setupRoutes(app, config);
  app.use(requireAuth(config));
  app.get("/", (req, res) => res.send("dentro"));
  const server = await new Promise((r) => {
    const s = app.listen(0, "127.0.0.1", () => r(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = (headers = {}) =>
    fetch(`${base}/login`, {
      method: "POST",
      redirect: "manual",
      headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers },
      body: "senha=senha-de-teste",
    });
  return { server, base, login };
}

test("login dura 30 dias, HttpOnly e SameSite=Strict", async (t) => {
  const { server, login } = await start();
  t.after(() => server.close());
  const cookie = (await login()).headers.get("set-cookie");
  const days = (Date.parse(cookie.match(/Expires=([^;]+)/)[1]) - Date.now()) / 86400000;
  assert.ok(days > 29.9 && days <= 30, `expira em ${days} dias`);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.doesNotMatch(cookie, /Secure/); // http puro (127.0.0.1) não marca Secure
});

test("pelo HTTPS do tailscale serve o cookie sai Secure", async (t) => {
  const { server, login } = await start();
  t.after(() => server.close());
  assert.match((await login({ "X-Forwarded-Proto": "https" })).headers.get("set-cookie"), /Secure/);
});

test("Sair invalida a sessão no servidor e limpa o cache", async (t) => {
  const { server, base, login } = await start();
  t.after(() => server.close());
  const cookie = (await login()).headers.get("set-cookie").split(";")[0];
  assert.equal((await fetch(base, { headers: { cookie } })).status, 200);

  const out = await fetch(`${base}/logout`, { method: "POST", redirect: "manual", headers: { cookie } });
  assert.equal(out.status, 302);
  assert.equal(out.headers.get("location"), "/login");
  assert.match(out.headers.get("clear-site-data"), /"cache"/);

  // O cookie antigo não vale mais, mesmo que alguém tenha copiado.
  const again = await fetch(base, { redirect: "manual", headers: { cookie } });
  assert.equal(again.status, 302);
  assert.equal(again.headers.get("location"), "/login");
});

test("login continua valendo depois de reiniciar o Peephole; Sair apaga do disco", async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "peephole-auth-")), "sessions.json");
  const a = await start(file);
  const cookie = (await a.login()).headers.get("set-cookie").split(";")[0];
  a.server.close();
  const b = await start(file); // "reiniciou"
  assert.equal((await fetch(b.base, { headers: { cookie } })).status, 200);
  await fetch(`${b.base}/logout`, { method: "POST", redirect: "manual", headers: { cookie } });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), {});
  b.server.close();
});
