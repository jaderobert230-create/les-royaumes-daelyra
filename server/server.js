import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT || 8080);
const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const clients = new Map();
const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);\n  if (pathname === "/health") { res.writeHead(200, {"Content-Type":"application/json"}).end(JSON.stringify({ok:true,players:clients.size,service:"aelyra-realtime"})); return; }
  const path = resolve(ROOT, "." + pathname);
  if (path !== ROOT && !path.startsWith(ROOT + sep)) { res.writeHead(403).end("Forbidden"); return; }
  try {
    const data = await readFile(path);
    const type = ({".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json"})[extname(path)] || "application/octet-stream";
    res.writeHead(200, {"Content-Type":type,"X-Content-Type-Options":"nosniff","Cache-Control":"no-cache"}).end(data);
  } catch { res.writeHead(404).end("Not found"); }
});
const wss = new WebSocketServer({ server, maxPayload: 2048 });
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
function broadcast(data, except) {
  const msg = JSON.stringify(data);
  for (const [ws] of clients) if (ws !== except && ws.readyState === 1) ws.send(msg);
}
wss.on("connection", ws => {
  const id = randomUUID();
  const player = {id,x:0,z:0,heading:0,name:"Voyageur"};
  clients.set(ws, player);
  ws.send(JSON.stringify({type:"welcome",id,players:[...clients.values()].filter(p=>p.id!==id)}));
  broadcast({type:"join",player},ws);
  let lastMessage = 0;
  ws.on("message", raw => {
    const now = Date.now();
    if (now-lastMessage < 40) return;
    lastMessage = now;
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === "move") {
      const x = Number(msg.x), z = Number(msg.z), heading = Number(msg.heading);
      if (![x,z,heading].every(Number.isFinite)) return;
      player.x = clamp(x,-100,100);
      player.z = clamp(z,-100,100);
      player.heading = heading;
      broadcast({type:"move",player},ws);
    } else if (msg.type === "chat") {
      const text = String(msg.text || "").trim().slice(0,160);
      if (text) broadcast({type:"chat",id,name:player.name,text});
    } else if (msg.type === "name") {
      player.name = String(msg.name || "Voyageur").replace(/[<>]/g,"").trim().slice(0,18) || "Voyageur";
      broadcast({type:"rename",id,name:player.name});
    }
  });
  ws.on("close",()=>{clients.delete(ws);broadcast({type:"leave",id});});
});
server.listen(PORT,()=>console.log("Aëlyra server listening on "+PORT));
