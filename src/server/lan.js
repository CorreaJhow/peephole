import os from "node:os";
import { isTailscaleAddress } from "./tailscale.js";

// Só faixas privadas (RFC 1918). IP público numa interface nunca entra, nem no modo rede local.
export function isPrivateLan(ip) {
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

export function findLanIps(interfaces = os.networkInterfaces()) {
  const ips = [];
  for (const [name, addrs] of Object.entries(interfaces)) {
    if (/tailscale/i.test(name)) continue;
    for (const a of addrs || []) {
      if (a.family === "IPv4" && !a.internal && isPrivateLan(a.address) && !isTailscaleAddress(a.address)) ips.push(a.address);
    }
  }
  return ips;
}
