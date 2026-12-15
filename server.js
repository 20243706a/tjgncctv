// 정적 파일 + WebRTC 시그널링(WebSocket) 서버
const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3000;
const MAX_PER_ROOM = 8;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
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
  const pub = path.join(__dirname, "public");
  let p;
  try { p = decodeURIComponent(req.url.split("?")[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (p === "/") p = "/index.html";
  const f = path.normalize(path.join(pub, p));
  if (!f.startsWith(pub)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end("not found"); }
    const h = { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" };
    if (p === "/sw.js" || p === "/index.html") h["Cache-Control"] = "no-cache";
    res.writeHead(200, h);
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
