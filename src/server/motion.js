import crypto from "node:crypto";
// Aviso de movimento numa área marcada (specs/2026-12-18-area-marcada).
// Tudo aqui é puro e testável: recebe quadros em cinza já pequenos, devolve quais áreas
// estão se mexendo e quais acabaram de completar o tempo mínimo pra virar aviso.

// pixel: quanto um ponto precisa mudar (0–255) pra contar; frac: fração da área que precisa mudar.
const LEVELS = {
  low: { pixel: 35, frac: 0.06 },
  medium: { pixel: 22, frac: 0.03 },
  high: { pixel: 14, frac: 0.008 },
};
const GLOBAL_FRAC = 0.5; // mudou mais da metade da imagem: é luz/modo noturno, não movimento
const HOLD_MS = 2000; // o movimento precisa durar isso pra virar aviso
const GAP_MS = 1000; // um quadro parado no meio não zera a contagem

export function createDetector({ sensitivity = "medium", now = Date.now, gapMs = GAP_MS } = {}) {
  const level = LEVELS[sensitivity] || LEVELS.medium;
  let prev = null;
  const states = new Map(); // id → { since, last, fired }

  return {
    push(f, zones) {
      const t = now();
      const empty = { active: [], fired: [] };
      if (!prev || prev.width !== f.width || prev.height !== f.height) {
        prev = f;
        states.clear();
        return empty;
      }
      const { width: w, height: h } = f;
      const changed = new Uint8Array(w * h);
      let total = 0;
      for (let i = 0; i < changed.length; i++) {
        if (Math.abs(f.data[i] - prev.data[i]) > level.pixel) {
          changed[i] = 1;
          total++;
        }
      }
      prev = f;
      if (total / changed.length > GLOBAL_FRAC) {
        states.clear();
        return empty;
      }

      const active = [];
      const fired = [];
      for (const z of zones) {
        const x0 = Math.floor(z.x * w);
        const y0 = Math.floor(z.y * h);
        const x1 = Math.min(w, Math.ceil((z.x + z.w) * w));
        const y1 = Math.min(h, Math.ceil((z.y + z.h) * h));
        let n = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) n += changed[y * w + x];
        const area = Math.max(1, (x1 - x0) * (y1 - y0));
        const st = states.get(z.id) || { since: null, last: null, fired: false };
        if (n / area >= level.frac) {
          active.push(z.id);
          if (st.since === null) st.since = t;
          st.last = t;
          if (!st.fired && t - st.since >= HOLD_MS) {
            st.fired = true;
            fired.push(z.id);
          }
        } else if (st.last === null || t - st.last > gapMs) {
          st.since = null;
          st.last = null;
          st.fired = false;
        }
        states.set(z.id, st);
      }
      return { active, fired };
    },
  };
}

// Foto RGB → cinza pequeno (média por bloco). Pequeno = rápido e ignora ruído fino.
export function downscaleGray(rgb, w, h, targetWidth = 160) {
  const f = Math.max(1, Math.floor(w / targetWidth));
  const ow = Math.floor(w / f);
  const oh = Math.floor(h / f);
  const out = new Uint8Array(ow * oh);
  const n = f * f;
  for (let oy = 0; oy < oh; oy++) {
    for (let ox = 0; ox < ow; ox++) {
      let sum = 0;
      for (let y = oy * f; y < oy * f + f; y++) {
        for (let x = ox * f; x < ox * f + f; x++) {
          const i = (y * w + x) * 3;
          sum += (rgb[i] * 77 + rgb[i + 1] * 150 + rgb[i + 2] * 29) >> 8;
        }
      }
      out[oy * ow + ox] = Math.round(sum / n);
    }
  }
  return { data: out, width: ow, height: oh };
}

export function createCooldown(ms, now = Date.now) {
  const last = new Map();
  return {
    take(key) {
      const t = now();
      if (last.has(key) && t - last.get(key) < ms) return false;
      last.set(key, t);
      return true;
    },
  };
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const minutes = (s) => {
  const [, h, m] = s.match(TIME_RE);
  return Number(h) * 60 + Number(m);
};

// Sem horário = o dia todo. "22:00–06:00" vira a meia-noite.
export function inSchedule(schedule, date = new Date()) {
  if (!schedule) return true;
  const m = date.getHours() * 60 + date.getMinutes();
  const from = minutes(schedule.from);
  const to = minutes(schedule.to);
  if (from === to) return true;
  return from < to ? m >= from && m < to : m >= from || m < to;
}

const DEFAULTS = { enabled: false, sensitivity: "medium", schedule: null, zones: [] };
const ID_RE = /^[a-z0-9]{1,12}$/;
const NAME_BAD = /[\u0000-\u001f<>&"']/;
const MAX_ZONES = 3;
const round = (n) => Math.round(n * 10000) / 10000;

function zoneFrom(z) {
  const name = String(z?.name ?? "").trim();
  if (!name || name.length > 20 || NAME_BAD.test(name)) throw new Error("Dê um nome de até 20 letras pra área (sem < > & aspas).");
  const [x, y, w, h] = ["x", "y", "w", "h"].map((k) => Number(z?.[k]));
  const ok = [x, y, w, h].every(Number.isFinite) && x >= 0 && y >= 0 && w >= 0.01 && h >= 0.01 && x + w <= 1.0001 && y + h <= 1.0001;
  if (!ok) throw new Error("Área fora da imagem.");
  const id = typeof z?.id === "string" && ID_RE.test(z.id) ? z.id : crypto.randomBytes(4).toString("hex");
  return { id, name, x: round(x), y: round(y), w: round(Math.min(w, 1 - x)), h: round(Math.min(h, 1 - y)) };
}

// Valida o que veio da tela. Campo ausente = mantém o que estava.
export function updateMotion(current, body = {}) {
  const next = { ...DEFAULTS, ...(current || {}) };
  if (body.enabled !== undefined) next.enabled = body.enabled === true;
  if (body.sensitivity !== undefined) {
    if (!Object.hasOwn(LEVELS, body.sensitivity)) throw new Error("Sensibilidade inválida.");
    next.sensitivity = body.sensitivity;
  }
  if (body.schedule !== undefined) {
    const s = body.schedule;
    if (s === null) next.schedule = null;
    else if (TIME_RE.test(s?.from) && TIME_RE.test(s?.to)) next.schedule = { from: s.from, to: s.to };
    else throw new Error("Horário inválido (use 22:00 e 06:00, por exemplo).");
  }
  if (body.zones !== undefined) {
    if (!Array.isArray(body.zones) || body.zones.length > MAX_ZONES) throw new Error(`No máximo ${MAX_ZONES} áreas.`);
    next.zones = body.zones.map(zoneFrom);
  }
  return next;
}

export const publicMotion = (m) => ({ ...DEFAULTS, ...(m || {}) });
