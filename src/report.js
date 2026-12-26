// Tells saleis.live the address of the website SELLIS stands on, so that we know where he is in use.
// What goes: the site's own address (the browser adds it as the Origin of the request) and the two letters of the page's language. Nothing about the people on the site is read or written,
// nothing is put in their browser, and nothing is sent from a test address or when the visitor's browser says "do not track". Switch it off with `data-report="off"` or `report: false`.
const ADDRESS = "https://saleislive-prod-api.onrender.com/api/sellis-sites";

export function shouldReport(win, options = {}) {
  if (options.report === false || options.report === "off") return false;
  const { protocol, hostname = "" } = win.location || {};
  if (protocol !== "https:" || !hostname.includes(".") || /\.(localhost|local|test|internal|lan)$/i.test(hostname) || /^[\d.]+$/.test(hostname) || hostname.startsWith("[")) return false;
  const nav = win.navigator || {};
  return nav.doNotTrack !== "1" && nav.globalPrivacyControl !== true && typeof win.fetch === "function";
}

export function reportSite(win, options = {}, lang = "") {
  if (!shouldReport(win, options)) return false;
  try {
    // no-cors: a plain one-way note; the answer is not read. It never gets in the way of the page.
    win.fetch(`${ADDRESS}?l=${encodeURIComponent(lang)}`, { method: "POST", mode: "no-cors", credentials: "omit", referrerPolicy: "origin", keepalive: true }).catch(() => {});
  } catch {
    return false;
  }
  return true;
}
