import "./style.css";

// Ícones Phosphor (peso regular) embutidos no build: nada é buscado fora do site.
// Só os ícones usados na página (o glob com * puxaria ~1.500 SVGs pro bundle).
const icons = import.meta.glob("/node_modules/@phosphor-icons/core/assets/regular/{github-logo,copy,video-camera,arrow-right,monitor,device-mobile,television,coffee}.svg", {
  query: "?raw", import: "default", eager: true,
});
for (const el of document.querySelectorAll("[data-icon]")) {
  const svg = icons[`/node_modules/@phosphor-icons/core/assets/regular/${el.dataset.icon}.svg`];
  if (svg) { el.innerHTML = svg; el.setAttribute("aria-hidden", "true"); }
}

// ---- Idioma: o HTML é o inglês; aqui só o português ----
const pt = {
  skip: "Pular para o conteúdo",
  "nav.how": "Como funciona",
  "nav.security": "Segurança",
  "hero.kicker": "Open source · MIT · visualizador de câmeras IP",
  "hero.title": "Suas câmeras. Sua rede. Mais ninguém.",
  "hero.sub": "Abre no navegador da TV, do celular e do PC. Nada de app pesado, conta na nuvem ou porta aberta pra internet.",
  "hero.install": "Instalar · Windows, Node 20+",
  copy: "Copiar",
  "hero.then": "Depois abra http://127.0.0.1:4173 e crie sua senha.",
  live: "Ao vivo · câmera de teste",
  "open.alt": "Peephole aberto no navegador, mostrando uma câmera de teste ao vivo",
  "open.caption": "É só isso: uma página, ao vivo, com som, tela cheia, janelinha flutuante e controle pra câmera que se mexe.",
  "how.kicker": "Como funciona",
  "how.title": "Seu PC conversa com a câmera. Suas telas conversam com o PC.",
  "how.cam": "Câmera",
  "how.cam.d": "iCSee/Xiongmai ou qualquer câmera RTSP na rede de casa.",
  "how.pc": "Peephole no seu PC",
  "how.pc.d": "Puxa o vídeo com o go2rtc e entrega pro navegador sem recodificar. Leve o bastante pra deixar aberto o dia todo.",
  "how.screens": "Qualquer navegador",
  "how.screens.d": "PC, celular ou TV. Fora de casa, pelo Tailscale: uma rede privada só com os seus aparelhos.",
  "sec.kicker": "Segurança",
  "sec.title": "Você olha pra fora. Ninguém olha pra dentro.",
  "sec.1": "Nenhuma porta aberta pra internet",
  "sec.1.d": "Só escuta em 127.0.0.1 e no IP do Tailscale. Sem UPnP, sem redirecionar porta, sem 0.0.0.0. O modo rede local (pra TV) é opcional.",
  "sec.2": "Sem senha padrão",
  "sec.2.d": "O primeiro acesso pede pra você criar uma. Fica guardada como hash bcrypt; o cookie de sessão é HttpOnly e SameSite=Strict.",
  "sec.3": "Estranho leva 403",
  "sec.3.d": "Pedido com Host ou Origin desconhecido é recusado. Isso barra DNS rebinding e outro site tentando mexer no seu visualizador.",
  "sec.4": "Sem nuvem, sem conta, sem telemetria",
  "sec.4.d": "A senha da câmera nunca sai do seu PC. O motor de vídeo (go2rtc) só escuta no loopback, atrás do login do Peephole.",
  "sec.try": "Teste você mesmo",
  "sec.found": "Achou uma falha?",
  "sec.report": "Reporte em particular no GitHub.",
  "compat.kicker": "Funciona com",
  "compat.cams": "Câmeras",
  "compat.cams.d": "iCSee / Xiongmai e qualquer câmera RTSP. Mover a lente e posições salvas via ONVIF.",
  "compat.screens": "Telas",
  "compat.screens.d": "Qualquer navegador atual: PC, celular, smart TV. Tela cheia com um toque.",
  "compat.os": "Roda em",
  "compat.os.d": "Windows hoje. Linux e macOS estão no roadmap.",
  "compat.dual": "Câmera de lente dupla",
  "compat.dual.d": "Empilhada ou lado a lado, você escolhe.",
  "compat.alerts": "Avisos",
  "compat.alerts.d": "Telegram ou e-mail quando a câmera cai, quando volta ou quando algo se mexe numa área que você marcou (o portão). Desligado por padrão; a mensagem só leva a área e o horário.",
  "compat.desk": "Na área de trabalho",
  "compat.desk.d": "Instale como app, ou solte o vídeo numa janelinha que fica por cima enquanto você trabalha.",
  "faq.1": "Ele grava?",
  "faq.1.d": "Não. O Peephole é pra ver ao vivo. A gravação continua onde está hoje (cartão SD ou o app da câmera).",
  "faq.2": "Preciso abrir porta no roteador?",
  "faq.2.d": "Não, e nem deve. Pra ver fora de casa, instale o Tailscale (grátis pra uso pessoal) no PC e no celular.",
  "faq.3": "Quanto custa?",
  "faq.3.d": "Nada. É open source, licença MIT.",
  "faq.4": "E o atraso?",
  "faq.4.d": "Normalmente menos de um segundo. O vídeo é repassado, não recodificado, então também pesa pouco na CPU.",
  "faq.5": "Por que as imagens desta página são falsas?",
  "faq.5.d": "De propósito. Todo print vem de uma câmera de teste embutida (npm run camera-fake), nunca de uma casa de verdade.",
  "next.kicker": "Possíveis novas feats",
  "next.sub": "Ideias, em ordem e sem data. Quer alguma antes ou tem outra? Abra uma issue.",
  "next.2": "Foto junto do aviso",
  "next.2.d": "Opcional e desligada por padrão: uma imagem vai junto da mensagem.",
  "next.3": "Várias câmeras",
  "next.3.d": "Uma grade com todas e um toque pra abrir qualquer uma.",
  "next.4": "Instalador de 1 clique, Linux e macOS",
  "next.4.d": "Sem precisar de Node nem git pra começar.",
  "next.5": "Achar a câmera sozinho",
  "next.5.d": "Lista as câmeras da sua rede, sem colar URL RTSP.",
  "next.6": "Clipe curto do momento",
  "next.6.d": "Guarda alguns segundos quando um aviso dispara.",
  "next.7": "Senha pra cada pessoa da casa",
  "next.7.d": "Cada um com a sua senha, e dá pra tirar o acesso de alguém.",
  "next.you": "Sua ideia aqui",
  "next.you.d": "Abrir uma issue no GitHub",
  "faq.7": "Dá pra deixar no celular como monitor?",
  "faq.7.d": "Dá. Rode tailscale serve --bg 4173 no PC, abra https://seu-pc.sua-tailnet.ts.net no celular e adicione à Tela de Início. O modo economia deixa a tela acesa com fundo preto, para o vídeo com o celular bloqueado e usa o fluxo leve da câmera. Nada fica salvo no celular, e o Funnel (internet aberta) é recusado.",
  "faq.6": "Dúvidas ou ideias?",
  "faq.6.d": "Abra uma issue no GitHub, ou fale comigo no",
  foot: "Licença MIT · feito por",
  coffee: "Me pague um café",
  "coffee.nav": "Café",
  "coffee.kicker": "Apoie",
  "coffee.h": "O Peephole é grátis e vai continuar.",
  "coffee.d": "Se ele te ajudou, um café ajuda a manter o projeto andando. Pix ou cartão, pelo Mercado Pago.",
};

const nodes = [...document.querySelectorAll("[data-i18n]")];
const en = new Map(nodes.map((el) => [el, el.textContent]));
const altNodes = [...document.querySelectorAll("[data-i18n-alt]")];
const enAlt = new Map(altNodes.map((el) => [el, el.alt]));
const langBtn = document.getElementById("lang");

function setLang(lang) {
  const isPt = lang === "pt";
  for (const el of nodes) el.textContent = isPt ? pt[el.dataset.i18n] ?? en.get(el) : en.get(el);
  for (const el of altNodes) el.alt = isPt ? pt[el.dataset.i18nAlt] ?? enAlt.get(el) : enAlt.get(el);
  document.documentElement.lang = isPt ? "pt-BR" : "en";
  document.title = isPt ? "Peephole — suas câmeras, sua rede, mais ninguém" : "Peephole — your cameras, your network, nobody else";
  langBtn.textContent = isPt ? "EN" : "PT";
  langBtn.setAttribute("aria-label", isPt ? "Switch to English" : "Mudar para português");
  localStorage.setItem("peephole.lang", lang);
}
const saved = localStorage.getItem("peephole.lang");
setLang(saved ?? (navigator.language?.toLowerCase().startsWith("pt") ? "pt" : "en"));
langBtn.addEventListener("click", () => setLang(document.documentElement.lang === "en" ? "pt" : "en"));

// ---- Copiar o comando (sem os "> " do prompt) ----
const copyBtn = document.getElementById("copy");
copyBtn.addEventListener("click", async () => {
  const text = document.getElementById("install").textContent.replace(/^> /gm, "");
  try { await navigator.clipboard.writeText(text); } catch { return; }
  const label = document.getElementById("copy-label");
  const before = label.textContent;
  label.textContent = document.documentElement.lang === "en" ? "Copied" : "Copiado";
  setTimeout(() => (label.textContent = before), 1500);
});

// ---- Entrada das seções ----
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
}, { rootMargin: "0px 0px -10% 0px" });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

// ---- Momento assinatura: o olho mágico se abre até o app inteiro ----
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const open = document.getElementById("open");
const frame = document.getElementById("frame");
const ease = (t) => 1 - Math.pow(1 - t, 3);
const clamp = (v) => Math.min(1, Math.max(0, v));

function draw() {
  const total = open.offsetHeight - innerHeight;
  const p = clamp(-open.getBoundingClientRect().top / total);
  const { width: w, height: h } = frame.getBoundingClientRect();
  const r0 = Math.min(w, h) * 0.3;
  const rMax = Math.hypot(w, h) / 2;
  const r = r0 + (rMax - r0) * ease(clamp(p / 0.85));
  frame.style.setProperty("--r", `${r}px`);
  frame.style.setProperty("--ring-w", `${Math.max(4, r0 * 0.1 * (1 - p))}px`);
  frame.style.setProperty("--ring-o", String(1 - clamp((p - 0.45) / 0.35)));
}
if (!reduce) {
  let queued = false;
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  draw();
}
