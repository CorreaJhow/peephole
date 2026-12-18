import "/vendor/video-stream.js";

const form = document.getElementById("camera-form");
const player = document.getElementById("player");
const status = document.getElementById("status");

function showPlayer() {
  form.hidden = true;
  player.hidden = false;
  const el = document.createElement("video-stream");
  // Só MSE: WebRTC exigiria o go2rtc abrir portas UDP fora do loopback (critério 5).
  el.mode = "mse";
  el.background = true;
  el.src = "/api/ws";
  player.replaceChildren(el);
  status.textContent = "ao vivo";
}

function showForm() {
  player.hidden = true;
  form.hidden = false;
  status.textContent = "sem câmera";
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const error = document.getElementById("camera-error");
  error.textContent = "";
  const res = await fetch("/api/camera", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: document.getElementById("camera-url").value }),
  });
  if (!res.ok) {
    error.textContent = (await res.json().catch(() => ({}))).error || "Não deu pra salvar.";
    return;
  }
  document.getElementById("camera-url").value = "";
  showPlayer();
});

const { configured } = await (await fetch("/api/camera")).json();
configured ? showPlayer() : showForm();
