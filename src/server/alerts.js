import nodemailer from "nodemailer";
// Avisos de câmera caiu / voltou por Telegram e e-mail (specs/2026-12-18-avisos).
// A parte de regras é pura e testável; os envios recebem as dependências por parâmetro.

const FAILS_TO_DOWN = 2;
const DOWN_COOLDOWN_MS = 10 * 60_000;

// Estado da câmera a cada checagem. Devolve um evento só quando é pra avisar.
export function createWatch({ now = Date.now, failsToDown = FAILS_TO_DOWN, cooldownMs = DOWN_COOLDOWN_MS } = {}) {
  let fails = 0;
  let downSince = null;
  let isDown = false;
  let wentDownAt = null;
  let announced = false; // a queda atual foi avisada?
  let lastDownAlert = -Infinity;

  return {
    observe(ok) {
      const t = now();
      if (ok) {
        fails = 0;
        downSince = null;
        if (!isDown) return null;
        isDown = false;
        const ev = announced ? { type: "up", at: t, downForMs: t - wentDownAt } : null;
        announced = false;
        return ev;
      }
      if (fails === 0) downSince = t;
      fails++;
      if (isDown || fails < failsToDown) return null;
      isDown = true;
      wentDownAt = downSince;
      if (t - lastDownAlert < cooldownMs) return null;
      announced = true;
      lastDownAlert = t;
      return { type: "down", since: downSince };
    },
  };
}

const hhmm = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function duration(ms) {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "menos de 1 min";
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
}

// Texto curto e sem nada que identifique a casa: sem IP, sem URL, sem imagem.
export function formatAlert(ev, { clock = hhmm } = {}) {
  if (ev.type === "down") return `Peephole: câmera fora do ar desde ${clock(ev.since)}.`;
  if (ev.type === "up") return `Peephole: câmera voltou às ${clock(ev.at)} (fora por ${duration(ev.downForMs)}).`;
  if (ev.type === "motion") return `Peephole: movimento em ${ev.zone} às ${clock(ev.at)}.`;
  return "Peephole: aviso de teste. Se chegou, está tudo certo.";
}

const TOKEN_RE = /^\d{5,15}:[A-Za-z0-9_-]{30,64}$/;
const CHAT_RE = /^-?\d{1,20}$/;
const HOST_RE = /^(?=.{1,253}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const EMAIL_RE = /^[^\s@<>"]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const PORTS = [465, 587]; // 465 = TLS direto; 587 = STARTTLS obrigatório. Nada de SMTP aberto.

const str = (v, max = 254) => String(v ?? "").trim().slice(0, max);

// Valida o que veio da tela e devolve as configurações novas (com os segredos).
// Token/senha em branco = manter o que já estava salvo; a tela nunca recebe o valor de volta.
export function updateAlerts(current = {}, body = {}) {
  const next = structuredClone(current);

  if (body.telegram) {
    const b = body.telegram;
    const old = current.telegram || {};
    const token = str(b.token, 100) || old.token || "";
    const chatId = str(b.chatId, 32);
    const enabled = b.enabled === true;
    if (str(b.token, 100) && !TOKEN_RE.test(token)) throw new Error("Token do bot inválido (formato 123456:ABC...).");
    if (enabled && !token) throw new Error("Cole o token do bot pra ligar o Telegram.");
    if ((enabled || chatId) && !CHAT_RE.test(chatId)) throw new Error("Chat id inválido (só números, ex.: 123456789).");
    next.telegram = { enabled, token, chatId };
  }

  if (body.email) {
    const b = body.email;
    const old = current.email || {};
    const enabled = b.enabled === true;
    const host = str(b.host).toLowerCase();
    const port = Number(b.port);
    const user = str(b.user);
    const pass = str(b.pass, 200) || old.pass || "";
    const to = str(b.to);
    if (enabled || host || to) {
      if (!HOST_RE.test(host)) throw new Error("Servidor SMTP inválido (ex.: smtp.gmail.com).");
      if (!PORTS.includes(port)) throw new Error("Porta precisa ser 465 ou 587 (com criptografia).");
      if (!EMAIL_RE.test(to)) throw new Error("E-mail de destino inválido.");
    }
    if (enabled && (!user || !pass)) throw new Error("Preencha usuário e senha do e-mail.");
    next.email = { enabled, host, port: port || 465, user, pass, to };
  }
  return next;
}

// O que a tela pode ver: tudo menos o token e a senha.
export function publicAlerts(alerts = {}) {
  const t = alerts.telegram || {};
  const e = alerts.email || {};
  return {
    telegram: { enabled: Boolean(t.enabled), chatId: t.chatId || "", tokenSet: Boolean(t.token) },
    email: { enabled: Boolean(e.enabled), host: e.host || "", port: e.port || 465, user: e.user || "", to: e.to || "", passSet: Boolean(e.pass) },
  };
}

// Tira segredos de qualquer texto de erro antes de mostrar ou logar.
function scrub(message, secrets) {
  let out = String(message || "erro desconhecido");
  for (const s of secrets) if (s) out = out.split(s).join("***");
  return out.replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot***").slice(0, 160);
}

export async function sendTelegram({ token, chatId }, text, fetchImpl = fetch) {
  let res;
  try {
    res = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    throw new Error(`Telegram: ${scrub(e.cause?.message || e.message, [token])}`);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`Telegram: ${scrub(data.description || `HTTP ${res.status}`, [token])}`);
  }
}

export async function sendEmail({ host, port, user, pass, to }, text, createTransport = nodemailer.createTransport.bind(nodemailer)) {
  const transport = createTransport({
    host,
    port,
    secure: port === 465, // TLS desde o começo
    requireTLS: port !== 465, // 587: só segue se o STARTTLS der certo
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  try {
    await transport.sendMail({ from: user, to, subject: text.replace(/\.$/, "").slice(0, 80), text });
  } catch (e) {
    throw new Error(`E-mail: ${scrub(e.message, [pass, user])}`);
  }
}
