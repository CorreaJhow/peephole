import http from "node:http";
import net from "node:net";
import { isAllowedRequest } from "./hostGuard.js";
import { GO2RTC_PORT, STREAM, SUB_STREAM } from "./go2rtc.js";

// Só o WebSocket do stream passa pro go2rtc, sempre com src fixo (principal ou leve).
// A API dele (/api/streams, /api/config) expõe a URL da câmera com senha — nunca é exposta.
export function attachWsProxy(server, { sessionMiddleware, allowedHosts }) {
  server.on("upgrade", (req, socket, head) => {
    const reject = (code) => {
      socket.end(`HTTP/1.1 ${code}\r\nConnection: close\r\n\r\n`);
    };

    const url = new URL(req.url, "http://x");
    if (url.pathname !== "/api/ws") return reject("404 Not Found");
    const src = url.searchParams.get("q") === "low" ? SUB_STREAM : STREAM; // só esses dois, nunca o que vier
    if (!isAllowedRequest(req.headers, allowedHosts)) return reject("403 Forbidden");

    sessionMiddleware(req, new http.ServerResponse(req), () => {
      if (!req.session?.authenticated) return reject("401 Unauthorized");

      connectWithRetry(10, (err, upstream) => {
        if (err) return reject("502 Bad Gateway");
        const headers = [
          `GET /api/ws?src=${src} HTTP/1.1`,
          `Host: 127.0.0.1:${GO2RTC_PORT}`,
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Key: ${req.headers["sec-websocket-key"]}`,
          `Sec-WebSocket-Version: ${req.headers["sec-websocket-version"]}`,
        ];
        upstream.write(headers.join("\r\n") + "\r\n\r\n");
        if (head?.length) upstream.write(head);
        upstream.pipe(socket);
        socket.pipe(upstream);
        upstream.on("error", () => socket.destroy());
        socket.on("error", () => upstream.destroy());
        socket.on("close", () => upstream.destroy());
      });
    });
  });
}

// go2rtc pode estar reiniciando (troca de câmera): tenta por ~5s antes de desistir.
function connectWithRetry(tries, cb) {
  const sock = net.connect(GO2RTC_PORT, "127.0.0.1");
  sock.once("connect", () => cb(null, sock));
  sock.once("error", (err) => {
    sock.destroy();
    if (tries <= 1) return cb(err);
    setTimeout(() => connectWithRetry(tries - 1, cb), 500);
  });
}
