import jpeg from "jpeg-js";
import { createDetector, createCooldown, downscaleGray, inSchedule } from "./motion.js";
// Laço do aviso de movimento: pede uma foto à câmera, compara com a anterior e avisa.
// A foto só existe na memória, entre um quadro e o próximo: nada vai pro disco nem pra fora.

const COOLDOWN_MS = 5 * 60_000; // no máximo 1 aviso a cada 5 min por área
const CALIBRATE_MS = 10_000; // a tela de áreas pede "ao vivo" de tempos em tempos; parou, acaba
const MAX_BYTES = 5 * 1024 * 1024;

// O endereço da foto pode ter usuário e senha (Xiongmai): nenhuma mensagem de erro o repete.
export async function fetchJpeg(url, { fetchImpl = fetch, timeoutMs = 3000, maxBytes = MAX_BYTES } = {}) {
  let res;
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "error" });
  } catch {
    throw new Error("A câmera não respondeu.");
  }
  if (!res.ok) throw new Error(`A câmera recusou a foto (HTTP ${res.status}).`);
  if (Number(res.headers.get("content-length")) > maxBytes) throw new Error("Foto grande demais.");
  const chunks = [];
  let size = 0;
  for await (const c of res.body) {
    size += c.length;
    if (size > maxBytes) throw new Error("Foto grande demais.");
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

function decodeJpeg(buf) {
  return jpeg.decode(buf, { useTArray: true, formatAsRGBA: false, maxResolutionInMP: 12, maxMemoryUsageInMB: 64 });
}

// Parado: 1 foto a cada 1,25 s (decodificar o JPEG é o que pesa). Algo mexendo numa área: 2/s até confirmar.
export function createMotionWatch({ getMotion, grab, decode = decodeJpeg, onAlert, now = Date.now, idleMs = 1250, busyMs = 500 }) {
  let detector = null;
  let detectorKey = "";
  const cooldown = createCooldown(COOLDOWN_MS, now);
  let calibrateUntil = 0;
  let active = [];
  let error = null;
  let timer = null;
  let running = false;

  // Devolve true se pediu foto (pra saber quanto esperar até a próxima).
  async function tick() {
    const m = getMotion();
    const calibrating = now() < calibrateUntil;
    const armed = m.enabled && m.zones.length > 0 && inSchedule(m.schedule, new Date());
    if (!m.zones.length || (!armed && !calibrating)) {
      active = [];
      detector = null; // recomeça do zero quando voltar, sem comparar com foto velha
      return false;
    }
    if (!detector || detectorKey !== m.sensitivity) {
      detector = createDetector({ sensitivity: m.sensitivity, now, gapMs: 2500 });
      detectorKey = m.sensitivity;
    }
    try {
      const img = decode(await grab());
      const r = detector.push(downscaleGray(img.data, img.width, img.height), m.zones);
      active = r.active;
      error = null;
      if (armed && !calibrating) {
        for (const id of r.fired) {
          const zone = m.zones.find((z) => z.id === id);
          if (zone && cooldown.take(id)) onAlert(zone, now());
        }
      }
    } catch (e) {
      active = [];
      // Só as mensagens que nós mesmos escrevemos passam; o resto vira genérico.
      error = /^(A câmera|Foto grande)/.test(e?.message) ? e.message : "A câmera não mandou a foto.";
    }
    return true;
  }

  async function loop() {
    if (!running) return;
    const t0 = Date.now();
    const grabbed = await tick().catch(() => false);
    if (!running) return;
    const every = active.length ? busyMs : idleMs;
    timer = setTimeout(loop, grabbed ? Math.max(50, every - (Date.now() - t0)) : 2000);
  }

  return {
    tick,
    start() {
      if (running) return;
      running = true;
      loop();
    },
    stop() {
      running = false;
      clearTimeout(timer);
    },
    calibrate() {
      calibrateUntil = now() + CALIBRATE_MS;
    },
    live: () => ({ active, error, calibrating: now() < calibrateUntil }),
  };
}
