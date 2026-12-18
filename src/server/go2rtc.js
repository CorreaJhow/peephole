import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BIN = path.join(root, "bin", "go2rtc_windows_amd64.exe");

export const GO2RTC_PORT = Number(process.env.PEEPHOLE_GO2RTC_PORT || 1984);
export const STREAM = "cam";

// Só rtsp(s):// — o go2rtc aceita fontes como "exec:" que rodam comando na máquina.
export function isValidCameraUrl(value) {
  try {
    const u = new URL(value);
    return (u.protocol === "rtsp:" || u.protocol === "rtsps:") && Boolean(u.hostname);
  } catch {
    return false;
  }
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
  return lines.join("\n") + "\n";
}

export function createGo2rtc(configDir) {
  const configFile = path.join(configDir, "go2rtc.generated.yaml");
  let child = null;

  function start(cameraUrl) {
    stop();
    fs.writeFileSync(configFile, buildConfig(cameraUrl), { mode: 0o600 });
    child = spawn(BIN, ["-config", configFile], { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    child.stderr.on("data", (d) => process.stderr.write(`[go2rtc] ${d}`));
    child.on("exit", () => (child = null));
  }

  function stop() {
    if (child) child.kill();
    child = null;
  }

  return { start, stop, isRunning: () => child !== null };
}
