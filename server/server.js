import { createServer } from "node:http";
import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { WebSocketServer } from "ws";
import { Pool } from "pg";

const scrypt = promisify(scryptCallback);
const PORT = Number(process.env.PORT || 8080);
const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DATA_DIR = resolve(process.env.DATA_DIR || "/tmp/aelyra-data");
const ACCOUNTS_FILE = resolve(DATA_DIR, "accounts.json");
const dbPool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: false } : undefined,
  max: 5
}) : null;
const clients = new Map();
let accounts = {};
let writeQueue = Promise.resolve();

async function loadAccounts() {
  await mkdir(DATA_DIR, { recursive: true });
  if (dbPool) {
    await dbPool.query(`CREATE TABLE IF NOT EXISTS aelyra_accounts (
      username_key TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      save JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    const result = await dbPool.query("SELECT username_key, username, salt, password_hash, save, created_at FROM aelyra_accounts");
    for (const row of result.rows) accounts[row.username_key] = {
      username: row.username, salt: row.salt, hash: row.password_hash,
      save: row.save, createdAt: row.created_at
    };
    if (result.rowCount === 0) {
      try {
        const parsed = JSON.parse(await readFile(ACCOUNTS_FILE, "utf8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          accounts = parsed;
          await persistAccounts();
        }
      } catch (error) {
        if (error.code !== "ENOENT") console.error("Could not import legacy account file:", error);
      }
    }
    return;
  }
  try {
    const parsed = JSON.parse(await readFile(ACCOUNTS_FILE, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) accounts = parsed;
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Could not read account database:", error);
  }
}
function persistAccounts() {
  writeQueue = writeQueue.catch(() => {}).then(async () => {
    if (dbPool) {
      const client = await dbPool.connect();
      try {
        await client.query("BEGIN");
        for (const [key, account] of Object.entries(accounts)) {
          await client.query(
            `INSERT INTO aelyra_accounts (username_key, username, salt, password_hash, save, created_at)
             VALUES ($1, $2, $3, $4, $5::jsonb, COALESCE($6::timestamptz, NOW()))
             ON CONFLICT (username_key) DO UPDATE SET
               username = EXCLUDED.username, salt = EXCLUDED.salt,
               password_hash = EXCLUDED.password_hash, save = EXCLUDED.save`,
            [key, account.username, account.salt, account.hash, JSON.stringify(account.save || null), account.createdAt || null]
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      return;
    }
    await mkdir(DATA_DIR, { recursive: true });
    const temp = ACCOUNTS_FILE + ".tmp";
    await writeFile(temp, JSON.stringify(accounts), { mode: 0o600 });
    await rename(temp, ACCOUNTS_FILE);
  });
  return writeQueue;
}
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const cleanName = value => String(value || "").trim().replace(/[^\p{L}\p{N}_ -]/gu, "").slice(0,18);
function publicPlayer(player) {
  return { id:player.id, x:player.x, z:player.z, heading:player.heading, name:player.name, realm:player.realm };
}
function safeSave(data) {
  if (!data || typeof data !== "object") return null;
  const realms = ["valdoria","sylvaris","khardum","nerelys","cendreval","astrelys"];
  const number = (v, fallback, min, max) => Number.isFinite(Number(v)) ? clamp(Number(v),min,max) : fallback;
  return {
    hp:number(data.hp,100,1,100), mp:number(data.mp,100,0,100),
    xp:number(data.xp,0,0,29), lvl:Math.floor(number(data.lvl,1,1,999)),
    gold:Math.floor(number(data.gold,0,0,999999)), kills:Math.floor(number(data.kills,0,0,999999)),
    potions:Math.floor(number(data.potions,0,0,99)),
    realm:realms.includes(data.realm)?data.realm:"valdoria",
    questActive:data.questActive===true,
    questKills:Math.floor(number(data.questKills,0,0,2))
  };
}
const pendingUsernames = new Set();
async function authenticate(ws, player, action, msg) {
  const username = cleanName(msg.username);
  const key = username.toLocaleLowerCase("fr");
  if (username.length < 3 || username.length > 18 || !/^[\p{L}\p{N}_ -]+$/u.test(username)) {
    ws.send(JSON.stringify({type:"auth",ok:false,message:"Pseudo : 3 à 18 lettres, chiffres, espaces, tirets ou _."})); return;
  }
  const existing = Object.entries(accounts).find(([accountKey, account]) =>
    account.username.toLocaleLowerCase("fr") === key
  );
  if (action === "register" && (existing || pendingUsernames.has(key))) {
    ws.send(JSON.stringify({type:"auth",ok:false,message:"Ce pseudo est déjà utilisé. Choisis-en un autre."})); return;
  }
  if (action === "login" && !existing) {
    ws.send(JSON.stringify({type:"auth",ok:false,message:"Ce pseudo n’existe pas. Crée-le d’abord."})); return;
  }
  if (action !== "register" && action !== "login" && action !== "enter") return;
  if (action === "enter" && pendingUsernames.has(key) && !existing) {
    ws.send(JSON.stringify({type:"auth",ok:false,message:"Création en cours. Réessaie dans un instant."})); return;
  }
  if (action === "enter" && existing) action = "login";
  else if (action === "enter") action = "register";
  if (action === "register") pendingUsernames.add(key);
  try {
    let account;
    let accountKey;
    if (action === "login") {
      [accountKey, account] = existing;
    } else {
      accountKey = key;
      const salt = randomBytes(16).toString("hex");
      const hash = randomBytes(64).toString("hex");
      account = accounts[accountKey] = {
        username, salt, hash, save:safeSave(null), createdAt:new Date().toISOString()
      };
      await persistAccounts();
    }
    player.accountKey = accountKey;
    player.name = account.username;
    ws.send(JSON.stringify({type:"auth",ok:true,name:player.name,save:account.save||null}));
    broadcastRealm(player.realm,{type:"rename",id:player.id,name:player.name,realm:player.realm},ws);
  } finally {
    if (action === "register") pendingUsernames.delete(key);
  }
}
async function authenticateGoogle(ws, player, credential) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) { ws.send(JSON.stringify({type:"auth",ok:false,message:"La connexion Google n’est pas encore configurée."})); return; }
  if (typeof credential !== "string" || credential.length < 100 || credential.length > 10000) { ws.send(JSON.stringify({type:"auth",ok:false,message:"Jeton Google invalide."})); return; }
  const response = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credential));
  if (!response.ok) { ws.send(JSON.stringify({type:"auth",ok:false,message:"Google n’a pas validé cette connexion. Réessaie."})); return; }
  const profile = await response.json();
  if (profile.aud !== clientId || !profile.sub || profile.email_verified !== "true") { ws.send(JSON.stringify({type:"auth",ok:false,message:"Compte Google non vérifié ou identifiant OAuth incorrect."})); return; }
  const key = "google:" + String(profile.sub).slice(0,200);
  let account = accounts[key];
  if (!account) {
    let username = cleanName(profile.name || String(profile.email || "Aventurier").split("@")[0]) || "Aventurier";
    const base = username.slice(0,14); let suffix = 1;
    while (Object.entries(accounts).some(([k,a]) => k !== key && a.username.toLocaleLowerCase("fr") === username.toLocaleLowerCase("fr"))) username = base + suffix++;
    const salt = randomBytes(16).toString("hex"); const secretHash = await scrypt(randomBytes(32), salt, 64);
    account = accounts[key] = {username,salt,hash:secretHash.toString("hex"),save:safeSave(null),createdAt:new Date().toISOString(),googleEmail:String(profile.email || "").slice(0,254)};
    await persistAccounts();
  }
  player.accountKey = key; player.name = account.username;
  ws.send(JSON.stringify({type:"auth",ok:true,name:player.name,save:account.save||null}));
  broadcastRealm(player.realm,{type:"rename",id:player.id,name:player.name,realm:player.realm},ws);
}

const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (pathname === "/auth/config") {
    res.writeHead(200, {"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":"*"}).end(JSON.stringify({googleClientId:process.env.GOOGLE_CLIENT_ID || null})); return;
  }
  if (pathname === "/health") {
    let database = "temporary-file";
    if (dbPool) {
      try { await dbPool.query("SELECT 1"); database = "postgres"; }
      catch (error) {
        console.error("Health check database failure:", error.message);
        res.writeHead(503, {"Content-Type":"application/json","Cache-Control":"no-store"})
          .end(JSON.stringify({ok:false,players:clients.size,service:"aelyra-realtime",storage:"postgres",database:"unavailable"}));
        return;
      }
    }
    res.writeHead(200, {"Content-Type":"application/json","Cache-Control":"no-store"})
      .end(JSON.stringify({ok:true,players:clients.size,accounts:Object.keys(accounts).length,service:"aelyra-realtime",storage:database,database:"ready"})); return;
  }
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const path = resolve(ROOT, "." + requestedPath);
  if (path !== ROOT && !path.startsWith(ROOT + sep)) { res.writeHead(403).end("Forbidden"); return; }
  try {
    const data = await readFile(path);
    const type = ({".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json"})[extname(path)] || "application/octet-stream";
    res.writeHead(200, {"Content-Type":type,"X-Content-Type-Options":"nosniff","Cache-Control":"no-cache"}).end(data);
  } catch { res.writeHead(404).end("Not found"); }
});
const wss = new WebSocketServer({ server, maxPayload: 4096 });
function broadcast(data, except) {
  const msg = JSON.stringify(data);
  for (const [ws] of clients) if (ws !== except && ws.readyState === 1) ws.send(msg);
}
function broadcastRealm(realm, data) {
  const msg = JSON.stringify(data);
  for (const [ws, player] of clients) {
    if (player.realm === realm && ws.readyState === 1) ws.send(msg);
  }
}
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);
heartbeat.unref();
wss.on("connection", ws => {
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
  const id = randomUUID();
  const player = {id,x:0,z:0,heading:0,name:"Voyageur",realm:"valdoria",accountKey:null};
  clients.set(ws, player);
  ws.send(JSON.stringify({type:"welcome",id,players:[...clients.values()].filter(p=>p.id!==id && p.realm===player.realm).map(publicPlayer)}));
  broadcastRealm(player.realm,{type:"join",player:publicPlayer(player)},ws);
  let lastMessage = 0;
  let authBusy = false;
  let lastChat = 0;
  let lastCombat = 0;
  const authAttempts = [];
  ws.on("message", async raw => {
    const now = Date.now();
    if (now-lastMessage < 40 || authBusy) return;
    lastMessage = now;
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === "register" || msg.type === "login" || msg.type === "enter" || msg.type === "googleLogin") {
      while (authAttempts.length && now - authAttempts[0] > 15 * 60 * 1000) authAttempts.shift();
      if (authAttempts.length >= 5) {
        ws.send(JSON.stringify({type:"auth",ok:false,message:"Trop de tentatives. Réessaie dans 15 minutes."}));
        ws.close(4008, "Too many authentication attempts");
        return;
      }
      authAttempts.push(now);
      authBusy = true;
      try { if (msg.type === "googleLogin") await authenticateGoogle(ws,player,msg.credential); else await authenticate(ws,player,msg.type,msg); }
      catch (error) { console.error("Authentication error:",error); ws.send(JSON.stringify({type:"auth",ok:false,message:"Erreur temporaire du serveur."})); }
      finally { authBusy = false; }
    } else if (msg.type === "save") {
      if (!player.accountKey || !accounts[player.accountKey]) return;
      const save = safeSave(msg.save);
      if (!save) return;
      accounts[player.accountKey].save = save;
      await persistAccounts();
      ws.send(JSON.stringify({type:"saved"}));
    } else if (msg.type === "move") {
      const x = Number(msg.x), z = Number(msg.z), heading = Number(msg.heading);
      if (![x,z,heading].every(Number.isFinite)) return;
      const previousRealm = player.realm;
      player.x = clamp(x,-500,500); player.z = clamp(z,-500,500); player.heading = heading;
      const realms = ["valdoria","sylvaris","khardum","nerelys","cendreval","astrelys"];
      if (realms.includes(msg.realm)) player.realm = msg.realm;
      if (player.realm !== previousRealm) {
        broadcastRealm(previousRealm,{type:"leave",id:player.id,realm:previousRealm});
        broadcastRealm(player.realm,{type:"join",player:publicPlayer(player)},ws);
      } else {
        broadcastRealm(player.realm,{type:"move",player:publicPlayer(player)},ws);
      }
    } else if (msg.type === "combat") {
      if (now - lastCombat < 350) return;
      const enemyId = String(msg.enemyId || "").slice(0, 64);
      const hp = Number(msg.hp);
      const damage = Number(msg.damage);
      if (!/^[a-zA-Z0-9:_-]+$/.test(enemyId) || !Number.isFinite(hp) || hp < 0 || hp > 100 || !Number.isFinite(damage) || damage < 1 || damage > 3) return;
      lastCombat = now;
      broadcastRealm(player.realm,{type:"combat",id:player.id,enemyId,hp,damage,defeated:msg.defeated===true,realm:player.realm},ws);
    } else if (msg.type === "chat") {
      if (now - lastChat < 1000) return;
      const text = String(msg.text || "").trim().slice(0,160);
      if (text) { lastChat = now; broadcastRealm(player.realm,{type:"chat",id,name:player.name,text,realm:player.realm}); }
    } else if (msg.type === "name" && !player.accountKey) {
      player.name = cleanName(msg.name) || "Voyageur";
      broadcastRealm(player.realm,{type:"rename",id,name:player.name,realm:player.realm},ws);
    }
  });
  ws.on("close",()=>{clients.delete(ws);broadcastRealm(player.realm,{type:"leave",id,realm:player.realm});});
});
await loadAccounts();
server.listen(PORT,"0.0.0.0",()=>console.log("Aëlyra server listening on "+PORT));

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("Aëlyra server shutting down (" + signal + ")");
  clearInterval(heartbeat);
  for (const ws of wss.clients) ws.close(1001, "Server restarting");
  const forceExit = setTimeout(() => process.exit(1), 10000);
  forceExit.unref();
  server.close(async () => {
    try { if (dbPool) await dbPool.end(); }
    catch (error) { console.error("Database shutdown error:", error); }
    clearTimeout(forceExit);
    process.exit(0);
  });
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
