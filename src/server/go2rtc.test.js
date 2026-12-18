import { test } from "node:test";
import assert from "node:assert/strict";
import { buildConfig, isValidCameraUrl, maskCredentials, SUB_STREAM } from "./go2rtc.js";

test("só aceita rtsp:// e rtsps://", () => {
  assert.ok(isValidCameraUrl("rtsp://user:pass@192.168.1.10:554/stream"));
  assert.ok(isValidCameraUrl("rtsps://cam.local/x"));
  assert.ok(!isValidCameraUrl("exec:calc.exe"));
  assert.ok(!isValidCameraUrl("ffmpeg:rtsp://x"));
  assert.ok(!isValidCameraUrl("http://x"));
  assert.ok(!isValidCameraUrl("lixo"));
});

test("go2rtc só escuta em loopback e desliga rtsp/webrtc/srtp", () => {
  const cfg = buildConfig("rtsp://1.2.3.4/s");
  assert.match(cfg, /api:\n {2}listen: "127\.0\.0\.1:\d+"/);
  assert.match(cfg, /rtsp:\n {2}listen: ""/);
  assert.match(cfg, /webrtc:\n {2}listen: ""/);
  assert.match(cfg, /srtp:\n {2}listen: ""/);
  assert.doesNotMatch(cfg, /0\.0\.0\.0/);
});

test("URL com quebra de linha não injeta YAML", () => {
  const cfg = buildConfig('rtsp://x/a"\napi:\n  listen: ":1984"');
  assert.equal(cfg.match(/^api:/gm).length, 1);
});

test("log do go2rtc não mostra usuário e senha da câmera", () => {
  const line = '12:00 WRN [rtsp] url=rtsp://admin:S3nh@!@192.168.1.10:554/stream1 error="EOF"\n';
  const out = maskCredentials(line);
  assert.ok(!out.includes("admin") && !out.includes("S3nh"));
  assert.ok(out.includes("rtsp://***@192.168.1.10:554/stream1"));
  assert.equal(maskCredentials("rtsps://u:p@cam/x e rtsp://cam/y"), "rtsps://***@cam/x e rtsp://cam/y");
});

test("substream entra como segundo fluxo só quando existe", () => {
  assert.match(buildConfig("rtsp://u:p@1.2.3.4/Streaming/Channels/101"), new RegExp(`\\n  ${SUB_STREAM}: "rtsp://u:p@1\\.2\\.3\\.4/Streaming/Channels/102"`));
  assert.doesNotMatch(buildConfig("rtsp://127.0.0.1:8554/fake"), new RegExp(SUB_STREAM));
});
