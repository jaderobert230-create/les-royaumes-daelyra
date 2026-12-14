import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const root = dirname(fileURLToPath(import.meta.url));
const port = 18000 + Math.floor(Math.random() * 20000);
const dataDir = await mkdtemp(join(tmpdir(), "aelyra-smoke-"));
const child = spawn(process.execPath, ["server.js"], {
  cwd: root,
  env: { ...process.env, PORT: String(port), DATA_DIR: dataDir },
  stdio: ["ignore", "pipe", "pipe"]
});
let stderr = "";
child.stderr.on("data", chunk => { stderr += chunk.toString(); });

async function waitForServer() {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error("Server exited early: " + stderr);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      if (response.ok) return await response.json();
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("Server did not become healthy: " + stderr);
}
const inbox = new WeakMap();
function connect() {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  inbox.set(ws, []);
  ws.on("message", raw => {
    try { inbox.get(ws).push(JSON.parse(raw.toString())); } catch {}
  });
  return new Promise((resolve, reject) => {
    ws.once("open", () => resolve(ws));
    ws.once("error", reject);
  });
}
function nextJson(ws, predicate, timeout = 3000) {
  const history = inbox.get(ws) || [];
  const existing = history.find(predicate);
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error("Timed out waiting for WebSocket message")); }, timeout);
    const onMessage = raw => {
      let value;
      try { value = JSON.parse(raw.toString()); } catch { return; }
      if (predicate(value)) { cleanup(); resolve(value); }
    };
    const cleanup = () => { clearTimeout(timer); ws.off("message", onMessage); };
    ws.on("message", onMessage);
  });
}

try {
  const health = await waitForServer();
  if (!health.ok || health.storage !== "temporary-file") throw new Error("Unexpected health response: " + JSON.stringify(health));
  const first = await connect();
  const second = await connect();
  const third = await connect();
  await Promise.all([
    nextJson(first, m => m.type === "welcome"),
    nextJson(second, m => m.type === "welcome"),
    nextJson(third, m => m.type === "welcome")
  ]);
  const chatReceived = nextJson(second, m => m.type === "chat" && m.text === "smoke-test");
  first.send(JSON.stringify({ type: "chat", text: "smoke-test" }));
  await chatReceived;

  const realmMove = nextJson(first, m => m.type === "leave" && m.realm === "valdoria");
  third.send(JSON.stringify({ type: "move", x: 260, z: 0, heading: 0, realm: "sylvaris" }));
  await realmMove;
  const foreignChat = nextJson(first, m => m.type === "chat" && m.text === "realm-private-test", 800)
    .then(() => true, () => false);
  third.send(JSON.stringify({ type: "chat", text: "realm-private-test" }));
  if (await foreignChat) throw new Error("Chat leaked across realm boundaries.");

  first.close();
  second.close();
  third.close();
  console.log("Smoke test passed: HTTP health, WebSocket connections, chat broadcast and realm isolation.");
} finally {
  child.kill("SIGTERM");
  await Promise.race([once(child, "exit"), new Promise(resolve => setTimeout(resolve, 3000))]);
  await rm(dataDir, { recursive: true, force: true });
}
