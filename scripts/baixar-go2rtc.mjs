// Baixa a versão fixada do go2rtc e só extrai se o SHA256 bater (critério 10 do SPEC).
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "v1.11.0";
const ASSET = "go2rtc_win64.zip";
const SHA256 = "581e7d4974df534c6412bde40b60feca5ac26f38a0491b5be879e8b680626668";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const binDir = path.join(root, "bin");
const url = `https://github.com/AlexxIT/go2rtc/releases/download/${VERSION}/${ASSET}`;

const res = await fetch(url);
if (!res.ok) throw new Error(`Falha ao baixar ${url}: HTTP ${res.status}`);
const data = Buffer.from(await res.arrayBuffer());

const hash = createHash("sha256").update(data).digest("hex");
if (hash !== SHA256) {
  throw new Error(`Checksum não confere (esperado ${SHA256}, veio ${hash}). Nada foi extraído.`);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "peephole-go2rtc-"));
const zip = path.join(tmp, ASSET);
fs.writeFileSync(zip, data);
fs.mkdirSync(binDir, { recursive: true });
execFileSync("tar", ["-xf", zip, "-C", binDir]);
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`go2rtc ${VERSION} conferido e extraído em ${binDir}`);
