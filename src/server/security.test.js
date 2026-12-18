// Critérios 5 e 9 do SPEC: nada de UPnP/NAT-PMP/PCP/mDNS/SSDP e nada de bind aberto.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildConfig } from "./go2rtc.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const FORBIDDEN_PACKAGE = /(upnp|nat-pmp|natpmp|pcp|ssdp|bonjour|mdns|multicast-dns|dnssd|zeroconf|airplay|dlna)/i;

function serverSources() {
  const dir = path.join(root, "src", "server");
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"))
    .map((f) => ({ file: f, code: fs.readFileSync(path.join(dir, f), "utf8") }));
}

test("nenhuma dependência (nem transitiva) de UPnP/NAT-PMP/mDNS/SSDP", () => {
  const lock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
  const names = Object.keys(lock.packages || {})
    .filter(Boolean)
    .map((p) => p.split("node_modules/").pop());
  const bad = names.filter((n) => FORBIDDEN_PACKAGE.test(n));
  assert.deepEqual(bad, [], `dependência proibida: ${bad.join(", ")}`);
});

test("servidor não usa UDP (mDNS/SSDP/UPnP precisam de dgram)", () => {
  for (const { file, code } of serverSources()) {
    assert.doesNotMatch(code, /["']node:dgram["']|["']dgram["']/, `${file} importa dgram`);
  }
});

test("servidor nunca escuta em 0.0.0.0 / :: nem sem host", () => {
  for (const { file, code } of serverSources()) {
    assert.doesNotMatch(code, /0\.0\.0\.0|["']::["']/, `${file} tem bind aberto`);
    for (const m of code.matchAll(/\.listen\(([^)]*)\)/g)) {
      const args = m[1].split(",").map((s) => s.trim());
      assert.ok(args.length >= 2 && args[1] && !/^(undefined|null|["']{2})$/.test(args[1]), `${file}: listen sem host (${m[0]})`);
    }
  }
});

test("go2rtc: só a API em loopback, servidores RTSP/WebRTC/SRTP desligados", () => {
  const cfg = buildConfig("rtsp://1.2.3.4/s");
  const listens = [...cfg.matchAll(/listen: "([^"]*)"/g)].map((m) => m[1]);
  for (const l of listens) assert.ok(l === "" || l.startsWith("127.0.0.1:"), `go2rtc escutando em ${l}`);
});
