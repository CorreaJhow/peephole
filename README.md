<p align="center">
  <img src="brand/logo.svg" alt="Peephole logo" width="72" height="72" />
</p>

<h1 align="center">Peephole</h1>

<p align="center"><b>Your cameras. Your network. Nobody else.</b></p>

<p align="center">
  <b>English</b> | <a href="README.pt-BR.md">Português (BR)</a> · <a href="https://peephole-zeta.vercel.app">Website</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-D9A441?style=flat-square&labelColor=1A1815" /></a>
  <img alt="Node 22+" src="https://img.shields.io/badge/node-22%2B-D9A441?style=flat-square&labelColor=1A1815" />
  <img alt="Windows" src="https://img.shields.io/badge/platform-Windows-D9A441?style=flat-square&labelColor=1A1815" />
</p>

A lightweight, open-source live viewer for home IP cameras (RTSP/ONVIF, including iCSee/Xiongmai). It runs on your PC and you watch in any browser: PC, phone or TV. **No cloud, no account, no port opened on your router.**

<p align="center">
  <img src="site/public/app.jpg" alt="Peephole showing a live camera with the PTZ arrows on the side" width="100%" />
</p>
<p align="center"><sub>Screenshot made with the built-in test camera (<code>npm run camera-fake</code>), not a real home.</sub></p>

## Why

Camera apps like iCSee are heavy, full of ads and send your video through someone else's servers just to show you your own living room. Peephole does one thing, live view, and keeps it on your machine:

- **Low latency.** Video is remuxed (not re-encoded) by [go2rtc](https://github.com/AlexxIT/go2rtc) and played over MSE. Under a second in practice.
- **Small.** One Node process plus one binary. Recording stays with your camera app or NVR.
- **Remote access without exposure.** Away from home you connect through [Tailscale](https://tailscale.com), a private network between your own devices. Nothing listens on the internet.

## How it works

```
camera (RTSP) ──► go2rtc (127.0.0.1 only) ──► Peephole server ──► your browser
                                              login + Host/Origin check
```

The camera URL (with its user and password) never leaves the server. The browser only gets the video stream, after login.

## Features

- Live view in the browser, works on phones
- Fullscreen (button, double tap or `F`), "fill the screen" mode, controls that hide themselves
- Installs as a desktop app (Chrome/Edge: "Install app"), own window and taskbar icon
- Installs as a phone app (iPhone: "Add to Home Screen"; Android: "Install app") over HTTPS from `tailscale serve`
- Battery saver mode for leaving the phone on as a monitor: black screen, screen kept on, video stops in the background, camera substream
- Floating mini window that stays on top of other windows (picture-in-picture)
- Sound button (starts muted)
- Telegram or e-mail alert when the camera goes offline and when it comes back (off by default; the message only carries the time, no IP, address or image)
- Motion alert in up to 3 areas you draw on the image (e.g. the gate), with optional schedule (off by default; the message only carries the area name and the time)
- Pan/tilt arrows (ONVIF PTZ) and saved positions
- Side-by-side mode for dual-lens cameras that send both lenses stacked in one stream
- "Check connection" and "Reconnect" buttons
- Optional LAN mode for smart TVs (off by default)

## Quick start

Requirements: Windows 10/11, [Node.js 22+](https://nodejs.org).

```bash
git clone https://github.com/CorreaJhow/peephole.git
cd peephole
npm run setup     # installs dependencies and downloads go2rtc (SHA256 checked)
npm start
```

Open http://127.0.0.1:4173, create your password and paste your camera's RTSP address (for iCSee/Xiongmai it is usually `rtsp://<camera-ip>:554/...`, check your model).

No camera at hand? `npm run camera-fake` starts a test RTSP camera at `rtsp://127.0.0.1:8554/fake` (needs [ffmpeg](https://ffmpeg.org)).

### Watching from your phone

1. Install Tailscale on the PC and on the phone, same account.
2. Restart Peephole. It detects the Tailscale IP and starts listening on it too.
3. On the phone, open `http://<pc-tailscale-ip>:4173`.

### Phone app (HTTPS with `tailscale serve`)

Phones only install a real app (and keep the screen on) over HTTPS. `tailscale serve` gives Peephole an `https://<pc>.<tailnet>.ts.net` address with a valid certificate, visible only inside your tailnet. No port is opened on the router.

1. In the Tailscale admin console, under **DNS**, turn on **MagicDNS** and **HTTPS Certificates** (once).
2. On the PC: `tailscale serve --bg 4173`
3. Restart Peephole and open `https://<pc>.<tailnet>.ts.net` on the phone (the address shows in `tailscale serve status`). iPhone: Safari, Share, **Add to Home Screen**. Android: Chrome menu, **Install app**.

Peephole only accepts its own machine name (read from `tailscale status`), never other `.ts.net` hosts. **Do not use `tailscale funnel`**: it puts the camera on the open internet. Peephole refuses requests that arrive through Funnel anyway. To stop: `tailscale serve reset`.

The service worker caches nothing: pages, `/api`, video and snapshots always come from the PC, behind the password. Without a connection the app shows "no connection to Peephole" instead of the browser error page.

### Battery saver mode

The moon button on the video. The choice is remembered on that device.

- Black screen, dimmed video, controls hide after 3 s (tap to bring them back).
- Keeps the screen on (Wake Lock) only while the app is open and visible. On older iPhones without Wake Lock, set **Settings > Display & Brightness > Auto-Lock** to "Never" while using it.
- Stops the video when the app goes to the background (screen locked, other app) and reconnects on its own when you come back.
- Uses the camera substream (low resolution) when Peephole knows how to build it (iCSee/Xiongmai, Hikvision, Dahua/Intelbras). Otherwise it stays on the main stream and says so in the status.

Battery numbers: _pending, measured with the test camera (1 h, saver on and off)._

### Alerts (Telegram or e-mail)

Click the bell. Peephole checks the camera every 30 s and only calls it "offline" after 2 failures in a row. At most one offline alert every 10 min.

- **Telegram:** create a bot with @BotFather, paste its token, get your chat id from @userinfobot, then send "hi" to your bot.
- **Gmail:** server `smtp.gmail.com`, port 465 and an [app password](https://myaccount.google.com/apppasswords) (needs 2-step verification). Ports 465 and 587 only, always encrypted.

The bot token and the e-mail password stay in your local config and are never sent back to the browser.

### Motion alert in a marked area

Click the dashed square, drag on the image to draw up to 3 areas and name them ("Gate"). While that panel is open, an area flashes when something moves inside it, so you can tune the sensitivity without getting messages. Turn the alert on, optionally set a schedule (e.g. 22:00 to 06:00) and save.

- The movement has to last about 2 s, and a change in the whole image (lights, night mode) is ignored.
- At most one alert every 5 min per area. It goes to the channels you set up under the bell.
- Peephole asks the camera for a still photo over ONVIF (about 1 per second, ~5% of one CPU core on our test PC). Cameras without ONVIF snapshots fall back to go2rtc, which needs [ffmpeg](https://ffmpeg.org) and is heavier.

## Security

Peephole shows the inside of someone's home, so the rules are strict and tested (`npm test`):

1. **Never listens on all interfaces.** Only `127.0.0.1` and the Tailscale IP. The LAN IP only when you turn LAN mode on. HTTPS comes from `tailscale serve` (tailnet only); Funnel requests are refused.
2. **No UPnP, NAT-PMP, mDNS or SSDP**, not even in transitive dependencies. A test fails if one shows up.
3. **No default password.** The first visit asks you to create one. The session secret is generated per install and stays on your machine. Login lasts 30 days on that device (HttpOnly, SameSite=Strict, Secure over HTTPS); **Sign out** ends the session on the server and clears the browser cache. Sessions survive a restart: `%APPDATA%/peephole/sessions.json` keeps only a SHA-256 hash of each session id and its expiry, never the id itself.
4. **Host/Origin allowlist** on every request and WebSocket, which blocks DNS rebinding.
5. **Motion detection stays home.** The comparison photos live only in memory, are never written to disk and never leave the PC; no route returns an image.
6. **Nothing cached on the phone.** The service worker never stores pages, `/api`, video or snapshots.

Check it yourself:

```bash
curl -i -H "Host: evil.example" http://127.0.0.1:4173/   # 403
curl -i http://127.0.0.1:4173/                           # 302 -> /login
```

Found a problem? Please report it privately: see [SECURITY.md](SECURITY.md).

## Limits

- Live view only, no recording (by design).
- One camera for now. Multi-camera is planned.
- Windows only for now (the go2rtc download is pinned to the Windows build).
- Tested with a Xiongmai XM535 dual-lens camera. Other RTSP/ONVIF cameras should work; PTZ direction may vary by brand.

## Possible next features

Ideas, in order, with no dates. Want one sooner or have another? Open an [issue](https://github.com/CorreaJhow/peephole/issues).

1. **Snapshot with the alert.** Optional and off by default: a still image goes along with the message.
2. **Multiple cameras.** A grid with every camera and one tap to open any of them.
3. **One-click installer, Linux and macOS.** No Node or git needed to get started.
4. **Find the camera on its own.** Lists the cameras on your network, no RTSP URL to paste.
5. **Short clip of the moment.** Saves a few seconds when an alert fires.
6. **Family logins.** Each person with their own password, and you can revoke one.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) (in Portuguese). Security rules there are non-negotiable.

## Contact

Questions, ideas or bugs: open an [issue](https://github.com/CorreaJhow/peephole/issues). To talk to me: [LinkedIn](https://www.linkedin.com/in/jhonatas-r-correa) · [Instagram](https://www.instagram.com/jhow_correa). Security holes go through the [private report](https://github.com/CorreaJhow/peephole/security), never a public issue.

## Support

Peephole is free and stays free. If it helps you, [buy me a coffee](https://link.mercadopago.com.br/coffewithpeephole) (Mercado Pago: Pix or card, any amount).

## License

[MIT](LICENSE) · made by Jhonatas Correa
