import { execFileSync } from "node:child_process";
import os from "node:os";

// Tailscale usa a faixa 100.64.0.0/10. Exige também o nome da interface, pra não
// confundir com CGNAT de operadora (ex.: celular roteando).
export function isTailscaleAddress(ip) {
  const [a, b] = ip.split(".").map(Number);
  return a === 100 && b >= 64 && b <= 127;
}

export function findTailscaleIps(interfaces = os.networkInterfaces()) {
  const ips = [];
  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!/tailscale/i.test(name)) continue;
    for (const a of addrs || []) {
      if (a.family === "IPv4" && !a.internal && isTailscaleAddress(a.address)) ips.push(a.address);
    }
  }
  return ips;
}

// Nome MagicDNS da máquina (ex.: meu-pc.tailnet-abc.ts.net), pra abrir pelo nome no celular.
export function findTailscaleNames() {
  const candidates = ["tailscale", "C:\\Program Files\\Tailscale\\tailscale.exe"];
  for (const bin of candidates) {
    try {
      const out = execFileSync(bin, ["status", "--json"], { encoding: "utf8", timeout: 3000, windowsHide: true });
      const dns = String(JSON.parse(out)?.Self?.DNSName || "").replace(/\.$/, "").toLowerCase();
      if (!dns) return [];
      return [dns, dns.split(".")[0]];
    } catch {}
  }
  return [];
}
