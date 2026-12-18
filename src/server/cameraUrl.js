// Monta a URL RTSP das câmeras Xiongmai/iCSee a partir de IP, usuário e senha.
// Essa família pede a senha duas vezes (no começo e no meio); montar à mão é fácil de errar.
export function buildXiongmaiUrl({ host, user = "admin", password = "", channel = 1, stream = 0 }) {
  const h = String(host || "").trim();
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(h)) throw new Error("IP inválido (ex.: 192.168.1.130).");
  const u = String(user).trim() || "admin";
  const ch = Number(channel);
  const st = Number(stream);
  if (!Number.isInteger(ch) || ch < 1 || ch > 16) throw new Error("Canal inválido.");
  if (st !== 0 && st !== 1) throw new Error("Qualidade inválida.");
  const eu = encodeURIComponent(u);
  const ep = encodeURIComponent(String(password));
  const hostPort = h.includes(":") ? h : `${h}:554`;
  return `rtsp://${eu}:${ep}@${hostPort}/user=${eu}&password=${ep}&channel=${ch}&stream=${st}.sdp`;
}

// Fluxo leve (substream) das marcas mais comuns, pro modo economia. null = não sei montar.
const SUB_PATTERNS = [
  [/([&/]stream=)0(\.sdp)$/i, "$11$2"], // Xiongmai/iCSee
  [/(\/Streaming\/Channels\/\d+)01$/i, "$102"], // Hikvision
  [/([?&]subtype=)0(?=&|$)/i, "$11"], // Dahua/Intelbras
];
export function subStreamUrl(url) {
  for (const [re, to] of SUB_PATTERNS) if (re.test(url || "")) return url.replace(re, to);
  return null;
}
