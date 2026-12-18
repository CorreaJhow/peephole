// Câmera RTSP de mentira (padrão de teste do ffmpeg) em rtsp://127.0.0.1:8554/fake.
// Serve pra testar sem câmera real e pra gravar demo sem mostrar a casa de ninguém.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const bin = path.join(root, "bin", "go2rtc_windows_amd64.exe");

const source =
  "exec:ffmpeg -hide_banner -re -f lavfi -i testsrc=size=1280x720:rate=15 " +
  "-c:v libx264 -preset ultrafast -tune zerolatency -g 15 -f rtsp {output}";

const config = [
  "api:",
  '  listen: ""',
  "rtsp:",
  '  listen: "127.0.0.1:8554"',
  "webrtc:",
  '  listen: ""',
  "srtp:",
  '  listen: ""',
  "streams:",
  `  fake: ${JSON.stringify(source)}`,
].join("\n");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "peephole-fake-"));
const file = path.join(dir, "fake.yaml");
fs.writeFileSync(file, config);

console.log("Câmera fake em rtsp://127.0.0.1:8554/fake (Ctrl+C pra parar)");
spawn(bin, ["-config", file], { stdio: "inherit" });
