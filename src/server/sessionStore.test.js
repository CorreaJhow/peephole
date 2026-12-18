import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FileStore } from "./sessionStore.js";

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "peephole-sess-")), "sessions.json");
const get = (store, sid) => new Promise((r, j) => store.get(sid, (e, s) => (e ? j(e) : r(s))));
const set = (store, sid, sess) => new Promise((r, j) => store.set(sid, sess, (e) => (e ? j(e) : r())));
const destroy = (store, sid) => new Promise((r, j) => store.destroy(sid, (e) => (e ? j(e) : r())));
const future = () => ({ expires: new Date(Date.now() + 86400000) });

test("sessão sobrevive a reinício e o arquivo não tem o id cru", async () => {
  const file = tmpFile();
  await set(new FileStore(file), "id-secreto-123", { authenticated: true, cookie: future() });
  const raw = fs.readFileSync(file, "utf8");
  assert.ok(!raw.includes("id-secreto-123"));
  assert.ok(raw.includes(crypto.createHash("sha256").update("id-secreto-123").digest("hex")));
  const s = await get(new FileStore(file), "id-secreto-123"); // "reiniciou"
  assert.equal(s.authenticated, true);
  assert.equal(await get(new FileStore(file), "outro-id"), null);
});

test("sessão expirada não vale e some do disco ao carregar", async () => {
  const file = tmpFile();
  await set(new FileStore(file), "velho", { authenticated: true, cookie: { expires: new Date(Date.now() - 1000) } });
  const store = new FileStore(file);
  assert.equal(await get(store, "velho"), null);
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(file, "utf8"))).length, 0);
});

test("Sair apaga a sessão do disco", async () => {
  const file = tmpFile();
  const store = new FileStore(file);
  await set(store, "a", { authenticated: true, cookie: future() });
  await destroy(store, "a");
  assert.equal(await get(new FileStore(file), "a"), null);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), {});
});

test("só guarda sessão logada", async () => {
  const file = tmpFile();
  await set(new FileStore(file), "anon", { cookie: future() });
  assert.equal(fs.existsSync(file), false);
});

test("arquivo corrompido: começa vazio sem quebrar", async () => {
  const file = tmpFile();
  fs.writeFileSync(file, "{lixo");
  const store = new FileStore(file);
  assert.equal(await get(store, "x"), null);
  await set(store, "y", { authenticated: true, cookie: future() });
  assert.equal((await get(new FileStore(file), "y")).authenticated, true);
});
