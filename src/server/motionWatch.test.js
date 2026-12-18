import { test } from "node:test";
import assert from "node:assert/strict";
import { createMotionWatch, fetchJpeg } from "./motionWatch.js";

const W = 160;
const H = 120;
// "Foto" RGB já decodificada; o objeto claro anda pra direita a cada quadro.
function rgb(step) {
  const data = new Uint8Array(W * H * 3).fill(80);
  if (step !== null) {
    for (let y = 10; y < 40; y++) for (let x = 5 + step * 6; x < 35 + step * 6; x++) data.fill(220, (y * W + x) * 3, (y * W + x) * 3 + 3);
  }
  return { width: W, height: H, data };
}

function setup(motion, { moving = true } = {}) {
  let t = 0;
  let step = 0;
  const alerts = [];
  let grabs = 0;
  const watch = createMotionWatch({
    getMotion: () => motion,
    grab: async () => {
      grabs++;
      return moving ? step++ : null;
    },
    decode: (s) => rgb(s),
    onAlert: (zone, at) => alerts.push({ zone: zone.name, at }),
    now: () => t,
  });
  const run = async (n) => {
    for (let i = 0; i < n; i++) {
      await watch.tick();
      t += 500;
    }
  };
  return { watch, alerts, run, grabs: () => grabs };
}

const ON = { enabled: true, sensitivity: "medium", schedule: null, zones: [{ id: "a1", name: "Portão", x: 0, y: 0, w: 0.6, h: 0.5 }] };

test("movimento na área vira um aviso com o nome da área", async () => {
  const { alerts, run } = setup(ON);
  await run(12);
  assert.deepEqual(
    alerts.map((a) => a.zone),
    ["Portão"],
  );
});

test("desligado: nem pede foto pra câmera", async () => {
  const { run, grabs } = setup({ ...ON, enabled: false });
  await run(5);
  assert.equal(grabs(), 0);
});

test("fora do horário: não pede foto", async () => {
  const now = new Date();
  const h = (now.getHours() + 2) % 24;
  const p = (n) => String(n).padStart(2, "0");
  const { run, grabs } = setup({ ...ON, schedule: { from: `${p(h)}:00`, to: `${p((h + 1) % 24)}:00` } });
  await run(5);
  assert.equal(grabs(), 0);
});

test("calibrando: a área acende, mas nenhum aviso sai (mesmo desligado)", async () => {
  const { watch, alerts, run } = setup({ ...ON, enabled: false });
  watch.calibrate();
  await run(12);
  assert.deepEqual(alerts, []);
  assert.deepEqual(watch.live().active, ["a1"]);
});

test("câmera não responde: não quebra e o erro não leva o endereço da foto", async () => {
  const watch = createMotionWatch({
    getMotion: () => ON,
    grab: async () => {
      throw new Error("falhou http://192.168.1.130/webcapture.jpg?user=admin&password=s3gredo");
    },
    onAlert: () => {},
  });
  await watch.tick();
  assert.ok(watch.live().error);
  assert.doesNotMatch(watch.live().error, /s3gredo|admin|192\.168/);
});

test("foto grande demais é recusada", async () => {
  const big = new Uint8Array(6 * 1024 * 1024);
  const fetchImpl = async () => new Response(big, { status: 200, headers: { "content-type": "image/jpeg" } });
  await assert.rejects(fetchJpeg("http://x/y", { fetchImpl }), /grande/);
});
