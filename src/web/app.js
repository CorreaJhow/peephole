import "/vendor/video-stream.js";

const form = document.getElementById("camera-form");
const player = document.getElementById("player");
const status = document.getElementById("status");

const healthBtn = document.getElementById("health-btn");

function setStatus(text, kind = "") {
  status.textContent = text;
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

function showPlayer() {
  form.hidden = true;
  player.hidden = false;
  healthBtn.hidden = false;
  changeBtn.hidden = false;
  const el = document.createElement("video-stream");
  // Só MSE: WebRTC exigiria o go2rtc abrir portas UDP fora do loopback (critério 5).
  el.mode = "mse";
  el.background = true;
  el.src = "/api/ws";
  player.replaceChildren(el);
  setStatus("ao vivo");
}

function showForm() {
  player.hidden = true;
  form.hidden = false;
  healthBtn.hidden = true;
  changeBtn.hidden = true;
  setStatus("sem câmera");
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
showLan(await (await fetch("/api/settings")).json());

const { configured } = await (await fetch("/api/camera")).json();
configured ? showPlayer() : showForm();
