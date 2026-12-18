import { test } from "node:test";
import assert from "node:assert/strict";
import { buildXiongmaiUrl, subStreamUrl } from "./cameraUrl.js";
import { isValidCameraUrl } from "./go2rtc.js";

test("mesma senha nos dois lugares", () => {
  const url = buildXiongmaiUrl({ host: "192.168.1.130", password: "abc12" });
  assert.equal(url, "rtsp://admin:abc12@192.168.1.130:554/user=admin&password=abc12&channel=1&stream=0.sdp");
  assert.ok(isValidCameraUrl(url));
});

test("senha com caractere especial é codificada (não quebra a URL)", () => {
  const url = buildXiongmaiUrl({ host: "192.168.1.130", password: "a@b:c&d#" });
  assert.ok(url.startsWith("rtsp://admin:a%40b%3Ac%26d%23@192.168.1.130:554/"));
  assert.equal(new URL(url).hostname, "192.168.1.130");
});

test("rejeita host com lixo (injeção de caminho/credencial)", () => {
  for (const host of ["", "1.2.3.4/x", "evil@1.2.3.4", "a b", "exec:calc"]) {
    assert.throws(() => buildXiongmaiUrl({ host, password: "x" }), /IP inválido/, host);
  }
});

test("canal e qualidade só valores válidos", () => {
  assert.throws(() => buildXiongmaiUrl({ host: "1.2.3.4", channel: "1&x=y" }));
  assert.throws(() => buildXiongmaiUrl({ host: "1.2.3.4", stream: 5 }));
  assert.match(buildXiongmaiUrl({ host: "1.2.3.4", channel: 2, stream: 1 }), /channel=2&stream=1\.sdp$/);
});

test("substream: acha o fluxo leve das marcas comuns e nada nas outras", () => {
  const xm = buildXiongmaiUrl({ host: "1.2.3.4", password: "p" });
  assert.match(subStreamUrl(xm), /&stream=1\.sdp$/);
  assert.equal(subStreamUrl("rtsp://u:p@1.2.3.4:554/Streaming/Channels/101"), "rtsp://u:p@1.2.3.4:554/Streaming/Channels/102");
  assert.equal(subStreamUrl("rtsp://u:p@1.2.3.4/cam/realmonitor?channel=1&subtype=0"), "rtsp://u:p@1.2.3.4/cam/realmonitor?channel=1&subtype=1");
  assert.equal(subStreamUrl(buildXiongmaiUrl({ host: "1.2.3.4", stream: 1 })), null); // já é o leve
  assert.equal(subStreamUrl("rtsp://127.0.0.1:8554/fake"), null);
  assert.equal(subStreamUrl(undefined), null);
});
