#!/usr/bin/env node
// SELLIS buddy: a small window where SELLIS tells you that your coding agent finished, or needs you. No dependencies.
//   node buddy/buddy.mjs              start it, then open http://127.0.0.1:8788
//   node buddy/buddy.mjs done         "Done!"
//   node buddy/buddy.mjs ask          "I need you."
//   node buddy/buddy.mjs say "Tests passed"
// It listens on this computer only. A web page cannot make him talk: see `allowed` below.
import { createServer, request } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, "..", "dist");
const HOST = "127.0.0.1";
const PORT = Number(process.env.SELLIS_BUDDY_PORT) || 8788;
const HEADER = "x-sellis-buddy";
const EVENTS = ["done", "ask", "say"];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".glb": "model/gltf-binary" };

export function startBuddy({ port = PORT, log = console.log } = {}) {
  const windows = new Set();
  const server = createServer(async (req, res) => {
    const end = (status, body = "", type = "text/plain; charset=utf-8") => {
      res.writeHead(status, { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" });
      res.end(body);
    };
    // only our own address: another name pointing at this computer (DNS rebinding) is refused
    const own = server.address().port;
    if (![`${HOST}:${own}`, `localhost:${own}`].includes(req.headers.host)) return end(403);
    const path = new URL(req.url, "http://x").pathname;

    if (req.method === "POST") {
      // a browser always sends Origin on such a request from a page, and cannot add our header to another site's address without asking first
      const allowed = req.headers[HEADER] === "1" && !req.headers.origin;
      if (!allowed) return end(403);
      const kind = path.slice(1);
      if (!EVENTS.includes(kind)) return end(404);
      let text = "";
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 2000) return end(413);
      }
      for (const w of windows) w.write(`data: ${JSON.stringify({ kind, text: text.trim().slice(0, 200) })}\n\n`);
      return end(204);
    }
    if (req.method !== "GET") return end(405);
    if (path === "/events") {
      if (windows.size >= 20) return end(429);
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
      res.write(": hello\n\n");
      windows.add(res);
      req.on("close", () => windows.delete(res));
      return;
    }
    let file = null;
    if (path === "/") file = join(here, "page.html");
    else if (path.startsWith("/sellis/")) {
      const wanted = resolve(dist, "." + path.slice("/sellis".length));
      if (wanted.startsWith(dist + sep)) file = wanted;
    }
    try {
      if (!file || !(await stat(file)).isFile()) return end(404);
      end(200, await readFile(file), TYPES[extname(file)] || "application/octet-stream");
    } catch {
      end(404);
    }
  });
  server.listen(port, HOST, () => log(`SELLIS buddy: open http://${HOST}:${server.address().port}`));
  return server;
}

/** Tells a running buddy something. Never fails: a hook must not break because the window is closed. */
export function tell(kind, text = "", { port = PORT } = {}) {
  return new Promise((done) => {
    const req = request({ host: HOST, port, method: "POST", path: `/${kind}`, headers: { [HEADER]: "1" }, timeout: 1000 }, (res) => {
      res.resume();
      done(res.statusCode);
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => done(null));
    req.end(text);
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [kind, ...words] = process.argv.slice(2);
  if (!kind) startBuddy();
  else if (EVENTS.includes(kind)) await tell(kind, words.join(" "));
  else {
    console.log('sellis buddy: no argument (start), done, ask, say "words"');
    process.exitCode = 1;
  }
}
