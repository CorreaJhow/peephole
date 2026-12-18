import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { subStreamUrl } from "./cameraUrl.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BIN = path.join(root, "bin", "go2rtc_windows_amd64.exe");

export const GO2RTC_PORT = Number(process.env.PEEPHOLE_GO2RTC_PORT || 1984);
export const STREAM = "cam";
export const SUB_STREAM = "cam_sub"; // fluxo leve (modo economia), só se a câmera tiver

// Só rtsp(s):// — o go2rtc aceita fontes como "exec:" que rodam comando na máquina.
export function isValidCameraUrl(value) {
  try {
    const u = new URL(value);
    return (u.protocol === "rtsp:" || u.protocol === "rtsps:") && Boolean(u.hostname);
  } catch {
    return false;
  }
}

// O go2rtc loga a URL da câmera inteira, com usuário e senha: tira antes de escrever.
export function maskCredentials(text) {
  return String(text).replace(/(rtsps?:\/\/)[^\s/"']*@/gi, "$1***@");
}

// Strings JSON são escalares YAML válidos: evita injeção de YAML pela URL.
export function buildConfig(cameraUrl) {
  const lines = [
    "api:",
    `  listen: ${JSON.stringify(`127.0.0.1:${GO2RTC_PORT}`)}`,
    "rtsp:",
    '  listen: ""',
    "webrtc:",
    '  listen: ""',
    "srtp:",
    '  listen: ""',
    "log:",
    "  level: warn",
    "streams:",
  ];
  if (cameraUrl) lines.push(`  ${STREAM}: ${JSON.stringify(cameraUrl)}`);
  const sub = subStreamUrl(cameraUrl);
  if (sub) lines.push(`  ${SUB_STREAM}: ${JSON.stringify(sub)}`);
  return lines.join("\n") + "\n";
}

export function createGo2rtc(configDir) {
  const configFile = path.join(configDir, "go2rtc.generated.yaml");
  const pidFile = path.join(configDir, "go2rtc.pid");
  let child = null;

  // Se o Peephole morreu à força, o go2rtc antigo ficou órfão segurando a porta e a câmera.
  async function killOrphan() {
    let pid;
    try {
      pid = Number(fs.readFileSync(pidFile, "utf8"));
    } catch {
      return;
    }
    const list = execFileSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { encoding: "utf8" });
    if (!list.includes(path.basename(BIN))) return;
    try {
      process.kill(pid);
    } catch {
      return;
    }
    for (let i = 0; i < 30 && isAlive(pid); i++) await new Promise((r) => setTimeout(r, 100));
  }

  // Espera o processo antigo sair antes de subir o novo, senão a porta ainda está ocupada.
  async function start(cameraUrl) {
    await stop();
    await killOrphan();
    fs.writeFileSync(configFile, buildConfig(cameraUrl), { mode: 0o600 });
    const proc = spawn(BIN, ["-config", configFile], { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    // Linha a linha: um pedaço cortado no meio da URL escaparia da máscara.
    let pending = "";
    proc.stderr.setEncoding("utf8");
    proc.stderr.on("data", (d) => {
      const lines = (pending + d).split("\n");
      pending = lines.pop().slice(-4096);
      for (const l of lines) process.stderr.write(`[go2rtc] ${maskCredentials(l)}\n`);
    });
    proc.on("exit", () => {
      if (child === proc) child = null;
    });
    fs.writeFileSync(pidFile, String(proc.pid));
    child = proc;
    await waitForPort(GO2RTC_PORT, 5000);
  }

  function stop() {
    const proc = child;
    child = null;
    if (!proc || proc.exitCode !== null) return Promise.resolve();
    return new Promise((resolve) => {
      proc.once("exit", resolve);
      proc.kill();
    });
  }

  return { start, stop };
}

async function waitForPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const open = await new Promise((resolve) => {
      const s = net.connect(port, "127.0.0.1");
      s.once("connect", () => (s.destroy(), resolve(true)));
      s.once("error", () => (s.destroy(), resolve(false)));
    });
    if (open) return;
    await new Promise((r) => setTimeout(r, 150));
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
