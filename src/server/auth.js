import bcrypt from "bcryptjs";
import express from "express";
import session from "express-session";
import { FileStore } from "./sessionStore.js";
import { saveConfig } from "./config.js";

const PUBLIC_PATHS = new Set(["/setup", "/login"]);

const COOKIE = "peephole.sid";

// Sessão de 30 dias pro app do celular não pedir senha toda vez. Secure quando chega por
// HTTPS (tailscale serve); "auto" lê o X-Forwarded-Proto só do proxy em loopback.
export function createSession(secret, file) {
  return session({
    secret,
    store: file ? new FileStore(file) : undefined, // sem arquivo: memória (testes)
    name: COOKIE,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "strict", secure: "auto", maxAge: 30 * 24 * 60 * 60 * 1000 },
  });
}

// Critério 7: sem credencial padrão — nada funciona até o usuário criar a própria senha.
export function setupRoutes(app, config) {
  app.set("trust proxy", "loopback"); // só o tailscale serve (127.0.0.1) pode dizer que é HTTPS

  // Sair: apaga a sessão no servidor (cookie copiado não vale mais) e o cache do navegador.
  app.post("/logout", (req, res) => {
    const done = () => {
      res.clearCookie(COOKIE, { httpOnly: true, sameSite: "strict" });
      res.set("Clear-Site-Data", "\"cache\"");
      res.redirect("/login");
    };
    req.session ? req.session.destroy(done) : done();
  });

  app.get("/setup", (req, res) => {
    if (config.passwordHash) return res.redirect("/login");
    res.type("html").send(setupPage());
  });

  app.post("/setup", express_text(), (req, res) => {
    if (config.passwordHash) return res.redirect("/login");
    const senha = (req.body?.senha || "").trim();
    if (senha.length < 8) {
      return res.status(400).type("html").send(setupPage("A senha precisa ter pelo menos 8 caracteres."));
    }
    config.passwordHash = bcrypt.hashSync(senha, 12);
    saveConfig(config);
    logIn(req, res);
  });

  app.get("/login", (req, res) => {
    if (!config.passwordHash) return res.redirect("/setup");
    res.type("html").send(loginPage());
  });

  app.post("/login", express_text(), (req, res) => {
    const senha = (req.body?.senha || "").trim();
    if (!config.passwordHash || !bcrypt.compareSync(senha, config.passwordHash)) {
      // Atraso fixo deixa chute de senha em massa impraticável.
      return setTimeout(() => res.status(401).type("html").send(loginPage("Senha incorreta.")), 1000);
    }
    logIn(req, res);
  });
}

// Sessão nova no login: um cookie plantado antes do login não vira sessão autenticada.
function logIn(req, res) {
  req.session.regenerate((err) => {
    if (err) return res.status(500).send("Erro");
    req.session.authenticated = true;
    res.redirect("/");
  });
}

// requireAuth: qualquer rota fora de /setup e /login exige sessão autenticada,
// e exige senha já criada (sem isso, nem a tela de login existe de verdade).
export function requireAuth(config) {
  return (req, res, next) => {
    if (PUBLIC_PATHS.has(req.path)) return next();
    if (!config.passwordHash) return res.redirect("/setup");
    if (!req.session?.authenticated) return res.redirect("/login");
    next();
  };
}

function express_text() {
  return express.urlencoded({ extended: false, limit: "2kb" });
}

// Logo inline: as telas de login/criar senha ficam antes da autenticação, então não
// dependem de nenhum arquivo estático (que só é servido depois do login).
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="none" stroke="#D9A441" stroke-width="6"/><circle cx="32" cy="32" r="18" fill="#1A1815"/><circle cx="32" cy="32" r="7" fill="#D9A441"/><circle cx="38.5" cy="25.5" r="3" fill="#EFEAE0"/></svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent(LOGO)}`;

function page(title, body) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Peephole — ${title}</title><link rel="icon" href="${FAVICON}">
  <style>
    @font-face{font-family:"Schibsted Grotesk";font-weight:700;font-display:swap;src:url(/fonts/schibsted-grotesk-latin-700-normal.woff2) format("woff2")}
    @font-face{font-family:"IBM Plex Sans";font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-400-normal.woff2) format("woff2")}
    @font-face{font-family:"IBM Plex Sans";font-weight:600;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-600-normal.woff2) format("woff2")}
    @font-face{font-family:"IBM Plex Mono";font-weight:500;font-display:swap;src:url(/fonts/ibm-plex-mono-latin-500-normal.woff2) format("woff2")}
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0F0E0C;color:#EFEAE0;font:16px/1.5 "IBM Plex Sans",system-ui,sans-serif}
    main{width:min(380px,90vw);display:flex;flex-direction:column;gap:14px}
    .brand{display:flex;align-items:center;gap:10px;font:700 22px/1 "Schibsted Grotesk",system-ui,sans-serif;letter-spacing:-.03em;margin-bottom:28px}
    .brand svg{width:34px;height:34px}
    .kicker{font:500 12px/1 "IBM Plex Mono",ui-monospace,monospace;text-transform:uppercase;letter-spacing:.14em;color:#8C857A}
    h1{font:700 32px/1.05 "Schibsted Grotesk",system-ui,sans-serif;letter-spacing:-.02em;margin:0} p{margin:0;color:#8C857A}
    form{display:flex;flex-direction:column;gap:10px;margin-top:8px}
    input,button{font:inherit;padding:13px 14px;border-radius:4px}
    input{background:#1A1815;color:inherit;border:1px solid #2A2722}
    input:focus{outline:2px solid #D9A441;outline-offset:1px;border-color:transparent}
    button{background:#D9A441;color:#0F0E0C;border:0;font-weight:600;cursor:pointer}
    button:hover{background:#E4B55A}
    .error{color:#FF6B6B}
    .foot{margin-top:28px;font:500 12px/1.4 "IBM Plex Mono",ui-monospace,monospace;color:#8C857A}
  </style></head>
  <body><main><div class="brand">${LOGO}peephole</div>${body}<p class="foot">Sem nuvem. Sem porta aberta no roteador.</p></main></body></html>`;
}

function setupPage(error) {
  return page(
    "criar senha",
    `<p class="kicker">Primeiro acesso</p><h1>Crie sua senha</h1>
    <p>Ela protege as suas câmeras. Mínimo de 8 caracteres.</p>
    ${error ? `<p class="error">${error}</p>` : ""}
    <form method="POST" action="/setup">
      <input type="password" name="senha" minlength="8" required autofocus aria-label="Nova senha">
      <button type="submit">Criar senha</button>
    </form>`,
  );
}

function loginPage(error) {
  return page(
    "login",
    `<p class="kicker">Acesso protegido</p><h1>Entrar</h1>
    ${error ? `<p class="error">${error}</p>` : ""}
    <form method="POST" action="/login">
      <input type="password" name="senha" required autofocus aria-label="Senha">
      <button type="submit">Entrar</button>
    </form>`,
  );
}
