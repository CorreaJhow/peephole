import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export function configDir() {
  const base = process.env.APPDATA || path.join(os.homedir(), ".config");
  return path.join(base, "peephole");
}

function configPath() {
  return path.join(configDir(), "config.json");
}

// Critério 6 do SPEC: segredo de sessão gerado por instalação, nunca no código-fonte.
function createDefaultConfig() {
  return {
    sessionSecret: crypto.randomBytes(32).toString("hex"),
    passwordHash: null,
  };
}

export function loadConfig() {
  const file = configPath();
  if (!fs.existsSync(file)) {
    const fresh = createDefaultConfig();
    fs.mkdirSync(configDir(), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(fresh, null, 2), { mode: 0o600 });
    return fresh;
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function saveConfig(config) {
  fs.writeFileSync(configPath(), JSON.stringify(config, null, 2), { mode: 0o600 });
}
