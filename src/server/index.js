import express from "express";
import session from "express-session";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, saveConfig, configDir } from "./config.js";
import { setupRoutes, requireAuth } from "./auth.js";
import { hostGuard, toSet } from "./hostGuard.js";
import { createGo2rtc, isValidCameraUrl, GO2RTC_PORT, STREAM } from "./go2rtc.js";
import { attachWsProxy } from "./wsProxy.js";
import { checkCamera } from "./health.js";
import { findTailscaleIps, findTailscaleNames } from "./tailscale.js";
import { findLanIps } from "./lan.js";
import { buildXiongmaiUrl, subStreamUrl } from "./cameraUrl.js";
import { DIRECTIONS, cameraFromUrl, createPtz, isValidPresetName, isValidPresetToken } from "./onvif.js";
import { createWatch, formatAlert, publicAlerts, updateAlerts, sendTelegram, sendEmail } from "./alerts.js";
import { publicMotion, updateMotion } from "./motion.js";
import { createMotionWatch, fetchJpeg } from "./motionWatch.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.join(__dirname, "..", "web");

const config = loadConfig();

// Critério 5 do SPEC: nunca todas as interfaces. Loopback + IP do Tailscale (se houver);
// rede local só se o usuário ligar o modo rede local (ver applyLanMode).
const tailscaleIps = findTailscaleIps();
const listenHosts = ["127.0.0.1", ...tailscaleIps];
const allowedHosts = toSet(["localhost", ...listenHosts, ...(tailscaleIps.length ? findTailscaleNames() : [])]);

const go2rtc = createGo2rtc(configDir());
await go2rtc.start(config.cameraUrl);

const sessionMiddleware = session({
  secret: config.sessionSecret,
  name: "peephole.sid",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict" },
});

const app = express();
app.disable("x-powered-by");
app.use(hostGuard(allowedHosts));
app.use(sessionMiddleware);

// Fontes (OFL) são públicas pra tela de login usar; o static fica preso em web/fonts.
app.use("/fonts", express.static(path.join(webDir, "fonts"), { index: false, fallthrough: false, maxAge: "30d" }));
setupRoutes(app, config);
app.use(requireAuth(config));

// A URL da câmera tem senha dentro: o navegador só fica sabendo se existe ou não.
app.get("/api/camera", (req, res) => {
  res.json({ configured: Boolean(config.cameraUrl), sub: Boolean(subStreamUrl(config.cameraUrl)) });
});

app.post("/api/camera", express.json({ limit: "4kb" }), async (req, res) => {
  let url = String(req.body?.url || "").trim();
  if (!url && req.body?.host) {
    try {
      url = buildXiongmaiUrl(req.body);
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }
  }
  if (!isValidCameraUrl(url)) {
    return res.status(400).json({ error: "Use uma URL rtsp:// (ex.: rtsp://usuario:senha@192.168.1.10:554/...)" });
  }
  config.cameraUrl = url;
  saveConfig(config);
  ptz = null;
  snapSource = undefined;
  await go2rtc.start(url);
  res.json({ configured: true, sub: Boolean(subStreamUrl(url)) });
});

// Se o go2rtc caiu, sobe de novo e testa outra vez antes de dizer que falhou.
app.get("/api/camera/health", async (req, res) => {
  if (!config.cameraUrl) return res.json({ ok: false, error: "Nenhuma câmera cadastrada." });
  let result = await checkCamera();
  if (result.down) {
    await go2rtc.start(config.cameraUrl);
    result = { ...(await checkCamera()), restarted: true };
  }
  res.json(result);
});

// Reconectar: reinicia a conexão com a câmera (go2rtc) mesmo que pareça ok.
// Serve pra imagem congelada/atrasada. Um por vez, pra cliques repetidos não empilharem.
let reconnecting = null;
app.post("/api/camera/reconnect", async (req, res) => {
  if (!config.cameraUrl) return res.status(400).json({ ok: false, error: "Nenhuma câmera cadastrada." });
  reconnecting ??= go2rtc.start(config.cameraUrl).finally(() => (reconnecting = null));
  await reconnecting;
  res.json(await checkCamera());
});

// PTZ (lente que se mexe) via ONVIF. Recriado quando a câmera muda.
let ptz = null;
function getPtz() {
  if (!ptz) {
    const cam = config.cameraUrl && cameraFromUrl(config.cameraUrl);
    if (!cam) return null;
    ptz = createPtz(cam);
  }
  return ptz;
}
// Se a página sumir no meio do movimento, a lente para sozinha.
let autoStop = null;
function clearAutoStop() {
  clearTimeout(autoStop);
  autoStop = null;
}
const ptzError = (res) => (e) => res.status(502).json({ error: String(e.message || e).slice(0, 120) });

app.get("/api/ptz", async (req, res) => {
  const p = getPtz();
  if (!p) return res.json({ supported: false });
  try {
    const { supported } = await p.probe();
    res.json({ supported, presets: supported ? await p.presets() : [] });
  } catch {
    res.json({ supported: false });
  }
});

app.post("/api/ptz/move", express.json({ limit: "1kb" }), async (req, res) => {
  const p = getPtz();
  const dir = req.body?.dir;
  if (!p || typeof dir !== "string" || !Object.hasOwn(DIRECTIONS, dir)) return res.status(400).json({ error: "Direção inválida." });
  clearAutoStop();
  autoStop = setTimeout(() => p.stop().catch(() => {}), 5000);
  p.move(dir).then(() => res.json({ ok: true }), ptzError(res));
});

app.post("/api/ptz/stop", async (req, res) => {
  const p = getPtz();
  if (!p) return res.status(400).json({ error: "Nenhuma câmera." });
  clearAutoStop();
  p.stop().then(() => res.json({ ok: true }), ptzError(res));
});

app.post("/api/ptz/goto", express.json({ limit: "1kb" }), async (req, res) => {
  const p = getPtz();
  if (!p || !isValidPresetToken(req.body?.token)) return res.status(400).json({ error: "Posição inválida." });
  p.gotoPreset(req.body.token).then(() => res.json({ ok: true }), ptzError(res));
});

app.post("/api/ptz/presets", express.json({ limit: "1kb" }), async (req, res) => {
  const p = getPtz();
  if (!p || !isValidPresetName(req.body?.name)) return res.status(400).json({ error: "Dê um nome com letras (ex.: portão), até 32, sem < > & aspas." });
  try {
    await p.setPreset(req.body.name);
    res.json({ presets: await p.presets() });
  } catch (e) {
    ptzError(res)(e);
  }
});

// Avisos (câmera caiu / voltou). Desligado por padrão: sem canal ligado, nada roda.
const CHECK_EVERY_MS = 30_000;
const alertState = { lastError: null, lastSentAt: null };
let watch = null;
let watchTimer = null;
let checking = false;

const SENDERS = { telegram: sendTelegram, email: sendEmail };
async function notify(text, only) {
  const a = config.alerts || {};
  const errors = [];
  for (const [name, send] of Object.entries(SENDERS)) {
    if (only ? only !== name : !a[name]?.enabled) continue;
    try {
      await send(a[name], text);
      alertState.lastSentAt = Date.now();
    } catch (e) {
      errors.push(e.message); // já vem sem token/senha (scrub em alerts.js)
    }
  }
  alertState.lastError = errors.length ? errors.join(" · ") : null;
  if (errors.length) console.log(`Aviso não enviado: ${alertState.lastError}`);
  return errors;
}

async function watchTick() {
  if (!config.cameraUrl || checking) return;
  checking = true;
  try {
    let r = await checkCamera();
    if (r.down) {
      await go2rtc.start(config.cameraUrl); // o serviço de vídeo caiu, não a câmera
      r = await checkCamera();
    }
    const ev = watch.observe(r.ok);
    if (ev) await notify(formatAlert(ev));
  } finally {
    checking = false;
  }
}

function applyAlerts() {
  clearInterval(watchTimer);
  watchTimer = null;
  const a = config.alerts || {};
  if (!a.telegram?.enabled && !a.email?.enabled) return;
  watch = createWatch();
  watchTimer = setInterval(() => watchTick().catch(() => {}), CHECK_EVERY_MS);
}

const alertsView = () => ({ ...publicAlerts(config.alerts), lastError: alertState.lastError, lastSentAt: alertState.lastSentAt });

app.get("/api/alerts", (req, res) => res.json(alertsView()));

app.post("/api/alerts", express.json({ limit: "4kb" }), (req, res) => {
  try {
    config.alerts = updateAlerts(config.alerts, req.body);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
  saveConfig(config);
  applyAlerts();
  res.json(alertsView());
});

let testing = false;
app.post("/api/alerts/test", express.json({ limit: "1kb" }), async (req, res) => {
  const channel = req.body?.channel;
  if (!Object.hasOwn(SENDERS, channel)) return res.status(400).json({ error: "Canal inválido." });
  const pub = publicAlerts(config.alerts)[channel];
  if (channel === "telegram" ? !pub.tokenSet || !pub.chatId : !pub.passSet || !pub.to) {
    return res.status(400).json({ error: "Salve o canal antes de testar." });
  }
  if (testing) return res.status(429).json({ error: "Já tem um teste em andamento." });
  testing = true;
  try {
    const errors = await notify(formatAlert({ type: "test" }), channel);
    res.json(errors.length ? { ok: false, error: errors[0] } : { ok: true });
  } finally {
    testing = false;
  }
});

// Aviso de movimento em área marcada. A foto vem do ONVIF da câmera (leve); se a câmera
// não tiver, o go2rtc tira uma do vídeo (precisa do ffmpeg instalado e pesa mais).
let snapSource; // undefined = descobrir; string = endereço
async function grabFrame() {
  if (snapSource === undefined) {
    const uri = await getPtz()
      ?.snapshotUri()
      .catch(() => null);
    snapSource = uri || `http://127.0.0.1:${GO2RTC_PORT}/api/frame.jpeg?src=${STREAM}`;
  }
  return fetchJpeg(snapSource);
}
const motionWatch = createMotionWatch({
  getMotion: () => publicMotion(config.motion),
  grab: grabFrame,
  onAlert: (zone, at) => {
    const text = formatAlert({ type: "motion", zone: zone.name, at });
    console.log(text);
    notify(text).catch(() => {});
  },
});

app.get("/api/motion", (req, res) => res.json({ ...publicMotion(config.motion), ...motionWatch.live() }));

app.post("/api/motion", express.json({ limit: "4kb" }), (req, res) => {
  try {
    config.motion = updateMotion(config.motion, req.body);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
  saveConfig(config);
  res.json({ ...publicMotion(config.motion), ...motionWatch.live() });
});

// A tela de áreas chama isto a cada meio segundo: liga a calibração (área pisca, sem aviso).
app.get("/api/motion/live", (req, res) => {
  motionWatch.calibrate();
  res.json(motionWatch.live());
});

app.use(express.static(webDir));

const PORT = process.env.PEEPHOLE_PORT ? Number(process.env.PEEPHOLE_PORT) : 4173;

const servers = new Map();
function listenOn(host) {
  if (servers.has(host)) return;
  const server = http.createServer(app);
  attachWsProxy(server, { sessionMiddleware, allowedHosts });
  server.listen(PORT, host, () => console.log(`Peephole rodando em http://${host}:${PORT}`));
  servers.set(host, server);
}
function closeOn(host) {
  const server = servers.get(host);
  if (!server) return;
  server.close();
  server.closeAllConnections();
  servers.delete(host);
  console.log(`Peephole parou de escutar em ${host}`);
}

// Modo rede local: desligado por padrão. Serve pra TV sem app do Tailscale (Samsung, LG).
// Escuta só no IP privado do Wi-Fi/cabo; a senha e a allowlist continuam valendo.
let lanHosts = [];
function applyLanMode() {
  for (const host of lanHosts) {
    closeOn(host);
    allowedHosts.delete(host);
  }
  lanHosts = config.lanMode ? findLanIps() : [];
  for (const host of lanHosts) {
    allowedHosts.add(host);
    listenOn(host);
  }
}

app.get("/api/settings", (req, res) => {
  res.json({ lanMode: Boolean(config.lanMode), lanUrls: lanHosts.map((h) => `http://${h}:${PORT}`) });
});

app.post("/api/settings", express.json({ limit: "1kb" }), (req, res) => {
  if (typeof req.body?.lanMode !== "boolean") return res.status(400).json({ error: "lanMode precisa ser true/false." });
  config.lanMode = req.body.lanMode;
  saveConfig(config);
  applyLanMode();
  res.json({ lanMode: config.lanMode, lanUrls: lanHosts.map((h) => `http://${h}:${PORT}`) });
});

for (const host of listenHosts) listenOn(host);
applyLanMode();
applyAlerts();
motionWatch.start();
if (!tailscaleIps.length) {
  console.log("Tailscale não encontrado: acessível só neste computador. Instale o Tailscale pra abrir no celular/TV.");
}

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    go2rtc.stop();
    process.exit(0);
  });
}
process.on("exit", () => go2rtc.stop());
