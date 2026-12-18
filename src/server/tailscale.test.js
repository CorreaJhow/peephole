import { test } from "node:test";
import assert from "node:assert/strict";
import { findTailscaleIps, isTailscaleAddress } from "./tailscale.js";

const v4 = (address, internal = false) => ({ family: "IPv4", address, internal });

test("faixa 100.64.0.0/10", () => {
  assert.ok(isTailscaleAddress("100.64.0.1"));
  assert.ok(isTailscaleAddress("100.101.2.3"));
  assert.ok(isTailscaleAddress("100.127.255.255"));
  assert.ok(!isTailscaleAddress("100.63.0.1"));
  assert.ok(!isTailscaleAddress("100.128.0.1"));
  assert.ok(!isTailscaleAddress("192.168.1.10"));
});

test("pega só o IP da interface Tailscale", () => {
  const ips = findTailscaleIps({
    "Wi-Fi": [v4("192.168.1.236")],
    Tailscale: [v4("100.101.2.3"), { family: "IPv6", address: "fd7a::1", internal: false }],
    "Loopback Pseudo-Interface 1": [v4("127.0.0.1", true)],
  });
  assert.deepEqual(ips, ["100.101.2.3"]);
});

test("ignora CGNAT de operadora em interface que não é do Tailscale", () => {
  assert.deepEqual(findTailscaleIps({ Celular: [v4("100.80.1.1")] }), []);
});

test("sem Tailscale, nenhum IP extra (servidor fica só no loopback)", () => {
  assert.deepEqual(findTailscaleIps({ "Wi-Fi": [v4("192.168.1.236")] }), []);
});
