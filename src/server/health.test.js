import { test } from "node:test";
import assert from "node:assert/strict";
import { maskCredentials } from "./health.js";

test("esconde usuário e senha da URL em mensagem de erro", () => {
  const out = maskCredentials("streams: rtsp://admin:s3nh4@192.168.1.10:554/x: 401 Unauthorized");
  assert.equal(out, "streams: rtsp://***@192.168.1.10:554/x: 401 Unauthorized");
  assert.doesNotMatch(out, /s3nh4/);
});

test("não mexe em mensagem sem credencial", () => {
  assert.equal(maskCredentials("dial tcp 192.168.1.10:554: i/o timeout"), "dial tcp 192.168.1.10:554: i/o timeout");
});
