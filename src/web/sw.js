// Service worker mínimo: deixa instalar como app e mostra "sem conexão" sem rede.
// Não guarda NADA em cache: página, arquivos, /api e vídeo passam pelo login, e
// imagem de câmera de casa não pode ficar salva no celular.
const OFFLINE = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Peephole</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0F0E0C;color:#EFEAE0;font:16px/1.5 system-ui,sans-serif;text-align:center}p{color:#8C857A}button{font:inherit;padding:12px 18px;border:0;border-radius:4px;background:#D9A441;color:#0F0E0C;font-weight:600}</style>
</head><body><main><h1>Sem conexão com o Peephole</h1>
<p>Confira se o computador está ligado e se o Tailscale está ativo no celular.</p>
<button onclick="location.reload()">Tentar de novo</button></main></body></html>`;

self.addEventListener("install", () => self.skipWaiting());

// Versão antiga que tenha guardado algo: apaga tudo.
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return; // /api, vídeo e arquivos: direto pra rede, sem tocar
  e.respondWith(
    fetch(e.request).catch(
      () => new Response(OFFLINE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }),
    ),
  );
});
