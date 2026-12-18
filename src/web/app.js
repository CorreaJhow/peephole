import "/vendor/video-stream.js";

const form = document.getElementById("camera-form");
const player = document.getElementById("player");
const status = document.getElementById("status");

const healthBtn = document.getElementById("health-btn");

const statusText = status.querySelector("span");
function setStatus(text, kind = "") {
  statusText.textContent = text;
  status.title = text;
  status.className = `status ${kind}`;
}

function videoStalled() {
  const v = player.querySelector("video");
  return !v || v.readyState < 2 || v.paused;
}

healthBtn.addEventListener("click", async () => {
  healthBtn.disabled = true;
  setStatus("validando…");
  try {
    const r = await (await fetch("/api/camera/health")).json();
    if (r.ok) {
      if (r.restarted || videoStalled()) showPlayer();
      setStatus(`conectada · ${r.ms} ms${r.restarted ? " · reiniciada" : ""}`, "ok");
    } else {
      setStatus(`sem sinal: ${r.error}`, "fail");
    }
  } catch {
    setStatus("Peephole fora do ar", "fail");
  } finally {
    healthBtn.disabled = false;
  }
});

const changeBtn = document.getElementById("change-btn");
changeBtn.addEventListener("click", () => {
  player.replaceChildren();
  showForm();
});

const stage = document.getElementById("stage");

function showPlayer() {
  form.hidden = true;
  stage.hidden = false;
  healthBtn.hidden = false;
  changeBtn.hidden = false;
  layoutSel.hidden = false;
  const el = document.createElement("video-stream");
  // Só MSE: WebRTC exigiria o go2rtc abrir portas UDP fora do loopback (critério 5).
  el.mode = "mse";
  el.background = true;
  el.src = "/api/ws";
  player.replaceChildren(el);
  if (el.video) el.video.muted = !soundWanted; // antes de tocar, pra não dar um estalo de áudio
  loading.classList.remove("done");
  setStatus("conectando…");
  applyLayout();
  loadPtz();
}

function showForm() {
  stage.hidden = true;
  form.hidden = false;
  healthBtn.hidden = true;
  changeBtn.hidden = true;
  layoutSel.hidden = true;
  ptzBox.hidden = true;
  setStatus("sem câmera");
}

// Olho mágico de "conectando" some quando o primeiro quadro toca.
// Eventos de mídia não sobem na árvore, mas chegam no ancestral pela fase de captura.
const loading = document.getElementById("loading");
player.addEventListener(
  "playing",
  (e) => {
    e.target.controls = false; // os botões do Peephole já cobrem; a barra nativa só polui
    loading.classList.add("done");
    if (statusText.textContent === "conectando…") setStatus("ao vivo", "live");
  },
  true,
);

// Lente dupla: a câmera manda as duas imagens empilhadas num vídeo só.
// "Lado a lado" redesenha a metade de cima e a de baixo num canvas largo.
const layoutSel = document.getElementById("layout");
const layoutBtns = layoutSel.querySelectorAll("[data-layout]");
const canvas = document.getElementById("side-canvas");
const ctx = canvas.getContext("2d");
layoutSel.value = localStorage.getItem("peephole.layout") === "side" ? "side" : "stack";
let drawing = false;

function drawSide() {
  if (layoutSel.value !== "side" || stage.hidden) {
    drawing = false;
    return;
  }
  const v = player.querySelector("video");
  if (v && v.videoWidth) {
    const w = v.videoWidth;
    const h = Math.floor(v.videoHeight / 2);
    if (canvas.width !== w * 2 || canvas.height !== h) {
      canvas.width = w * 2;
      canvas.height = h;
    }
    ctx.drawImage(v, 0, 0, w, h, 0, 0, w, h);
    ctx.drawImage(v, 0, h, w, h, w, 0, w, h);
  }
  requestAnimationFrame(drawSide);
}

function applyLayout() {
  const side = layoutSel.value === "side";
  for (const b of layoutBtns) b.setAttribute("aria-pressed", String(b.dataset.layout === layoutSel.value));
  canvas.hidden = !side;
  player.classList.toggle("behind", side);
  if (side && !drawing) {
    drawing = true;
    requestAnimationFrame(drawSide);
  }
}
for (const b of layoutBtns) {
  b.addEventListener("click", () => {
    layoutSel.value = b.dataset.layout;
    localStorage.setItem("peephole.layout", layoutSel.value);
    applyLayout();
  });
}

// Som: começa mudo (câmera costuma ter chiado). Ligar fica salvo neste aparelho.
// Se o navegador bloquear som sem clique, o player emudece sozinho e o botão acompanha.
const soundBtn = document.getElementById("sound-btn");
let soundWanted = localStorage.getItem("peephole.sound") === "1";
function showSound(on) {
  soundBtn.setAttribute("aria-pressed", String(on));
  soundBtn.querySelector("use").setAttribute("href", on ? "#i-sound" : "#i-mute");
  soundBtn.title = soundBtn.ariaLabel = on ? "Desligar som" : "Ligar som";
}
showSound(false);
player.addEventListener("volumechange", (e) => showSound(!e.target.muted), true);
soundBtn.addEventListener("click", () => {
  const v = player.querySelector("video");
  soundWanted = !(v ? !v.muted : soundWanted);
  localStorage.setItem("peephole.sound", soundWanted ? "1" : "0");
  if (v) {
    v.muted = !soundWanted;
    if (soundWanted) v.play().catch(() => {});
  }
  showSound(soundWanted);
});

// Janela flutuante (picture-in-picture): o vídeo vira uma janelinha que fica por cima
// das outras, num canto da tela. Recurso do próprio navegador, sem instalar nada.
const pipBtn = document.getElementById("pip-btn");
pipBtn.hidden = !document.pictureInPictureEnabled;
pipBtn.addEventListener("click", async () => {
  const v = player.querySelector("video");
  if (!v) return;
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await v.requestPictureInPicture();
  } catch {
    setStatus("janela flutuante indisponível aqui", "fail");
  }
});

// Preencher: corta as bordas pra ocupar a tela toda (bom no celular deitado).
const fitBtn = document.getElementById("fit-btn");
function applyFit(on) {
  stage.classList.toggle("fill", on);
  fitBtn.setAttribute("aria-pressed", String(on));
  fitBtn.querySelector("use").setAttribute("href", on ? "#i-fit" : "#i-fill");
  fitBtn.title = on ? "Mostrar a imagem inteira" : "Preencher a tela (corta as bordas)";
}
applyFit(localStorage.getItem("peephole.fill") === "1");
fitBtn.addEventListener("click", () => {
  const on = !stage.classList.contains("fill");
  localStorage.setItem("peephole.fill", on ? "1" : "0");
  applyFit(on);
});

// Tela cheia: API do navegador quando existe; no iPhone (que não deixa div em tela cheia)
// cai num modo que só esconde cabeçalho e rodapé. Toque duplo no vídeo também alterna.
const fsBtn = document.getElementById("fs-btn");
const fsApi = stage.requestFullscreen ? "requestFullscreen" : stage.webkitRequestFullscreen ? "webkitRequestFullscreen" : null;
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;

async function toggleFullscreen() {
  if (fsElement()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  if (document.body.classList.contains("pseudo-fs")) return document.body.classList.remove("pseudo-fs");
  if (fsApi) {
    try {
      await stage[fsApi]();
      await screen.orientation?.lock?.("landscape").catch(() => {});
      return;
    } catch {
      // cai no modo simples abaixo
    }
  }
  document.body.classList.add("pseudo-fs");
}
fsBtn.addEventListener("click", toggleFullscreen);
stage.addEventListener("dblclick", (e) => {
  if (!e.target.closest("#ptz, .stage-btns")) toggleFullscreen();
});
document.addEventListener("keydown", (e) => {
  if ((e.key === "f" || e.key === "F") && !stage.hidden && !e.target.closest?.("input, select, textarea")) toggleFullscreen();
});

// Em tela cheia os controles somem depois de 3 s parado e voltam ao mexer o mouse ou tocar.
const isFull = () => Boolean(fsElement()) || document.body.classList.contains("pseudo-fs");
let idleTimer;
function wake() {
  stage.classList.remove("idle");
  clearTimeout(idleTimer);
  if (isFull()) idleTimer = setTimeout(() => !moving && stage.classList.add("idle"), 3000);
}
for (const ev of ["pointermove", "pointerdown", "keydown"]) stage.addEventListener(ev, wake);
document.addEventListener("keydown", wake);
function onFullChange() {
  const full = isFull();
  fsBtn.querySelector("use").setAttribute("href", full ? "#i-fs-exit" : "#i-fs");
  fsBtn.setAttribute("aria-label", full ? "Sair da tela cheia" : "Tela cheia");
  wake();
}
document.addEventListener("fullscreenchange", onFullChange);
document.addEventListener("webkitfullscreenchange", onFullChange);
new MutationObserver(onFullChange).observe(document.body, { attributes: true, attributeFilter: ["class"] });

const reconnectBtn = document.getElementById("reconnect-btn");
reconnectBtn.addEventListener("click", async () => {
  reconnectBtn.disabled = true;
  reconnectBtn.classList.add("spin");
  setStatus("reconectando…");
  try {
    const r = await (await fetch("/api/camera/reconnect", { method: "POST" })).json();
    showPlayer();
    setStatus(r.ok ? `reconectada · ${r.ms} ms` : `sem sinal: ${r.error}`, r.ok ? "ok" : "fail");
  } catch {
    setStatus("Peephole fora do ar", "fail");
  } finally {
    reconnectBtn.disabled = false;
    reconnectBtn.classList.remove("spin");
  }
});

// PTZ: segurar a seta move, soltar para. O servidor para sozinho em 5 s se a página sumir.
const ptzBox = document.getElementById("ptz");
const ptzError = document.getElementById("ptz-error");
const presetsBox = document.getElementById("presets");
let moving = null;

async function ptzPost(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  ptzError.textContent = res.ok ? "" : data.error || "A câmera não respondeu.";
  return res.ok ? data : null;
}

const padBtn = (dir) => ptzBox.querySelector(`[data-dir="${dir}"]`);
function startMove(dir) {
  if (moving === dir) return;
  if (moving) padBtn(moving).classList.remove("on");
  moving = dir;
  padBtn(dir).classList.add("on");
  ptzPost("/api/ptz/move", { dir });
}
function stopMove() {
  if (!moving) return;
  padBtn(moving).classList.remove("on");
  moving = null;
  ptzPost("/api/ptz/stop");
}

// Esconder as setas deixa o vídeo limpo; a escolha fica salva neste aparelho.
const ptzToggle = document.getElementById("ptz-toggle");
function applyPtzVisible(on) {
  stage.classList.toggle("no-ptz", !on);
  ptzToggle.setAttribute("aria-pressed", String(on));
}
applyPtzVisible(localStorage.getItem("peephole.ptz") !== "0");
ptzToggle.addEventListener("click", () => {
  const on = stage.classList.contains("no-ptz");
  localStorage.setItem("peephole.ptz", on ? "1" : "0");
  applyPtzVisible(on);
});

for (const btn of ptzBox.querySelectorAll("[data-dir]")) {
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    startMove(btn.dataset.dir);
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) btn.addEventListener(ev, stopMove);
}

// Setas do teclado ou do controle da TV.
const KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
document.addEventListener("keydown", (e) => {
  if (ptzBox.hidden || !KEYS[e.key] || e.target.closest?.("input, select, textarea")) return;
  e.preventDefault();
  startMove(KEYS[e.key]);
});
document.addEventListener("keyup", (e) => {
  if (KEYS[e.key]) stopMove();
});
window.addEventListener("blur", stopMove);
document.addEventListener("visibilitychange", () => document.hidden && stopMove());

function renderPresets(list) {
  presetsBox.replaceChildren(
    ...list.map((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = p.name; // textContent: nome vem da câmera, nunca vira HTML
      b.addEventListener("click", () => ptzPost("/api/ptz/goto", { token: p.token }));
      return b;
    }),
  );
}

document.getElementById("preset-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("preset-name");
  const data = await ptzPost("/api/ptz/presets", { name: input.value });
  if (data) {
    input.value = "";
    renderPresets(data.presets);
  }
});

async function loadPtz() {
  try {
    const r = await (await fetch("/api/ptz")).json();
    ptzBox.hidden = !r.supported;
    ptzToggle.hidden = !r.supported;
    if (r.supported) renderPresets(r.presets);
  } catch {
    ptzBox.hidden = true;
    ptzToggle.hidden = true;
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const error = document.getElementById("camera-error");
  error.textContent = "";
  const res = await fetch("/api/camera", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: document.getElementById("camera-url").value,
      host: document.getElementById("camera-host").value,
      user: document.getElementById("camera-user").value,
      password: document.getElementById("camera-pass").value,
      stream: Number(document.getElementById("camera-stream").value),
    }),
  });
  if (!res.ok) {
    error.textContent = (await res.json().catch(() => ({}))).error || "Não deu pra salvar.";
    return;
  }
  document.getElementById("camera-url").value = "";
  document.getElementById("camera-pass").value = "";
  showPlayer();
});

const lanBox = document.getElementById("lan-mode");
const lanUrls = document.getElementById("lan-urls");
function showLan(s) {
  lanBox.checked = s.lanMode;
  lanUrls.textContent = s.lanMode && s.lanUrls.length ? `abra na TV: ${s.lanUrls.join(" · ")}` : "";
}
lanBox.addEventListener("change", async () => {
  lanBox.disabled = true;
  try {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lanMode: lanBox.checked }),
    });
    showLan(await res.json());
  } finally {
    lanBox.disabled = false;
  }
});
// (registrado antes dos awaits do fim do arquivo, pra não perder o evento)
// App de computador (PWA): Chrome/Edge oferecem instalar; abre em janela própria com ícone.
// Só aparece em contexto seguro (127.0.0.1/localhost), que é onde o navegador permite.
const installBtn = document.getElementById("install-btn");
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  installBtn.hidden = false;
});
installBtn.addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installBtn.hidden = true;
});
window.addEventListener("appinstalled", () => (installBtn.hidden = true));

// Avisos por Telegram/e-mail. Token e senha nunca voltam do servidor: o campo fica vazio
// e o placeholder diz se já existe um salvo (em branco = manter).
const alertsDlg = document.getElementById("alerts-dlg");
const alertsForm = document.getElementById("alerts-form");
const alertsMsg = document.getElementById("alerts-msg");
const $ = (id) => document.getElementById(id);

function fillAlerts(a) {
  $("tg-on").checked = a.telegram.enabled;
  $("tg-chat").value = a.telegram.chatId;
  $("tg-token").value = "";
  $("tg-token").placeholder = a.telegram.tokenSet ? "salvo · digite pra trocar" : "123456:ABC…";
  $("em-on").checked = a.email.enabled;
  $("em-host").value = a.email.host;
  $("em-port").value = String(a.email.port);
  $("em-user").value = a.email.user;
  $("em-to").value = a.email.to;
  $("em-pass").value = "";
  $("em-pass").placeholder = a.email.passSet ? "salva · digite pra trocar" : "senha de app";
  alertsMsg.textContent = a.lastError ? `Último envio falhou: ${a.lastError}` : "";
  alertsMsg.className = a.lastError ? "hint error" : "hint";
}
function sayAlerts(text, bad) {
  alertsMsg.textContent = text;
  alertsMsg.className = bad ? "hint error" : "hint ok";
}

async function saveAlerts() {
  const res = await fetch("/api/alerts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      telegram: { enabled: $("tg-on").checked, token: $("tg-token").value, chatId: $("tg-chat").value },
      email: {
        enabled: $("em-on").checked,
        host: $("em-host").value,
        port: Number($("em-port").value),
        user: $("em-user").value,
        pass: $("em-pass").value,
        to: $("em-to").value,
      },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Não deu pra salvar.");
  fillAlerts(data);
}

$("alerts-btn").addEventListener("click", async () => {
  try {
    fillAlerts(await (await fetch("/api/alerts")).json());
  } catch {
    sayAlerts("Peephole fora do ar.", true);
  }
  alertsDlg.showModal();
});
$("alerts-close").addEventListener("click", () => alertsDlg.close());
alertsForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await saveAlerts();
    sayAlerts("Salvo.");
  } catch (err) {
    sayAlerts(err.message, true);
  }
});
for (const btn of alertsForm.querySelectorAll("[data-test]")) {
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    sayAlerts("Enviando teste…");
    try {
      await saveAlerts(); // testa o que está na tela, não o que estava salvo antes
      const res = await fetch("/api/alerts/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: btn.dataset.test }),
      });
      const r = await res.json().catch(() => ({}));
      if (r.ok) sayAlerts("Teste enviado. Confira se chegou.");
      else sayAlerts(r.error || "Falhou.", true);
    } catch (err) {
      sayAlerts(err.message, true);
    } finally {
      btn.disabled = false;
    }
  });
}

showLan(await (await fetch("/api/settings")).json());

const { configured } = await (await fetch("/api/camera")).json();
configured ? showPlayer() : showForm();
