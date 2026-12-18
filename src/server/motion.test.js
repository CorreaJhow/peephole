import { test } from "node:test";
import assert from "node:assert/strict";
import { createDetector, createCooldown, inSchedule, updateMotion, publicMotion, downscaleGray } from "./motion.js";
import { formatAlert } from "./alerts.js";

const W = 80;
const H = 60;
// Quadro cinza com ruído leve e, se pedido, um "objeto" claro em (ox, oy).
function frame({ base = 90, ox = null, oy = 10, size = 10, seed = 1 } = {}) {
  const data = new Uint8Array(W * H);
  let s = seed;
  for (let i = 0; i < data.length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    data[i] = base + (s % 7) - 3;
  }
  if (ox !== null) {
    for (let y = oy; y < oy + size; y++) for (let x = ox; x < ox + size; x++) data[y * W + x] = 200;
  }
  return { data, width: W, height: H };
}

const ZONE = { id: "z1", name: "Portão", x: 0, y: 0, w: 0.5, h: 0.5 }; // quadrante de cima à esquerda

function run(frames, zones = [ZONE], sensitivity = "medium") {
  let t = 0;
  const d = createDetector({ sensitivity, now: () => t });
  const out = [];
  for (const f of frames) {
    out.push(d.push(f, zones));
    t += 500;
  }
  return out;
}

test("imagem parada não dispara nada", () => {
  const out = run(Array.from({ length: 10 }, (_, i) => frame({ seed: i + 1 })));
  assert.ok(out.every((r) => r.active.length === 0 && r.fired.length === 0));
});

test("movimento dentro da área por 2 s dispara uma vez só", () => {
  const frames = Array.from({ length: 10 }, (_, i) => frame({ ox: 2 + i * 3, seed: i + 1 }));
  const out = run(frames);
  const fired = out.flatMap((r, i) => r.fired.map(() => i));
  assert.equal(fired.length, 1);
  assert.ok(fired[0] >= 4, `disparou cedo demais, no quadro ${fired[0]}`); // ~2 s a 2 quadros/s
  assert.deepEqual(out[2].active, ["z1"]);
});

test("movimento fora da área não dispara", () => {
  const frames = Array.from({ length: 10 }, (_, i) => frame({ ox: 42 + i * 3, oy: 40, seed: i + 1 }));
  const out = run(frames);
  assert.ok(out.every((r) => r.fired.length === 0 && r.active.length === 0));
});

test("troca de luz da imagem inteira (modo noturno) é ignorada", () => {
  const frames = [frame({ seed: 1 }), ...Array.from({ length: 6 }, (_, i) => frame({ base: i % 2 ? 90 : 170, seed: i + 2 }))];
  const out = run(frames);
  assert.ok(out.every((r) => r.fired.length === 0 && r.active.length === 0));
});

test("piscada de um quadro só não dispara", () => {
  const frames = [frame({ seed: 1 }), frame({ seed: 2 }), frame({ ox: 5, seed: 3 }), ...Array.from({ length: 6 }, (_, i) => frame({ seed: i + 4 }))];
  const out = run(frames);
  assert.ok(out.every((r) => r.fired.length === 0));
});

test("sensibilidade baixa ignora objeto pequeno que a alta pega", () => {
  const frames = Array.from({ length: 10 }, (_, i) => frame({ ox: 2 + i * 2, size: 3, seed: i + 1 }));
  assert.ok(run(frames, [ZONE], "low").every((r) => r.fired.length === 0));
  assert.ok(run(frames, [ZONE], "high").some((r) => r.fired.length === 1));
});

test("reduz a foto pra cinza pequeno", () => {
  // RGB 8x4 com largura-alvo 2 → fator 4 → 2x1
  const rgb = new Uint8Array(8 * 4 * 3).fill(255);
  const g = downscaleGray(rgb, 8, 4, 2);
  assert.equal(g.width, 2);
  assert.equal(g.height, 1);
  assert.equal(g.data[0], 255);
});

test("anti-spam: no máximo 1 aviso a cada 5 min por área", () => {
  let t = 0;
  const c = createCooldown(5 * 60_000, () => t);
  assert.equal(c.take("z1"), true);
  assert.equal(c.take("z1"), false);
  assert.equal(c.take("z2"), true);
  t = 5 * 60_000;
  assert.equal(c.take("z1"), true);
});

test("horário: sem horário vale o dia todo; 22:00–06:00 vira a meia-noite", () => {
  const at = (h, m = 0) => new Date(2026, 11, 18, h, m);
  assert.equal(inSchedule(null, at(14)), true);
  const night = { from: "22:00", to: "06:00" };
  assert.equal(inSchedule(night, at(23)), true);
  assert.equal(inSchedule(night, at(3)), true);
  assert.equal(inSchedule(night, at(6)), false);
  assert.equal(inSchedule(night, at(14)), false);
  const day = { from: "08:00", to: "18:00" };
  assert.equal(inSchedule(day, at(8)), true);
  assert.equal(inSchedule(day, at(18)), false);
});

test("áreas: até 3, coordenadas 0–1, nome curto", () => {
  const ok = updateMotion(undefined, {
    enabled: true,
    sensitivity: "high",
    schedule: { from: "22:00", to: "06:00" },
    zones: [{ name: " Portão ", x: 0.1, y: 0.2, w: 0.3, h: 0.4 }],
  });
  assert.equal(ok.enabled, true);
  assert.equal(ok.zones[0].name, "Portão");
  assert.match(ok.zones[0].id, /^[a-z0-9]{1,12}$/);
  const bad = [
    { zones: Array.from({ length: 4 }, () => ({ name: "a", x: 0, y: 0, w: 0.1, h: 0.1 })) },
    { zones: [{ name: "a", x: -0.1, y: 0, w: 0.1, h: 0.1 }] },
    { zones: [{ name: "a", x: 0.8, y: 0, w: 0.5, h: 0.1 }] },
    { zones: [{ name: "", x: 0, y: 0, w: 0.1, h: 0.1 }] },
    { zones: [{ name: "x".repeat(21), x: 0, y: 0, w: 0.1, h: 0.1 }] },
    { zones: [{ name: "<b>", x: 0, y: 0, w: 0.1, h: 0.1 }] },
    { sensitivity: "max" },
    { schedule: { from: "25:00", to: "06:00" } },
  ];
  for (const b of bad) assert.throws(() => updateMotion(undefined, { zones: [], ...b }), undefined, JSON.stringify(b));
});

test("desligado por padrão", () => {
  const m = publicMotion(undefined);
  assert.equal(m.enabled, false);
  assert.deepEqual(m.zones, []);
});

test("mensagem de movimento leva só o nome da área e o horário", () => {
  const text = formatAlert({ type: "motion", zone: "Portão", at: 0 }, { clock: () => "21:04" });
  assert.equal(text, "Peephole: movimento em Portão às 21:04.");
  assert.doesNotMatch(text, /\d+\.\d+\.\d+\.\d+|rtsp|http/);
});
