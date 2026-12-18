import { test } from "node:test";
import assert from "node:assert/strict";
import { findLanIps, isPrivateLan } from "./lan.js";

const v4 = (address, internal = false) => ({ family: "IPv4", address, internal });

test("só faixas privadas", () => {
  for (const ip of ["192.168.1.10", "10.0.0.5", "172.16.0.1", "172.31.255.1"]) assert.ok(isPrivateLan(ip), ip);
  for (const ip of ["8.8.8.8", "172.32.0.1", "100.101.2.3", "127.0.0.1", "169.254.1.1"]) assert.ok(!isPrivateLan(ip), ip);
});

test("pega o IP do Wi-Fi, ignora loopback, Tailscale e IP público", () => {
  const ips = findLanIps({
    "Wi-Fi": [v4("192.168.1.236")],
    Tailscale: [v4("100.101.2.3")],
    Ethernet: [v4("200.1.2.3")],
    "Loopback Pseudo-Interface 1": [v4("127.0.0.1", true)],
  });
  assert.deepEqual(ips, ["192.168.1.236"]);
});
