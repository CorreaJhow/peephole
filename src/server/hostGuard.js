// Critério 8 do SPEC: bloqueia DNS rebinding. Um site malicioso pode fazer o
// navegador mandar request pro 127.0.0.1, mas o Host/Origin continua sendo o domínio dele.
export function hostGuard(allowedHosts) {
  const allowed = new Set([...allowedHosts].map((h) => h.toLowerCase()));

  return (req, res, next) => {
    const host = stripPort(req.headers.host);
    if (!host || !allowed.has(host)) return res.status(403).send("Forbidden");

    const origin = req.headers.origin;
    if (origin !== undefined) {
      let originHost;
      try {
        originHost = new URL(origin).hostname.toLowerCase();
      } catch {
        return res.status(403).send("Forbidden");
      }
      if (!allowed.has(originHost)) return res.status(403).send("Forbidden");
    }

    next();
  };
}

function stripPort(hostHeader) {
  if (!hostHeader) return null;
  const h = hostHeader.toLowerCase();
  if (h.startsWith("[")) return h.slice(0, h.indexOf("]") + 1);
  return h.split(":")[0];
}
