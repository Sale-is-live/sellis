// The guide: the developer lists steps (a page element and a short text), the drop walks the visitor through them. No AI, no network.
// The card is a non-modal dialog: the page stays usable, Escape closes, the arrow keys move between steps, focus goes back where it was.
import { el } from "./dom.js";

export const MAX_STEPS = 50;

/** Keeps only usable steps; everything is shown as plain text, never as HTML. */
export function cleanSteps(steps) {
  if (!Array.isArray(steps)) return [];
  return steps.slice(0, MAX_STEPS).flatMap((s) => {
    const text = String(s?.text ?? "").trim().slice(0, 400);
    return s && s.target && text ? [{ target: s.target, text, title: String(s.title ?? "").trim().slice(0, 80) }] : [];
  });
}

function findTarget(doc, target) {
  let node = null;
  try {
    node = typeof target === "string" ? doc.querySelector(target) : target;
  } catch {
    return null; // an invalid selector is a missing element, not a crash
  }
  if (!node || !node.isConnected || !node.getClientRects().length) return null;
  const r = node.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && doc.defaultView.getComputedStyle(node).visibility !== "hidden" ? node : null;
}

export function createGuide({ doc, root, t, isStill, onStep, onEnd }) {
  const win = doc.defaultView;
  const spot = el(doc, "div", { class: "spot", "aria-hidden": "true", hidden: "" });
  const figSlot = el(doc, "div");
  const title = el(doc, "h2", { id: "g-title" });
  const text = el(doc, "p", { id: "g-text" });
  const count = el(doc, "span", { class: "count" });
  const back = el(doc, "button", { type: "button", class: "quiet" }, t.back);
  const next = el(doc, "button", { type: "button", class: "primary" }, t.next);
  const close = el(doc, "button", { type: "button", class: "icon", "aria-label": t.close }, "×");
  const sheet = el(doc, "div", { class: "sheet" }, el(doc, "div", { class: "top" }, title, close), text, el(doc, "div", { class: "nav" }, count, back, next));
  const card = el(doc, "div", { class: "card", role: "dialog", "aria-modal": "false", "aria-labelledby": "g-title", "aria-describedby": "g-text", tabindex: "-1", hidden: "" }, figSlot, sheet);
  const live = el(doc, "div", { class: "sr", role: "status", "aria-live": "polite" });
  root.append(spot, card, live);

  let steps = [];
  let index = -1;
  let node = null;
  let frame = 0;
  let placedKey = "";
  let moveTimer = 0;
  let restore = null;
  let callbacks = {};

  function place() {
    if (!node) return;
    const r = node.getBoundingClientRect();
    const vw = doc.documentElement.clientWidth;
    const vh = win.innerHeight;
    const key = [r.top, r.left, r.width, r.height, vw, vh, card.offsetHeight].map(Math.round).join();
    if (key === placedKey) return;
    placedKey = key;
    Object.assign(spot.style, { top: `${r.top - 6}px`, left: `${r.left - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const clamp = (v, max) => Math.max(8, Math.min(v, max - 8));
    let top;
    let left = clamp(r.left, vw - w);
    if (vw <= 600) {
      // phone: the card is a sheet at the bottom, or at the top when the element sits low
      top = r.top + r.height / 2 > vh * 0.55 ? 8 : vh - h - 8;
      left = 8;
    } else if (r.bottom + 16 + h <= vh) top = r.bottom + 14;
    else if (r.top - 16 - h >= 0) top = r.top - h - 14;
    else if (r.right + 16 + w <= vw) [top, left] = [clamp(r.top, vh - h), r.right + 14];
    else if (r.left - 16 - w >= 0) [top, left] = [clamp(r.top, vh - h), r.left - w - 14];
    else [top, left] = [vh - h - 8, clamp((vw - w) / 2, vw - w)];
    card.style.top = `${clamp(top, vh - h)}px`;
    card.style.left = `${left}px`;
  }

  function follow() {
    if (index < 0) return;
    if (node && (!node.isConnected || !node.getClientRects().length)) return show(index, 1); // the page replaced or hid the element: find it again or move on
    place();
    frame = win.requestAnimationFrame(follow);
  }

  /** Shows step `i`, or the first one after it (in direction `dir`) whose element is on the page. */
  function show(i, dir) {
    win.cancelAnimationFrame(frame);
    let found = null;
    while (i >= 0 && i < steps.length && !(found = findTarget(doc, steps[i].target))) {
      win.console.warn(`[sellis] guide step ${i + 1} skipped: no visible element for`, steps[i].target);
      i += dir;
    }
    if (!found) {
      if (dir > 0) return end("finished");
      return show(index, 1);
    }
    index = i;
    node = found;
    const step = steps[index];
    title.textContent = step.title || "SELLIS";
    text.textContent = step.text;
    count.textContent = `${index + 1} / ${steps.length}`;
    back.hidden = index === 0;
    next.textContent = index === steps.length - 1 ? t.done : t.next;
    const still = isStill();
    const tall = node.getBoundingClientRect().height > win.innerHeight * 0.6;
    node.scrollIntoView({ block: tall ? "start" : "center", inline: "nearest", behavior: still ? "auto" : "smooth" });
    clearTimeout(moveTimer);
    for (const e of [spot, card]) e.classList.toggle("moving", !still);
    moveTimer = setTimeout(() => [spot, card].forEach((e) => e.classList.remove("moving")), 320);
    spot.hidden = card.hidden = false;
    placedKey = "";
    live.textContent = `${t.stepOf(index + 1, steps.length)}. ${step.title ? `${step.title}. ` : ""}${step.text}`;
    onStep(step, figSlot);
    follow();
  }

  function go(dir) {
    if (index < 0) return;
    if (dir > 0 && index === steps.length - 1) return end("finished");
    if (dir < 0 && index === 0) return;
    show(index + dir, dir);
    if (index >= 0 && card.getRootNode().activeElement === back && back.hidden) next.focus({ preventScroll: true });
  }

  function end(reason) {
    if (index < 0) return;
    index = -1;
    node = null;
    win.cancelAnimationFrame(frame);
    clearTimeout(moveTimer);
    spot.hidden = card.hidden = true;
    live.textContent = "";
    doc.removeEventListener("keydown", onDocKey);
    onEnd(reason, restore);
    const cb = reason === "finished" ? callbacks.onFinish : callbacks.onClose;
    callbacks = {};
    cb?.();
  }

  const onDocKey = (e) => {
    if (e.key === "Escape" && !e.defaultPrevented && index >= 0) end("closed");
  };
  card.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "Escape") end("closed");
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  next.addEventListener("click", () => go(1));
  back.addEventListener("click", () => go(-1));
  close.addEventListener("click", () => end("closed"));

  return {
    get active() {
      return index >= 0;
    },
    start(list, options = {}) {
      const clean = cleanSteps(list);
      const first = clean.findIndex((s) => findTarget(doc, s.target));
      if (first < 0) {
        win.console.warn("[sellis] guide: none of the steps points at a visible element");
        return false;
      }
      if (index < 0) restore = options.returnFocus || doc.activeElement;
      steps = clean;
      callbacks = options;
      index = first;
      doc.removeEventListener("keydown", onDocKey);
      doc.addEventListener("keydown", onDocKey);
      show(first, 1);
      next.focus({ preventScroll: true });
      return true;
    },
    stop: () => end("closed"),
  };
}
