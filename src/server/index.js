import express from "express";
import session from "express-session";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config.js";
import { setupRoutes, requireAuth } from "./auth.js";
import { hostGuard } from "./hostGuard.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.join(__dirname, "..", "web");

const config = loadConfig();

const app = express();
app.disable("x-powered-by");

app.use(hostGuard(["localhost", "127.0.0.1"]));

app.use(
  session({
    secret: config.sessionSecret,
    name: "peephole.sid",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "strict" },
  })
);

setupRoutes(app, config);
app.use(requireAuth(config));
app.use(express.static(webDir));

const PORT = process.env.PEEPHOLE_PORT ? Number(process.env.PEEPHOLE_PORT) : 4173;

// Critério 5 do SPEC: nunca 0.0.0.0. Só loopback por enquanto;
// a interface Tailscale entra numa tarefa seguinte.
const HOST = "127.0.0.1";

app.listen(PORT, HOST, () => {
  console.log(`Peephole rodando em http://${HOST}:${PORT}`);
});
