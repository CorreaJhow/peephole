import { test } from "node:test";
import assert from "node:assert/strict";
import { createPtz, cameraFromUrl, escapeXml, isValidPresetName, isValidPresetToken, namedOnly, parsePresets } from "./onvif.js";

const CAPS = `<tds:Capabilities><tt:Media><tt:XAddr>http://10.9.9.9:8899/onvif/Media</tt:XAddr></tt:Media><tt:PTZ><tt:XAddr>http://10.9.9.9:8899/onvif/ptz_service</tt:XAddr></tt:PTZ></tds:Capabilities>`;
const PROFILES = `<trt:Profiles token="000" fixed="true"><tt:Name>main</tt:Name><tt:PTZConfiguration token="ptz0"/></trt:Profiles>`;

function fakeCamera(extra = {}) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, body: opts.body });
    let text = "<ok/>";
    if (opts.body.includes("GetCapabilities")) text = extra.caps ?? CAPS;
    else if (opts.body.includes("GetProfiles")) text = PROFILES;
    else if (opts.body.includes("GetPresets")) text = `<tptz:Preset token="1"><tt:Name>portao</tt:Name></tptz:Preset>`;
    else if (opts.body.includes("SetPreset")) text = `<tptz:PresetToken>7</tptz:PresetToken>`;
    else if (opts.body.includes("GetSnapshotUri")) text = extra.snap ?? "<x/>";
    return { ok: true, status: 200, text: async () => text };
  };
  return { calls, ptz: createPtz({ host: "192.168.1.130", user: "u", pass: "p" }, { fetchImpl }) };
}

test("usa o host da câmera cadastrada, não o que a câmera devolve", async () => {
  const { calls, ptz } = fakeCamera();
  await ptz.move("left");
  for (const c of calls) assert.match(c.url, /^http:\/\/192\.168\.1\.130:8899\//);
  assert.match(calls.at(-1).url, /\/onvif\/ptz_service$/);
  assert.match(calls.at(-1).body, /ContinuousMove[\s\S]*<ProfileToken>000<[\s\S]*x="0.5" y="0"/);
});

test("direção fora da lista é recusada", async () => {
  const { ptz } = fakeCamera();
  await assert.rejects(ptz.move("diagonal"), /Direção/);
  await assert.rejects(ptz.move("__proto__"), /Direção/);
});

test("sem PTZ nas capacidades: não suportado", async () => {
  const { ptz } = fakeCamera({ caps: `<tt:Media><tt:XAddr>http://x:8899/onvif/Media</tt:XAddr></tt:Media>` });
  assert.equal((await ptz.probe()).supported, false);
  await assert.rejects(ptz.stop(), /sem PTZ/);
});

test("posições: lista, vai e salva com nome escapado", async () => {
  const { calls, ptz } = fakeCamera();
  assert.deepEqual(await ptz.presets(), [{ token: "1", name: "portao" }]);
  await ptz.gotoPreset("1");
  assert.match(calls.at(-1).body, /<PresetToken>1<\/PresetToken>/);
  assert.equal(await ptz.setPreset("Rua"), "7");
  await assert.rejects(ptz.gotoPreset("1</PresetToken><x>"), /inválida/);
  await assert.rejects(ptz.setPreset("<script>"), /Dê um nome/);
});

test("validações e utilitários", () => {
  assert.equal(escapeXml(`<a&"'>`), "&lt;a&amp;&quot;&apos;&gt;");
  assert.ok(isValidPresetName("Portão da frente"));
  assert.ok(!isValidPresetName(""));
  assert.ok(!isValidPresetName("100"));
  assert.deepEqual(namedOnly([{ token: "2", name: "2" }, { token: "3", name: "Portão" }]), [{ token: "3", name: "Portão" }]);
  assert.ok(!isValidPresetName("x".repeat(33)));
  assert.ok(isValidPresetToken("Preset_1"));
  assert.ok(!isValidPresetToken("a b"));
  assert.deepEqual(parsePresets(`<Preset token="bad token"><Name>x</Name></Preset>`), []);
  assert.deepEqual(cameraFromUrl("rtsp://ad%40m:s%26nh@10.0.0.5:554/x"), { host: "10.0.0.5", user: "ad@m", pass: "s&nh" });
  assert.equal(cameraFromUrl("lixo"), null);
});

test("foto da câmera: pega o endereço do ONVIF, mas sempre no host cadastrado", async () => {
  const { calls, ptz } = fakeCamera({
    snap: `<trt:MediaUri><tt:Uri>http://10.9.9.9/webcapture.jpg?command=snap&amp;channel=0&amp;user=admin&amp;password=s3gredo</tt:Uri></trt:MediaUri>`,
  });
  const uri = await ptz.snapshotUri();
  assert.equal(uri, "http://192.168.1.130/webcapture.jpg?command=snap&channel=0&user=admin&password=s3gredo");
  assert.match(calls.at(-1).body, /GetSnapshotUri[\s\S]*<ProfileToken>000</);
});

test("câmera sem foto ONVIF: devolve null em vez de quebrar", async () => {
  const { ptz } = fakeCamera({ snap: "<x/>" });
  assert.equal(await ptz.snapshotUri(), null);
});
