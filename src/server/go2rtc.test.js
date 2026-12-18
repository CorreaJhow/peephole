import { test } from "node:test";
import assert from "node:assert/strict";
import { buildConfig, isValidCameraUrl } from "./go2rtc.js";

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
