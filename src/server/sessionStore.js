import crypto from "node:crypto";
import fs from "node:fs";
import session from "express-session";

const hash = (sid) => crypto.createHash("sha256").update(sid).digest("hex");

// Sessões em disco pra o login sobreviver a reinício. Guarda só hash(id) -> expiração:
// quem ler o arquivo não consegue montar um cookie válido. Só a sessão logada vai pro disco.
export class FileStore extends session.Store {
  constructor(file) {
    super();
    this.file = file;
    this.map = new Map();
    let data = {};
    try {
      data = JSON.parse(fs.readFileSync(file, "utf8")) || {};
    } catch {
      // não existe ou corrompido: começa vazio
    }
    const now = Date.now();
    for (const [h, exp] of Object.entries(data)) if (typeof exp === "number" && exp > now) this.map.set(h, exp);
    if (Object.keys(data).length !== this.map.size) this.save();
  }

  save() {
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.map)), { mode: 0o600 });
    fs.renameSync(tmp, this.file); // atômico: nunca fica meio escrito
  }

  get(sid, cb) {
    const h = hash(sid);
    const exp = this.map.get(h);
    if (!exp || exp <= Date.now()) {
      if (exp) this.destroy(sid, () => {});
      return cb(null, null);
    }
    cb(null, { authenticated: true, cookie: { expires: new Date(exp), originalMaxAge: exp - Date.now(), httpOnly: true, sameSite: "strict", path: "/" } });
  }

  set(sid, sess, cb) {
    try {
      if (!sess.authenticated) return cb(null);
      const exp = sess.cookie?.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + 30 * 86400000;
      this.map.set(hash(sid), exp);
      this.save();
      cb(null);
    } catch (e) {
      cb(e);
    }
  }

  destroy(sid, cb) {
    try {
      if (this.map.delete(hash(sid))) this.save();
      cb(null);
    } catch (e) {
      cb(e);
    }
  }
}
