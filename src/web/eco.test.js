import { test } from "node:test";
import assert from "node:assert/strict";
import { createWakeLock } from "./eco.js";

function fakes() {
  const doc = new EventTarget();
  doc.hidden = false;
  const log = [];
  const nav = {
    wakeLock: {
      async request() {
        const s = new EventTarget();
        s.released = false;
        s.release = async () => {
          s.released = true;
          log.push("release");
          s.dispatchEvent(new Event("release"));
        };
        log.push("request");
        return s;
      },
    },
  };
  const setHidden = async (h) => {
    doc.hidden = h;
    doc.dispatchEvent(new Event("visibilitychange"));
    await new Promise((r) => setTimeout(r));
  };
  return { doc, nav, log, setHidden };
}

test("modo economia: segura a tela só ligado e com a página visível", async () => {
  const { doc, nav, log, setHidden } = fakes();
  const wl = createWakeLock(doc, nav);
  await setHidden(false);
  assert.deepEqual(log, []); // desligado não pede nada
  await wl.set(true);
  assert.deepEqual(log, ["request"]);
  await setHidden(true);
  assert.deepEqual(log, ["request", "release"]); // página sumiu: solta
  await setHidden(false);
  assert.deepEqual(log, ["request", "release", "request"]); // voltou: pede de novo
  await wl.set(false);
  assert.deepEqual(log, ["request", "release", "request", "release"]);
});

test("modo economia: navegador sem Wake Lock não quebra", async () => {
  const { doc } = fakes();
  const wl = createWakeLock(doc, {});
  await wl.set(true);
});
