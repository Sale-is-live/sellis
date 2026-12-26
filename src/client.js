// How the widget gets an answer. The page never holds an AI key: it asks the developer's OWN server (`endpoint`) or calls a function the developer wrote (`reply`).
// These limits keep an honest page from flooding that server. They can be bypassed by anyone who edits the page, so the server must enforce its own (see server/guard.mjs).
export const LIMITS = { message: 500, historyTurns: 6, historyChars: 1000, reply: 4000, cooldownMs: 1500, perPage: 100, timeoutMs: 30000 };

export class ChatError extends Error {
  constructor(code) {
    super(code);
    this.code = code; // "tooMany" | "failed" | "limit" | "busy"
  }
}

export function createClient({ endpoint, reply, lang, page, now = () => Date.now(), fetchFn }) {
  let busy = false;
  let last = -Infinity;
  let count = 0;
  let controller = null;
  const history = [];

  async function viaEndpoint(message, seen) {
    controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LIMITS.timeoutMs);
    try {
      const res = await (fetchFn || fetch)(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ message, history, lang, ...(seen ? { page: seen } : {}) }),
        signal: controller.signal,
      });
      if (res.status === 429) throw new ChatError("tooMany");
      if (!res.ok) throw new ChatError("failed");
      return (await res.json())?.reply;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    /** Why `ask` would refuse right now, or null. */
    refusal() {
      if (busy || now() - last < LIMITS.cooldownMs) return "busy";
      if (count >= LIMITS.perPage) return "limit";
      return null;
    },
    async ask(text) {
      const message = String(text ?? "").trim().slice(0, LIMITS.message);
      if (!message) return null;
      const why = this.refusal();
      if (why) throw new ChatError(why);
      busy = true;
      last = now();
      count++;
      try {
        const seen = page?.() || null; // read at the moment of asking, so it is what the visitor sees now
        const raw = reply ? await reply(message, { history: history.map((h) => ({ ...h })), lang, ...(seen ? { page: seen } : {}) }) : await viaEndpoint(message, seen);
        const answer = typeof raw === "string" ? raw : raw?.reply;
        if (typeof answer !== "string" || !answer.trim()) throw new ChatError("failed");
        const out = answer.trim().slice(0, LIMITS.reply);
        history.push({ role: "user", text: message }, { role: "assistant", text: out.slice(0, LIMITS.historyChars) });
        history.splice(0, history.length - LIMITS.historyTurns);
        return out;
      } catch (e) {
        throw e instanceof ChatError ? e : new ChatError("failed");
      } finally {
        busy = false;
      }
    },
    abort() {
      controller?.abort();
    },
  };
}
