import { GO2RTC_PORT, STREAM } from "./go2rtc.js";

const CODECS = "avc1.640029,avc1.64002A,avc1.640033,hvc1.1.6.L153.B0,mp4a.40.2,mp4a.40.5,flac,opus";

// Saudável = chegou vídeo de verdade da câmera dentro do prazo.
export function checkCamera({ timeoutMs = 8000 } = {}) {
  const started = Date.now();
  return new Promise((resolve) => {
    let ws;
    let finished = false;
    const done = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try {
        ws?.close();
      } catch {}
      resolve({ ...result, ms: Date.now() - started });
    };
    const timer = setTimeout(() => done({ ok: false, error: "A câmera não mandou vídeo a tempo." }), timeoutMs);

    const down = { ok: false, down: true, error: "Serviço de vídeo fora do ar." };
    try {
      ws = new WebSocket(`ws://127.0.0.1:${GO2RTC_PORT}/api/ws?src=${STREAM}`);
    } catch {
      return done(down);
    }
    ws.onopen = () => ws.send(JSON.stringify({ type: "mse", value: CODECS }));
    ws.onerror = () => done(down);
    ws.onmessage = (ev) => {
      if (typeof ev.data !== "string") return done({ ok: true });
      const msg = safeJson(ev.data);
      if (msg?.type === "error") done({ ok: false, error: maskCredentials(String(msg.value)) });
    };
  });
}

// Mensagem de erro do go2rtc pode trazer a URL com usuário e senha da câmera.
export function maskCredentials(text) {
  return text.replace(/(\w+:\/\/)[^/@\s]+@/g, "$1***@");
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
