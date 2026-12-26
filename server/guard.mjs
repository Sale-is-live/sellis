// The limits that protect YOUR AI key. The browser widget also limits itself, but anybody can bypass a page; these cannot be bypassed from the page.
// Counts are kept in memory: they start again when the server restarts and are not shared between several servers. Set a spending limit at your AI service too.
import { isIPv6 } from "node:net";

export const INPUT = { bodyBytes: 32 * 1024, message: 500, historyTurns: 6, historyChars: 1000, totalChars: 4000, reply: 2000, pageTitle: 200, pageChars: 6000 };

/** One key per visitor. An IPv6 user owns a whole /64 block of addresses, so the block counts as one; otherwise rotating addresses would reset the limit. */
export function visitorKey(address = "") {
  let ip = String(address).toLowerCase().split("%")[0];
  if (ip.startsWith("::ffff:") && ip.includes(".")) ip = ip.slice(7);
  if (!isIPv6(ip)) return ip || "unknown";
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":") + "::/64";
}

export function createGuard({ perMinute = 6, perDay = 60, allPerDay = 500, atOnce = 4, now = () => Date.now() } = {}) {
  let day = "";
  let total = 0;
  let running = 0;
  const visitors = new Map(); // never larger than `allPerDay`: an entry is only made for an accepted question

  return {
    /** Call once per question, before the AI is called. `release` must be called when the answer is done. A question that fails still counts. */
    take(address) {
      const t = now();
      const today = new Date(t).toISOString().slice(0, 10);
      if (today !== day) {
        day = today;
        total = 0;
        visitors.clear();
      }
      const key = visitorKey(address);
      const v = visitors.get(key) || { recent: [], today: 0 };
      v.recent = v.recent.filter((at) => t - at < 60_000);
      if (total >= allPerDay || v.today >= perDay) return { ok: false, retryAfter: 3600 };
      if (v.recent.length >= perMinute) return { ok: false, retryAfter: Math.ceil((60_000 - (t - v.recent[0])) / 1000) };
      if (running >= atOnce) return { ok: false, retryAfter: 2 };
      v.recent.push(t);
      v.today++;
      total++;
      running++;
      visitors.set(key, v);
      let released = false;
      return {
        ok: true,
        release() {
          if (!released) running--;
          released = true;
        },
      };
    },
  };
}

/** Accepts only {message, history, lang, page} within the limits. The history comes from the browser, so a visitor can invent it: it is never given any other role than user or assistant. */
export function readQuestion(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > INPUT.message) return null;
  const raw = Array.isArray(body.history) ? body.history.slice(-INPUT.historyTurns) : [];
  const history = [];
  let total = message.length;
  for (const h of raw.reverse()) {
    if (!h || (h.role !== "user" && h.role !== "assistant") || typeof h.text !== "string") continue;
    const text = h.text.slice(0, INPUT.historyChars);
    if (total + text.length > INPUT.totalChars) break;
    total += text.length;
    history.unshift({ role: h.role, text });
  }
  const lang = body.lang === "pl" ? "pl" : "en";
  // the page text comes from the browser like everything else: a visitor can write anything into it
  const page = typeof body.page?.text === "string" ? body.page.text.trim().slice(0, INPUT.pageChars) : "";
  if (!page) return { message, history, lang };
  const title = typeof body.page.title === "string" ? body.page.title.trim().slice(0, INPUT.pageTitle) : "";
  return { message, history, lang, page: { title, text: page } };
}
