// Example server: serves the demo page and one endpoint, POST /api/sellis. No dependencies.
// It listens on this computer only. Settings: PORT, HOST, ALLOWED_ORIGINS (comma separated), TRUST_PROXY=1 (only behind your own proxy), AI_* (see answer.mjs).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createAnswer } from "./answer.mjs";
import { createGuard, readQuestion, INPUT } from "./guard.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Only these two folders are public. The server's own files and any settings file are never served.
const PUBLIC = [
  ["/sellis/", join(root, "dist")],
  ["/", join(root, "demo")],
];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".glb": "model/gltf-binary", ".webm": "video/webm", ".webp": "image/webp" };
const CSP = "default-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", ...headers });
  res.end(body === null ? "" : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((done, fail) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > INPUT.bodyBytes) {
        fail(Object.assign(new Error("too large"), { status: 413 }));
        req.removeAllListeners("data");
        req.resume(); // drain the rest without keeping it
      } else chunks.push(chunk);
    });
    req.on("end", () => done(Buffer.concat(chunks).toString("utf8")));
    req.on("error", fail);
  });
}

async function serveFile(res, path) {
  let name;
  try {
    name = decodeURIComponent(path);
  } catch {
    return send(res, 404, { error: "not found" });
  }
  const hit = PUBLIC.find(([p]) => name.startsWith(p));
  if (!hit) return send(res, 404, { error: "not found" });
  const [prefix, dir] = hit;
  const rel = name.slice(prefix.length) || "index.html";
  const file = resolve(dir, rel);
  const type = TYPES[extname(file).toLowerCase()];
  if (!type || !file.startsWith(dir + sep) || rel.split("/").some((part) => part.startsWith(".")) || rel.includes("\0")) return send(res, 404, { error: "not found" });
  try {
    if (!(await stat(file)).isFile()) throw new Error("not a file");
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "Content-Security-Policy": CSP });
    res.end(data);
  } catch {
    send(res, 404, { error: "not found" });
  }
}

export function createSellisServer({ answer = createAnswer(), guard = createGuard(), allowedOrigins, trustProxy = false, timeoutMs = 25_000, log = console.error } = {}) {
  const handle = async (req, res) => {
    const path = (req.url || "/").split("?")[0];
    if (path !== "/api/sellis") {
      if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "method not allowed" });
      return serveFile(res, path);
    }

    // Only pages you allow may ask. A program outside a browser can fake this header: the limits below are what protects the key.
    const origin = req.headers.origin;
    const port = server.address()?.port;
    const allowed = allowedOrigins?.length ? allowedOrigins : [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
    if (!origin || !allowed.includes(origin)) return send(res, 403, { error: "origin not allowed" });
    const cors = { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
    if (req.method === "OPTIONS") return send(res, 204, null, { ...cors, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600" });
    if (req.method !== "POST") return send(res, 405, { error: "method not allowed" }, cors);
    if (!/^application\/json\b/i.test(req.headers["content-type"] || "")) return send(res, 415, { error: "send JSON" }, cors);

    // X-Forwarded-For is written by the caller unless a proxy of yours rewrites it, so it is ignored unless you say you have one. The LAST entry is the one your proxy added.
    const forwarded = trustProxy ? String(req.headers["x-forwarded-for"] || "").split(",").pop().trim() : "";
    const address = forwarded || req.socket.remoteAddress;

    let question;
    try {
      question = readQuestion(JSON.parse(await readBody(req)));
    } catch (e) {
      return send(res, e.status || 400, { error: e.status === 413 ? "too large" : "bad request" }, { ...cors, Connection: "close" });
    }
    if (!question) return send(res, 400, { error: "bad request" }, cors);

    const slot = guard.take(address);
    if (!slot.ok) return send(res, 429, { error: "too many questions" }, { ...cors, "Retry-After": String(slot.retryAfter) });

    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, fail) => {
        timer = setTimeout(() => {
          controller.abort();
          fail(new Error("timeout"));
        }, timeoutMs);
      });
      const reply = await Promise.race([answer(question, { signal: controller.signal }), timeout]);
      if (typeof reply !== "string" || !reply.trim()) throw new Error("empty answer");
      send(res, 200, { reply: reply.slice(0, INPUT.reply) }, cors);
    } catch (e) {
      log(`[sellis] no answer: ${e.message}`); // never the question itself, and nothing from the AI service goes to the page
      send(res, 502, { error: "no answer" }, cors);
    } finally {
      clearTimeout(timer);
      slot.release();
    }
  };
  // whatever goes wrong with one request, the server stays up
  const server = createServer((req, res) =>
    handle(req, res).catch((e) => {
      log(`[sellis] request failed: ${e.message}`);
      if (!res.headersSent) send(res, 500, { error: "failed" });
      else res.end();
    }),
  );
  server.requestTimeout = 15_000; // a slow upload cannot hold a connection open
  server.headersTimeout = 10_000;
  return server;
}

export function start(env = process.env) {
  const server = createSellisServer({
    answer: createAnswer(env),
    allowedOrigins: env.ALLOWED_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean),
    trustProxy: env.TRUST_PROXY === "1",
  });
  const port = Number(env.PORT ?? 8787);
  const host = env.HOST || "127.0.0.1";
  server.on("error", (e) => {
    console.error(e.code === "EADDRINUSE" ? `Port ${port} is taken. Choose another one, for example: PORT=${port + 1}` : e.message);
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    console.log(`SELLIS demo: http://${host}:${server.address().port}/`);
    console.log(env.AI_URL && env.AI_KEY ? "Answers come from your AI service." : "Answers are scripted (no key, no cost).");
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) start();
