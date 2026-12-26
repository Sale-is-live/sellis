/** A tiny element builder. Strings become text nodes, so nothing a developer or a server sends is ever read as HTML. */
export function el(doc, tag, attrs = {}, ...children) {
  const node = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}

export function svg(doc, path) {
  const ns = "http://www.w3.org/2000/svg";
  const s = doc.createElementNS(ns, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  const p = doc.createElementNS(ns, "path");
  p.setAttribute("d", path);
  s.append(p);
  return s;
}
