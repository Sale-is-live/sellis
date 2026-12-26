// The text of the page the visitor is looking at, so SELLIS can answer about it. Off unless the site turns it on.
// Read only when a question is asked. Never read: what people type into fields, anything hidden, anything marked data-sellis-private, and SELLIS itself.
// E-mail addresses and long numbers (cards, accounts, phones) are blanked before anything leaves the browser.
export const PAGE_LIMITS = { title: 200, text: 6000 };

const SKIP = "script,style,noscript,template,svg,canvas,iframe,input,textarea,select,[contenteditable]:not([contenteditable='false']),[hidden],[aria-hidden='true'],[data-sellis-private],[data-sellis-widget]";

export const blank = (text) => text.replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g, "[e-mail]").replace(/\+?\d(?:[ -]?\d){8,}/g, "[number]");

export function readPage(doc) {
  const win = doc.defaultView;
  const root = doc.querySelector("main") || doc.body;
  if (!root || root.closest?.("[data-sellis-private]")) return null;
  let out = "";
  const walk = (node) => {
    if (out.length > PAGE_LIMITS.text) return;
    if (node.nodeType === 3) {
      const words = node.nodeValue.replace(/\s+/g, " ").trim();
      if (words) out += (out && !out.endsWith("\n") ? " " : "") + words;
      return;
    }
    if (node.nodeType !== 1 || node.matches(SKIP)) return;
    const style = win?.getComputedStyle?.(node);
    if (style && (style.display === "none" || style.visibility === "hidden" || style.opacity === "0")) return;
    for (const child of node.childNodes) walk(child);
    if (style && style.display !== "inline" && out && !out.endsWith("\n")) out += "\n";
  };
  walk(root);
  const text = blank(out).trim().slice(0, PAGE_LIMITS.text);
  return text ? { title: blank(String(doc.title || "")).slice(0, PAGE_LIMITS.title), text } : null;
}
