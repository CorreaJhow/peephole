import bcrypt from "bcryptjs";
import express from "express";
import { saveConfig } from "./config.js";

const PUBLIC_PATHS = new Set(["/setup", "/login"]);

// Critério 7: sem credencial padrão — nada funciona até o usuário criar a própria senha.
export function setupRoutes(app, config) {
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

function setupPage(error) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Peephole — criar senha</title></head>
  <body>
    <h1>Primeiro acesso</h1>
    <p>Crie uma senha pra proteger o Peephole (mínimo 8 caracteres).</p>
    ${error ? `<p style="color:red">${error}</p>` : ""}
    <form method="POST" action="/setup">
      <input type="password" name="senha" minlength="8" required autofocus>
      <button type="submit">Criar senha</button>
    </form>
  </body></html>`;
}

function loginPage(error) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Peephole — login</title></head>
  <body>
    <h1>Entrar</h1>
    ${error ? `<p style="color:red">${error}</p>` : ""}
    <form method="POST" action="/login">
      <input type="password" name="senha" required autofocus>
      <button type="submit">Entrar</button>
    </form>
  </body></html>`;
}
