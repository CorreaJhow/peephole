import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.join(__dirname, "..", "web");

const app = express();
app.use(express.static(webDir));

const PORT = process.env.PEEPHOLE_PORT ? Number(process.env.PEEPHOLE_PORT) : 4173;

// Critério 5 do SPEC: nunca 0.0.0.0. Só loopback por enquanto;
// a interface Tailscale entra numa tarefa seguinte.
const HOST = "127.0.0.1";

app.listen(PORT, HOST, () => {
  console.log(`Peephole rodando em http://${HOST}:${PORT}`);
});
