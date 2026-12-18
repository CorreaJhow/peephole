// Critério 8 do SPEC: bloqueia DNS rebinding. Um site malicioso pode fazer o
// navegador mandar request pro 127.0.0.1, mas o Host/Origin continua sendo o domínio dele.
export function isAllowedRequest(headers, allowed) {
  // O Tailscale marca o que vem pelo Funnel (internet aberta). Aqui só entra a tailnet.
  if (headers["tailscale-funnel-request"] !== undefined) return false;
  const host = stripPort(headers.host);
  if (!host || !allowed.has(host)) return false;

  const origin = headers.origin;
  if (origin === undefined) return true;
  try {
    return allowed.has(new URL(origin).hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function hostGuard(allowedHosts) {
  // Set passado direto (não copia): o modo rede local adiciona/remove IP em tempo de execução.
  const allowed = allowedHosts instanceof Set ? allowedHosts : toSet(allowedHosts);
  return (req, res, next) => {
    if (!isAllowedRequest(req.headers, allowed)) return res.status(403).send("Forbidden");
    next();
  };
}

export function toSet(hosts) {
  return new Set([...hosts].map((h) => h.toLowerCase()));
}

function stripPort(hostHeader) {
  if (!hostHeader) return null;
  const h = hostHeader.toLowerCase();
  if (h.startsWith("[")) return h.slice(0, h.indexOf("]") + 1);
  return h.split(":")[0];
}
