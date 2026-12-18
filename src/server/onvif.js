import crypto from "node:crypto";

// Cliente ONVIF mínimo: PTZ (mover, parar, posições salvas) e o endereço da foto da câmera.
// Fala sempre com o host da câmera cadastrada; dos endereços que a câmera devolve
// aproveitamos só porta e caminho, nunca o host (evita a câmera mandar a gente pra outro lugar).

// Pelo padrão ONVIF, x positivo seria direita, mas na Xiongmai/iCSee o pan vem invertido
// (testado na XM535 em 18/12/2026). Se outra marca girar ao contrário, isto vira opção.
export const DIRECTIONS = {
  up: [0, 0.5],
  down: [0, -0.5],
  left: [0.5, 0],
  right: [-0.5, 0],
};

export function escapeXml(s) {
  return String(s).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);
}

function unescapeXml(s) {
  return s.replace(/&(lt|gt|amp|apos|quot);/g, (_, e) => ({ lt: "<", gt: ">", amp: "&", apos: "'", quot: '"' })[e]);
}

export function isValidPresetToken(t) {
  return typeof t === "string" && /^[\w.-]{1,64}$/.test(t);
}

export function isValidPresetName(n) {
  return typeof n === "string" && n.trim().length > 0 && n.length <= 32 && !/[\u0000-\u001f<>&"']/.test(n) && !/^\s*\d+\s*$/.test(n);
}

export function cameraFromUrl(rtspUrl) {
  try {
    const u = new URL(rtspUrl);
    if (!u.hostname) return null;
    return { host: u.hostname, user: decodeURIComponent(u.username), pass: decodeURIComponent(u.password) };
  } catch {
    return null;
  }
}

function securityHeader(user, pass) {
  const nonce = crypto.randomBytes(16);
  const created = new Date().toISOString();
  const digest = crypto.createHash("sha1").update(Buffer.concat([nonce, Buffer.from(created), Buffer.from(pass)])).digest("base64");
  return `<s:Header><Security s:mustUnderstand="1" xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"><UsernameToken><Username>${escapeXml(user)}</Username><Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">${digest}</Password><Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">${nonce.toString("base64")}</Nonce><Created xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">${created}</Created></UsernameToken></Security></s:Header>`;
}

// Fica com porta e caminho do XAddr; o host é sempre o da câmera cadastrada.
export function pathFromXAddr(xaddr, fallbackPort) {
  try {
    const u = new URL(xaddr);
    return { port: Number(u.port) || 80, path: u.pathname };
  } catch {
    return { port: fallbackPort, path: null };
  }
}

export function parsePresets(xml) {
  const out = [];
  const re = /<(?:\w+:)?Preset\b[^>]*\btoken="([^"]*)"[^>]*>([\s\S]*?)<\/(?:\w+:)?Preset>/g;
  for (const m of xml.matchAll(re)) {
    const name = (m[2].match(/<(?:\w+:)?Name>([^<]*)</) || [])[1];
    const token = unescapeXml(m[1]);
    if (isValidPresetToken(token)) out.push({ token, name: unescapeXml(name || token) });
  }
  return out;
}

export function namedOnly(presets) {
  return presets.filter((p) => !/^\d+$/.test(p.name.trim()));
}

export function createPtz(camera, { port = 8899, fetchImpl = fetch, timeoutMs = 4000 } = {}) {
  let info = null; // { profileToken, ptz: {port, path} }

  async function call(target, body) {
    const env = `<?xml version="1.0" encoding="UTF-8"?><s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope">${securityHeader(camera.user, camera.pass)}<s:Body>${body}</s:Body></s:Envelope>`;
    const res = await fetchImpl(`http://${camera.host}:${target.port}${target.path}`, {
      method: "POST",
      headers: { "Content-Type": "application/soap+xml; charset=utf-8" },
      body: env,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`ONVIF ${res.status}`);
    return text;
  }

  async function probe() {
    if (info) return info;
    const caps = await call(
      { port, path: "/onvif/device_service" },
      `<GetCapabilities xmlns="http://www.onvif.org/ver10/device/wsdl"><Category>All</Category></GetCapabilities>`,
    );
    const xaddr = (tag) => (caps.match(new RegExp(`<(?:\\w+:)?${tag}>[\\s\\S]*?<(?:\\w+:)?XAddr>([^<]*)<`)) || [])[1];
    const ptzX = xaddr("PTZ");
    const mediaX = xaddr("Media");
    if (!ptzX || !mediaX) return (info = { supported: false });
    const media = pathFromXAddr(mediaX, port);
    const ptz = pathFromXAddr(ptzX, port);
    if (!media.path || !ptz.path) return (info = { supported: false });
    const profiles = await call(media, `<GetProfiles xmlns="http://www.onvif.org/ver10/media/wsdl"/>`);
    let profileToken = null;
    for (const m of profiles.matchAll(/<(?:\w+:)?Profiles\b[^>]*\btoken="([^"]*)"[^>]*>([\s\S]*?)<\/(?:\w+:)?Profiles>/g)) {
      if (/PTZConfiguration/.test(m[2]) && isValidPresetToken(m[1])) {
        profileToken = m[1];
        break;
      }
    }
    info = profileToken ? { supported: true, profileToken, ptz } : { supported: false };
    return info;
  }

  // Endereço da foto (JPEG) que a câmera tira na hora. Serve pro aviso de movimento.
  // Na Xiongmai o endereço leva usuário e senha na query: nunca logar nem mostrar.
  let snap; // undefined = ainda não perguntou; null = câmera não tem
  async function snapshotUri() {
    if (snap !== undefined) return snap;
    const caps = await call(
      { port, path: "/onvif/device_service" },
      `<GetCapabilities xmlns="http://www.onvif.org/ver10/device/wsdl"><Category>Media</Category></GetCapabilities>`,
    );
    const mediaX = (caps.match(/<(?:\w+:)?Media>[\s\S]*?<(?:\w+:)?XAddr>([^<]*)</) || [])[1];
    const media = mediaX && pathFromXAddr(mediaX, port);
    if (!media?.path) return (snap = null);
    const profiles = await call(media, `<GetProfiles xmlns="http://www.onvif.org/ver10/media/wsdl"/>`);
    const token = (profiles.match(/<(?:\w+:)?Profiles\b[^>]*\btoken="([^"]*)"/) || [])[1];
    if (!isValidPresetToken(token)) return (snap = null);
    const xml = await call(media, `<GetSnapshotUri xmlns="http://www.onvif.org/ver10/media/wsdl"><ProfileToken>${escapeXml(token)}</ProfileToken></GetSnapshotUri>`);
    const raw = (xml.match(/<(?:\w+:)?Uri>([^<]*)</) || [])[1];
    try {
      const u = new URL(unescapeXml(raw));
      if (u.protocol !== "http:") return (snap = null);
      snap = `http://${camera.host}${u.port ? `:${u.port}` : ""}${u.pathname}${u.search}`;
    } catch {
      snap = null;
    }
    return snap;
  }

  async function ptzCall(body) {
    const i = await probe();
    if (!i.supported) throw new Error("Câmera sem PTZ.");
    return call(i.ptz, body.replace("{P}", escapeXml(i.profileToken)));
  }

  const NS = `xmlns="http://www.onvif.org/ver20/ptz/wsdl"`;
  const TT = `xmlns:tt="http://www.onvif.org/ver10/schema"`;

  return {
    probe,
    snapshotUri,
    async move(dir) {
      if (typeof dir !== "string" || !Object.hasOwn(DIRECTIONS, dir)) throw new Error("Direção inválida.");
      const v = DIRECTIONS[dir];
      await ptzCall(`<ContinuousMove ${NS} ${TT}><ProfileToken>{P}</ProfileToken><Velocity><tt:PanTilt x="${v[0]}" y="${v[1]}"/></Velocity></ContinuousMove>`);
    },
    async stop() {
      await ptzCall(`<Stop ${NS}><ProfileToken>{P}</ProfileToken><PanTilt>true</PanTilt><Zoom>true</Zoom></Stop>`);
    },
    // Posições sem nome (a câmera chama só de "2", "100"...) vêm de fábrica ou do iCSee
    // e não dizem nada pra quem olha: a página mostra só as que têm nome de verdade.
    async presets() {
      return namedOnly(parsePresets(await ptzCall(`<GetPresets ${NS}><ProfileToken>{P}</ProfileToken></GetPresets>`)));
    },
    async gotoPreset(token) {
      if (!isValidPresetToken(token)) throw new Error("Posição inválida.");
      await ptzCall(`<GotoPreset ${NS}><ProfileToken>{P}</ProfileToken><PresetToken>${escapeXml(token)}</PresetToken></GotoPreset>`);
    },
    async setPreset(name) {
      if (!isValidPresetName(name)) throw new Error("Dê um nome com letras (ex.: portão), até 32, sem < > & aspas.");
      const xml = await ptzCall(`<SetPreset ${NS}><ProfileToken>{P}</ProfileToken><PresetName>${escapeXml(name.trim())}</PresetName></SetPreset>`);
      return (xml.match(/<(?:\w+:)?PresetToken>([^<]*)</) || [])[1] || null;
    },
  };
}
