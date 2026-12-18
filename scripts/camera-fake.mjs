// Câmera RTSP de mentira (padrão de teste do ffmpeg) em rtsp://127.0.0.1:8554/fake.
// Serve pra testar sem câmera real e pra gravar demo sem mostrar a casa de ninguém.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const bin = path.join(root, "bin", "go2rtc_windows_amd64.exe");

// Cena noturna desenhada (muro, portão, um "carro" passando): parece câmera de segurança,
// mas não é casa de ninguém. É a imagem dos prints e vídeos de divulgação.
const bars = [840, 900, 960, 1020, 1080, 1140].map((x) => `drawbox=x=${x}:y=190:w=6:h=210:color=0x6a655c:t=fill`);
// O carro é um overlay (não drawbox): o overlay recalcula a posição a cada quadro, então ele anda.
// É o que faz o aviso de movimento disparar nos testes.
const scene = [
  "color=c=0x2c3238:s=1280x720:r=15",
  "drawbox=y=400:w=iw:h=320:color=0x4a4740:t=fill",
  "drawbox=x=0:y=560:w=iw:h=160:color=0x3a3936:t=fill",
  "drawbox=x=820:y=170:w=360:h=240:color=0x1f1e1b:t=fill",
  ...bars,
].join(",") + "[bg];color=c=0x6d7378:s=260x90:r=15[car];[bg][car]overlay=x='mod(t*90\\,1700)-300':y=575:shortest=1," + [
  "noise=alls=7:allf=t",
  "hue=s=0.25",
  "vignette=PI/4.5",
  "drawtext=fontfile='C\\:/Windows/Fonts/consola.ttf':text='CAM 01   camera-fake':x=28:y=24:fontsize=24:fontcolor=0xEFEAE0",
].join(",");

const source =
  `exec:ffmpeg -hide_banner -re -f lavfi -i "${scene}" ` +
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
