import express from "express";
import session from "express-session";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, saveConfig, configDir } from "./config.js";
import { setupRoutes, requireAuth } from "./auth.js";
import { hostGuard, toSet } from "./hostGuard.js";
import { createGo2rtc, isValidCameraUrl } from "./go2rtc.js";
import { attachWsProxy } from "./wsProxy.js";
import { checkCamera } from "./health.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.join(__dirname, "..", "web");

const config = loadConfig();
const allowedHosts = toSet(["localhost", "127.0.0.1"]);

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

setupRoutes(app, config);
app.use(requireAuth(config));

// A URL da câmera tem senha dentro: o navegador só fica sabendo se existe ou não.
app.get("/api/camera", (req, res) => {
  res.json({ configured: Boolean(config.cameraUrl) });
});

app.post("/api/camera", express.json({ limit: "4kb" }), async (req, res) => {
  const url = String(req.body?.url || "").trim();
  if (!isValidCameraUrl(url)) {
    return res.status(400).json({ error: "Use uma URL rtsp:// (ex.: rtsp://usuario:senha@192.168.1.10:554/...)" });
  }
  config.cameraUrl = url;
  saveConfig(config);
  await go2rtc.start(url);
  res.json({ configured: true });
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

app.use(express.static(webDir));

const PORT = process.env.PEEPHOLE_PORT ? Number(process.env.PEEPHOLE_PORT) : 4173;

// Critério 5 do SPEC: nunca 0.0.0.0. Só loopback por enquanto;
// a interface Tailscale entra numa tarefa seguinte.
const HOST = "127.0.0.1";

const server = http.createServer(app);
attachWsProxy(server, { sessionMiddleware, allowedHosts });

server.listen(PORT, HOST, () => {
  console.log(`Peephole rodando em http://${HOST}:${PORT}`);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    go2rtc.stop();
    process.exit(0);
  });
}
process.on("exit", () => go2rtc.stop());
