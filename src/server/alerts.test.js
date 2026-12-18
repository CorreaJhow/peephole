import { test } from "node:test";
import assert from "node:assert/strict";
import { createWatch, formatAlert, updateAlerts, publicAlerts, sendTelegram, sendEmail } from "./alerts.js";

const MIN = 60_000;

// Relógio de mentira: cada observe() avança 30 s, como o laço real.
function watchAt(start = 0, opts) {
  let t = start;
  const w = createWatch({ now: () => t, ...opts });
  return { step: (ok, dt = 30_000) => ((t += dt), w.observe(ok)), at: () => t };
}

test("uma falha só não é queda; a segunda seguida é", () => {
  const w = watchAt();
  assert.equal(w.step(true), null);
  assert.equal(w.step(false), null);
  const ev = w.step(false);
  assert.equal(ev.type, "down");
});

test("falha, volta, falha não conta como queda (não foram seguidas)", () => {
  const w = watchAt();
  assert.equal(w.step(false), null);
  assert.equal(w.step(true), null);
  assert.equal(w.step(false), null);
});

test("depois da queda, a primeira checagem boa avisa que voltou e quanto tempo ficou fora", () => {
  const w = watchAt();
  w.step(false); // 0:30 primeira falha = início da queda
  w.step(false); // 1:00 aviso de queda
  for (let i = 0; i < 12; i++) assert.equal(w.step(false), null); // segue fora, sem repetir aviso
  const ev = w.step(true); // 7:30
  assert.equal(ev.type, "up");
  assert.equal(ev.downForMs, 7 * MIN);
});

test("Peephole subindo com a câmera já fora também avisa", () => {
  const w = watchAt();
  w.step(false);
  assert.equal(w.step(false).type, "down");
});

test("anti-spam: no máximo 1 aviso de queda a cada 10 min, e sem 'voltou' de queda não avisada", () => {
  const w = watchAt();
  w.step(false);
  assert.equal(w.step(false).type, "down"); // 1:00
  assert.equal(w.step(true).type, "up"); // 1:30
  w.step(false);
  assert.equal(w.step(false), null); // 2:30, dentro dos 10 min: calado
  assert.equal(w.step(true), null); // voltou de uma queda que não foi avisada: calado
  w.step(false, 9 * MIN); // 12:30
  assert.equal(w.step(false).type, "down"); // passou dos 10 min: avisa de novo
});

const clock = () => "14:02";

test("mensagem de queda e de volta, com a hora e o tempo fora", () => {
  assert.equal(formatAlert({ type: "down", since: 0 }, { clock }), "Peephole: câmera fora do ar desde 14:02.");
  assert.equal(formatAlert({ type: "up", at: 0, downForMs: 7 * MIN }, { clock }), "Peephole: câmera voltou às 14:02 (fora por 7 min).");
  assert.match(formatAlert({ type: "up", at: 0, downForMs: 30_000 }, { clock }), /fora por menos de 1 min/);
  assert.match(formatAlert({ type: "up", at: 0, downForMs: 65 * MIN }, { clock }), /fora por 1 h 5 min/);
});

test("mensagem não carrega IP, URL nem nada da câmera (hora real do relógio)", () => {
  for (const ev of [{ type: "down", since: Date.now() }, { type: "up", at: Date.now(), downForMs: 3 * MIN }, { type: "test" }]) {
    const text = formatAlert(ev);
    assert.doesNotMatch(text, /\d+\.\d+\.\d+\.\d+|:\/\/|rtsp|@|admin/i, text);
    assert.match(text, /^Peephole: /);
  }
});

const TOKEN = "123456789:AAHfakeTokenFakeTokenFakeToken12345";
const PASS = "senha-de-app-secreta";
const full = () =>
  updateAlerts(
    {},
    {
      telegram: { enabled: true, token: TOKEN, chatId: "987654321" },
      email: { enabled: true, host: "smtp.gmail.com", port: 465, user: "eu@exemplo.com", pass: PASS, to: "eu@exemplo.com" },
    },
  );

test("API nunca devolve o token do bot nem a senha do e-mail, só que estão configurados", () => {
  const out = JSON.stringify(publicAlerts(full()));
  assert.ok(!out.includes(TOKEN) && !out.includes("AAHfake"), "vazou o token");
  assert.ok(!out.includes(PASS), "vazou a senha");
  const pub = publicAlerts(full());
  assert.equal(pub.telegram.tokenSet, true);
  assert.equal(pub.email.passSet, true);
});

test("deixar token/senha em branco mantém o que já estava salvo", () => {
  const next = updateAlerts(full(), {
    telegram: { enabled: true, token: "", chatId: "987654321" },
    email: { enabled: true, host: "smtp.gmail.com", port: 465, user: "eu@exemplo.com", pass: "", to: "eu@exemplo.com" },
  });
  assert.equal(next.telegram.token, TOKEN);
  assert.equal(next.email.pass, PASS);
});

test("rejeita dados inválidos com mensagem clara", () => {
  const bad = [
    { telegram: { enabled: true, token: "não-é-token", chatId: "1" } },
    { telegram: { enabled: true, token: TOKEN, chatId: "abc" } },
    { telegram: { enabled: true, token: "", chatId: "1" } }, // ligado sem token salvo
    { email: { enabled: true, host: "smtp.x.com", port: 465, user: "a", pass: "p", to: "sem-arroba" } },
    { email: { enabled: true, host: "http://smtp.x.com", port: 465, user: "a", pass: "p", to: "a@b.co" } },
    { email: { enabled: true, host: "smtp.x.com", port: 25, user: "a", pass: "p", to: "a@b.co" } }, // 25 = sem TLS garantido
  ];
  for (const body of bad) assert.throws(() => updateAlerts({}, body), /./, JSON.stringify(body));
});

test("tudo desligado por padrão", () => {
  const pub = publicAlerts(undefined);
  assert.equal(pub.telegram.enabled, false);
  assert.equal(pub.email.enabled, false);
});

test("Telegram: manda só pra api.telegram.org por HTTPS, com o texto e o chat certo", async () => {
  let call;
  const fetchFake = async (url, opts) => ((call = { url: new URL(url), body: JSON.parse(opts.body) }), { ok: true, json: async () => ({ ok: true }) });
  await sendTelegram({ token: TOKEN, chatId: "987654321" }, "Peephole: teste", fetchFake);
  assert.equal(call.url.protocol, "https:");
  assert.equal(call.url.hostname, "api.telegram.org");
  assert.deepEqual(call.body, { chat_id: "987654321", text: "Peephole: teste" });
});

test("Telegram: erro de envio não mostra o token", async () => {
  const fetchFake = async (url) => {
    throw new Error(`falhou ao abrir ${url}`);
  };
  await assert.rejects(sendTelegram({ token: TOKEN, chatId: "1" }, "x", fetchFake), (e) => !e.message.includes(TOKEN) && !e.message.includes("AAHfake"));
  const recusado = async () => ({ ok: false, json: async () => ({ description: "Unauthorized" }) });
  await assert.rejects(sendTelegram({ token: TOKEN, chatId: "1" }, "x", recusado), /Unauthorized/);
});

test("E-mail: sempre com criptografia (465 TLS direto, 587 STARTTLS obrigatório) e erro sem a senha", async () => {
  const opts = [];
  const transportFake = (o) => (opts.push(o), { sendMail: async () => ({}) });
  const base = { host: "smtp.gmail.com", user: "eu@exemplo.com", pass: PASS, to: "eu@exemplo.com" };
  await sendEmail({ ...base, port: 465 }, "Peephole: teste", transportFake);
  await sendEmail({ ...base, port: 587 }, "Peephole: teste", transportFake);
  assert.equal(opts[0].secure, true);
  assert.equal(opts[1].requireTLS, true);
  for (const o of opts) assert.notEqual(o.tls?.rejectUnauthorized, false);

  const falha = () => ({ sendMail: async () => { throw new Error(`Invalid login for ${PASS}`); } });
  await assert.rejects(sendEmail({ ...base, port: 465 }, "x", falha), (e) => !e.message.includes(PASS));
});
