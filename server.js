// 정적 파일 + WebRTC 시그널링(WebSocket) 서버
const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3000;
const MAX_PER_ROOM = 8;
const rooms = new Map(); // code -> Set<ws>

const server = http.createServer((req, res) => {
  if (req.url === "/config") {
    const ice = [{ urls: "stun:stun.l.google.com:19302" }];
    if (process.env.TURN_URL) {
      ice.push({ urls: process.env.TURN_URL.split(","), username: process.env.TURN_USER, credential: process.env.TURN_PASS });
    }
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    return res.end(JSON.stringify({ ice }));
  }
  if (req.url === "/healthz") { res.writeHead(200); return res.end("ok"); }
  fs.readFile(path.join(__dirname, "public", "index.html"), (e, d) => {
    if (e) { res.writeHead(500); return res.end("error"); }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(d);
  });
});

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 64 * 1024 });

wss.on("connection", (ws, req) => {
  const code = new URL(req.url, "http://x").searchParams.get("room") || "";
  if (!/^\d{6}$/.test(code)) return ws.close(1008, "bad code");
  let set = rooms.get(code);
  if (!set) rooms.set(code, (set = new Set()));
  if (set.size >= MAX_PER_ROOM) return ws.close(1008, "room full");
  set.add(ws);
  ws.alive = true;
  ws.on("pong", () => (ws.alive = true));
  ws.on("message", (data) => {
    for (const peer of set) if (peer !== ws && peer.readyState === 1) peer.send(data.toString());
  });
  ws.on("close", () => { set.delete(ws); if (!set.size) rooms.delete(code); });
});

setInterval(() => {
  wss.clients.forEach((ws) => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); });
}, 30000);

server.listen(PORT, () => console.log("CCTV server on :" + PORT));
