// SELLIS: the blue drop on a page. Chat (through the developer's own server), a guide that needs no AI, simple reactions, optional browser voice.
// The character is drawn in 3D by drop3d.js (no React, no network besides the art files it is pointed at).
import { Drop3D, DROP3D_CSS } from "./drop3d.js";
import { createClient, LIMITS } from "./client.js";
import { CSS } from "./css.js";
import { el, svg } from "./dom.js";
import { readPage } from "./page.js";
import { createGuide, cleanSteps } from "./guide.js";
import { TEXTS, toLang } from "./texts.js";
import { createVoice } from "./voice.js";
import { creditColour } from "./credit.js";
import { reportSite } from "./report.js";

const MIC = "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4";
const SOUND = "M4 9h4l5-4v14l-5-4H4zM17 8.5a5 5 0 0 1 0 7";
const REACTIONS = { success: ["success", "success"], waiting: ["thinking", "waiting"], empty: ["notfound", "empty"], notfound: ["notfound", "empty"], idle: ["idle", null] };

let current = null; // one SELLIS per page
let greeted = false; // the hello is said once per page load, nothing is stored in the browser

/** An endpoint must be a web address or a path, and must not carry a secret key: whatever is in the page is public. */
export function safeEndpoint(value, console_ = console) {
  if (!value) return null;
  const s = String(value).trim();
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(s)?.[1]?.toLowerCase();
  if (scheme && scheme !== "http" && scheme !== "https") return null;
  if (/sk-[A-Za-z0-9_-]{8,}|[?&](api[_-]?key|secret|access[_-]?token)=/i.test(s)) {
    console_.error("[sellis] The endpoint address looks like it contains a secret key. Keep keys on your server. The chat is off.");
    return null;
  }
  return s;
}

export function mount(options = {}) {
  current?.destroy();
  const win = window;
  const doc = document;
  if (options.apiKey || options.key) console.error("[sellis] Never put an AI key in the page: anyone can read it. The key option is ignored; give `endpoint` (your own server) instead.");

  const lang = toLang(options.lang || doc.documentElement.lang);
  const t = { ...TEXTS[lang], ...(options.texts || {}) };
  const side = options.position === "left" ? "left" : "right";
  const endpoint = safeEndpoint(options.endpoint);
  const reply = typeof options.reply === "function" ? options.reply : null;
  const hasChat = !!(endpoint || reply);
  const reads = options.readPage === true || options.readPage === "on";
  let steps = cleanSteps(options.steps);
  let destroyed = false;

  const host = el(doc, "div", { "data-sellis-widget": "" });
  host.style.setProperty("position", "fixed");
  host.style.setProperty("z-index", String(Number(options.zIndex) || 2147483000));
  host.style.setProperty("top", "0");
  host.style.setProperty("left", "0");
  const shadow = host.attachShadow({ mode: "closed" });
  const root = el(doc, "div", { class: "root", lang, dir: "ltr" });
  try {
    const sheet = new win.CSSStyleSheet();
    sheet.replaceSync(CSS + DROP3D_CSS);
    shadow.adoptedStyleSheets = [sheet]; // works under a strict Content-Security-Policy
  } catch {
    shadow.append(el(doc, "style", {}, CSS + DROP3D_CSS));
  }
  shadow.append(root);

  /* ---- the character: one player, moved to wherever SELLIS currently is. Our name is in the chat window, not on him ---- */
  const fallback = el(doc, "div", { class: "fallback", hidden: "" });
  const stage = el(doc, "div", { class: "stage", "aria-hidden": "true" }, fallback);
  const mark = el(doc, "a", { class: "mark", href: "https://saleis.live", target: "_blank", rel: "noopener" }, "Service by saleis.live");
  const fig = el(doc, "div", { class: "fig" }, stage);

  const motionQuery = win.matchMedia?.("(prefers-reduced-motion: reduce)");
  const isStill = () => options.motion === "off" || !!motionQuery?.matches;
  const assetBase = options.assetBase || "/sellis/art";
  const props = () => ({ colour: options.colour, wear: options.wear, tint: options.tint, reducedMotion: isStill(), assetBase, modelBase: options.modelBase, follow: options.follow !== false && options.follow !== "off" });
  const drop = new Drop3D(doc, { onPresentation: (p) => (fallback.hidden = p.kind !== "orb"), ...options.player }, props());
  stage.append(drop.root);

  const timers = new Map();
  const later = (name, fn, ms) => {
    clearTimeout(timers.get(name));
    timers.set(name, setTimeout(() => !destroyed && fn(), ms));
  };
  const cancel = (name) => clearTimeout(timers.get(name));
  const play = (clip) => {
    cancel("rest");
    drop.play(clip, true);
  };
  /** The speaking clip for about as long as the words take to read. */
  const talk = (words) => {
    play("speaking");
    later("rest", () => drop.play("idle"), Math.min(6000, 700 + words.length * 45));
  };

  /* ---- launcher ---- */
  const announce = el(doc, "div", { class: "sr", role: "status", "aria-live": "polite" });
  const bubbleSlot = el(doc, "div");
  const hit = el(doc, "button", { type: "button", class: "hit" });
  const home = el(doc, "div", { class: "home" }, fig, hit);
  const launcher = el(doc, "div", { class: `launcher ${side}` }, bubbleSlot, home);
  root.append(launcher, announce);

  /* ---- he can be carried elsewhere (finger, mouse or arrow keys); the place is kept only while the page is open ---- */
  const canDrag = options.drag !== false && options.drag !== "off";
  let place = null; // the top left corner of his box
  let from = null;
  let carried = false;
  function applyPlace() {
    if (!place) return;
    const size = home.offsetWidth || 96;
    const width = doc.documentElement.clientWidth || win.innerWidth;
    const height = win.innerHeight;
    place.x = Math.max(0, Math.min(place.x, width - size));
    place.y = Math.max(0, Math.min(place.y, height - size));
    const toRight = place.x + size / 2 > width / 2;
    const upper = place.y + size / 2 < height / 2; // near the top his words go under him
    launcher.classList.toggle("right", toRight);
    launcher.classList.toggle("left", !toRight);
    const at = launcher.style;
    at.setProperty("left", toRight ? "auto" : `${place.x}px`);
    at.setProperty("right", toRight ? `${width - place.x - size}px` : "auto");
    at.setProperty("top", upper ? `${place.y}px` : "auto");
    at.setProperty("bottom", upper ? "auto" : `${height - place.y - size}px`);
    at.setProperty("flex-direction", upper ? "column-reverse" : "column");
  }
  if (canDrag) {
    hit.classList.add("grab");
    hit.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      const box = home.getBoundingClientRect();
      from = { id: e.pointerId, x: e.clientX, y: e.clientY, left: box.left, top: box.top };
      carried = false;
      hit.setPointerCapture?.(e.pointerId);
    });
    hit.addEventListener("pointermove", (e) => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (!carried && Math.hypot(dx, dy) < 6) return; // a tap with a slightly unsteady hand stays a tap
      if (!carried) hideBubble();
      carried = true;
      place = { x: from.left + dx, y: from.top + dy };
      applyPlace();
    });
    const drop_ = () => (from = null);
    hit.addEventListener("pointerup", drop_);
    hit.addEventListener("pointercancel", drop_);
    hit.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
      if (!step) return;
      e.preventDefault();
      const box = home.getBoundingClientRect();
      place = { x: box.left + step[0], y: box.top + step[1] };
      applyPlace();
    });
    win.addEventListener("resize", applyPlace);
  }

  const labelLauncher = () => hit.setAttribute("aria-label", hasChat ? t.open : steps.length ? t.start : t.hello);
  const hideBubble = () => {
    cancel("bubble");
    bubbleSlot.replaceChildren();
  };
  function bubble(words, { action, ms } = {}) {
    hideBubble();
    const x = el(doc, "button", { type: "button", class: "icon", "aria-label": t.close }, "×");
    const body = el(doc, "div", { class: "body" }, words);
    const box = el(doc, "div", { class: "bubble" }, body, x);
    x.addEventListener("click", () => {
      hideBubble();
      hit.focus();
    });
    if (action) {
      const b = el(doc, "button", { type: "button", class: "primary act" }, action.label);
      b.addEventListener("click", action.run);
      body.append(b);
    }
    bubbleSlot.append(box);
    announce.textContent = words;
    // never pull the bubble from under somebody who is using it
    const fade = () => (shadow.activeElement && box.contains(shadow.activeElement) ? later("bubble", fade, 3000) : hideBubble());
    if (ms) later("bubble", fade, ms);
  }

  /* ---- chat ---- */
  const client = hasChat ? createClient({ endpoint, reply, lang, page: reads ? () => readPage(doc) : null }) : null;
  const voice = createVoice(win, lang);
  const voiceOn = hasChat && options.voice !== false && options.voice !== "off";
  let readAloud = false;
  let micAllowed = false;
  let chat = null;

  function buildChat() {
    const slot = el(doc, "div");
    const sound = el(doc, "button", { type: "button", class: "icon", "aria-label": t.soundOn, "aria-pressed": "false", title: t.soundOn, hidden: "" }, svg(doc, SOUND));
    const x = el(doc, "button", { type: "button", class: "icon", "aria-label": t.close }, "×");
    const head = el(doc, "div", { class: "head" }, slot, el(doc, "h2", { id: "c-title" }, "SELLIS"), sound, x);
    const log = el(doc, "div", { class: "log", role: "log", "aria-live": "polite", "aria-label": t.log, tabindex: "0" });
    const status = el(doc, "div", { class: "status", role: "status" });
    const tour = el(doc, "button", { type: "button", class: "quiet tour", hidden: "" }, t.showMe);
    const allow = el(doc, "button", { type: "button", class: "primary" }, t.voiceAllow);
    const deny = el(doc, "button", { type: "button", class: "quiet" }, t.voiceDeny);
    const consent = el(doc, "div", { class: "consent", role: "group", "aria-label": t.mic, hidden: "" }, el(doc, "p", { id: "c-consent" }, t.voiceNotice), el(doc, "div", { class: "row" }, allow, deny));
    const input = el(doc, "input", { type: "text", "aria-label": t.input, placeholder: t.placeholder, maxlength: String(LIMITS.message), autocomplete: "off", enterkeyhint: "send" });
    const mic = el(doc, "button", { type: "button", class: "icon", "aria-label": t.mic, "aria-pressed": "false", title: t.mic }, svg(doc, MIC));
    mic.hidden = !(voiceOn && voice.canListen);
    const send = el(doc, "button", { type: "submit", class: "primary" }, t.send);
    const form = el(doc, "form", { class: "form" }, input, mic, send);
    const panel = el(doc, "div", { class: `panel ${side}`, role: "dialog", "aria-modal": "false", "aria-label": t.title, tabindex: "-1", hidden: "" }, head, log, status, tour, consent, form, mark);
    root.append(panel);

    const add = (kind, words) => {
      const p = el(doc, "p", { class: `msg ${kind}` }, ...(kind === "user" ? [el(doc, "span", { class: "sr" }, `${t.you}: `)] : []), words);
      log.append(p);
      while (log.children.length > 60) log.firstElementChild.remove();
      log.scrollTop = log.scrollHeight;
    };
    const setStatus = (words) => (status.textContent = words);

    const offVoices = voice.onVoices(() => (sound.hidden = !(voiceOn && voice.canSpeak())));
    const showSound = () => (sound.hidden = !(voiceOn && voice.canSpeak()));
    const setReadAloud = (on) => {
      readAloud = on;
      sound.setAttribute("aria-pressed", String(on));
      if (!on) voice.quiet();
    };

    function answerOut(words) {
      add("assistant", words);
      if (panel.hidden) return; // closed while the answer was on its way: keep it in the log, say nothing
      if (readAloud && voice.speak(words, { onStart: () => play("speaking"), onEnd: () => drop.play("idle") })) return;
      talk(words);
    }

    async function submit(words) {
      const text = words.trim();
      if (!text) return;
      const why = client.refusal();
      if (why === "busy") return; // the text stays in the box
      if (why === "limit") return add("note", t.limit);
      input.value = "";
      add("user", text);
      voice.quiet();
      play("thinking");
      setStatus(t.thinking);
      try {
        const answer = await client.ask(text);
        if (destroyed) return;
        setStatus("");
        answerOut(answer);
      } catch (e) {
        if (destroyed) return;
        setStatus("");
        add("note", t[e.code] || t.failed);
        if (!input.value) input.value = text;
        play("notfound");
      }
    }

    const listening = (on) => mic.setAttribute("aria-pressed", String(on));
    function listen() {
      voice.listen({
        onStart: () => {
          listening(true);
          setStatus(t.listening);
          play("listening"); // only now is the microphone really on
        },
        onText: (words) => (input.value = words.slice(0, LIMITS.message)),
        onError: (code) => code && add("note", t[code]),
        onDone: (words) => {
          listening(false);
          setStatus("");
          drop.play("idle");
          if (!words) return;
          if (voice.canSpeak()) setReadAloud(true); // somebody who speaks expects to be answered aloud
          submit(words.slice(0, LIMITS.message));
        },
      });
    }
    const stopListening = () => {
      if (!voice.listening) return;
      voice.stop();
      listening(false);
      setStatus("");
      drop.play("idle");
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      stopListening();
      submit(input.value);
    });
    mic.addEventListener("click", () => {
      if (voice.listening) return stopListening();
      if (micAllowed) return listen();
      consent.hidden = false;
      allow.setAttribute("aria-describedby", "c-consent");
      allow.focus();
    });
    allow.addEventListener("click", () => {
      micAllowed = true;
      consent.hidden = true;
      mic.focus();
      listen();
    });
    deny.addEventListener("click", () => {
      consent.hidden = true;
      input.focus();
    });
    sound.addEventListener("click", () => setReadAloud(!readAloud));
    x.addEventListener("click", () => close());
    tour.addEventListener("click", () => api.guide(steps, { returnFocus: hit }));
    panel.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    });

    return { panel, slot, input, tour, add, answerOut, showSound, stopListening, setStatus, status, dispose: offVoices, empty: () => !log.children.length };
  }

  function open() {
    if (destroyed || !hasChat) return false;
    if (guide.active) guide.stop();
    chat ||= buildChat();
    hideBubble();
    greeted = true;
    launcher.hidden = true;
    chat.panel.hidden = false;
    chat.slot.append(fig);
    chat.tour.hidden = !steps.length;
    chat.showSound();
    if (chat.empty()) {
      chat.add("assistant", options.greeting || t.greetingChat);
      if (reads) chat.add("note", t.readsPage); // the visitor is told before the first question
    }
    // on a touch screen, focusing the field would cover the answer with the keyboard before anything was asked
    (win.matchMedia?.("(pointer: coarse)").matches ? chat.panel : chat.input).focus({ preventScroll: true });
    return true;
  }

  /** Puts the chat away; `toLauncher` false = the guide is taking the character. */
  function close(toLauncher = true) {
    if (!chat || chat.panel.hidden) return;
    const hadFocus = doc.activeElement === host;
    chat.stopListening();
    voice.quiet();
    chat.panel.hidden = true;
    if (!toLauncher) return;
    home.prepend(fig);
    launcher.hidden = false;
    drop.play("idle");
    if (hadFocus) hit.focus({ preventScroll: true });
  }

  /* ---- guide ---- */
  const guide = createGuide({
    doc,
    root,
    t,
    isStill,
    onStep: (step, slot) => {
      close(false);
      hideBubble();
      greeted = true;
      launcher.hidden = true;
      slot.append(fig);
      talk(step.text);
    },
    onEnd: (reason, restore) => {
      if (destroyed) return;
      home.prepend(fig);
      launcher.hidden = false;
      drop.play("idle");
      const back = restore && restore !== doc.body && restore !== host && restore.isConnected ? restore : hit;
      back.focus?.({ preventScroll: true });
      if (reason === "finished") react("success");
    },
  });

  /* ---- reactions ---- */
  /** `react("success" | "waiting" | "empty" | "idle", "optional words")`. Words "" = no bubble. */
  function react(kind, words) {
    const r = REACTIONS[kind];
    if (destroyed || !r) return false;
    const [clip, textKey] = r;
    const say_ = words ?? (textKey ? t[textKey] : "");
    cancel("react");
    play(clip);
    if (guide.active) announce.textContent = say_;
    else if (chat && !chat.panel.hidden) chat.setStatus(say_);
    else if (say_) bubble(say_);
    else hideBubble();
    if (kind !== "waiting" && kind !== "idle")
      later("react", () => {
        hideBubble();
        if (chat?.status.textContent === say_) chat.setStatus("");
        drop.play("idle");
      }, 4500);
    return true;
  }

  function say(words) {
    const s = String(words ?? "").slice(0, 400);
    if (destroyed || !s) return;
    if (chat && !chat.panel.hidden) return chat.answerOut(s);
    if (!guide.active) bubble(s, { ms: 9000 });
    talk(s);
  }

  hit.addEventListener("click", (e) => {
    if (carried && e.detail !== 0) return; // he was only being moved (a key press has detail 0 and still opens)
    if (hasChat) return void open();
    if (steps.length) return void api.guide(steps, { returnFocus: hit });
    say(options.greeting || t.greetingPlain);
  });

  const onMotion = () => {
    root.classList.toggle("still", isStill());
    drop.update(props());
  };
  motionQuery?.addEventListener?.("change", onMotion);

  const api = {
    open,
    close: () => close(),
    guide: (list, opts) => !destroyed && guide.start(list ?? steps, opts),
    stopGuide: () => guide.stop(),
    /** Registers the walkthrough that the drop offers by itself (launcher, greeting, chat). */
    setSteps(list) {
      steps = cleanSteps(list);
      labelLauncher();
      if (chat) chat.tour.hidden = !steps.length;
    },
    react,
    say,
    /** `setLook({ colour: "mint", wear: ["crown"], tint: { crown: "#e6c98a" } })` */
    setLook: ({ colour, wear, tint } = {}) => !destroyed && drop.setLook(colour, wear, tint),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      guide.stop();
      chat?.stopListening();
      chat?.dispose();
      voice.quiet();
      client?.abort();
      for (const id of timers.values()) clearTimeout(id);
      motionQuery?.removeEventListener?.("change", onMotion);
      win.removeEventListener("resize", applyPlace);
      drop.destroy();
      host.remove();
      themeWatch?.disconnect();
      scheme?.removeEventListener?.("change", tintCredit);
      credit.remove();
      if (current === api) current = null;
    },
  };

  /* ---- one small line at the very end of the page, away from him: who SELLIS is by. It is part of the page, so it covers nothing ---- */
  const credit = el(doc, "div", { "data-sellis-credit": "" });
  credit.style.cssText = "display:block;box-sizing:border-box;grid-column:1/-1;clear:both;margin:0;padding:6px 12px;text-align:center;font:11px/1.6 system-ui,sans-serif";
  const creditLink = el(doc, "a", { href: "https://saleis.live", target: "_blank", rel: "noopener" }, "SELLIS by saleis.live");
  creditLink.style.cssText = "color:inherit;opacity:.65;text-decoration:none";
  credit.append(creditLink);
  // Readable on a light and on a dark page: looked at again when the page or the visitor changes its theme.
  const tintCredit = () => {
    if (destroyed || !win.getComputedStyle) return;
    creditLink.style.color = "inherit";
    creditLink.style.opacity = ".65";
    const backgroundOf = (node) => { const value = win.getComputedStyle(node).backgroundColor; return value && !/,\s*0\)$|^transparent$/.test(value) ? value : null; };
    const colour = creditColour(win.getComputedStyle(credit).color, backgroundOf(doc.body) || backgroundOf(doc.documentElement));
    if (!colour) return;
    creditLink.style.color = colour;
    creditLink.style.opacity = ".8";
  };
  const themeWatch = win.MutationObserver ? new win.MutationObserver(tintCredit) : null;
  const scheme = win.matchMedia?.("(prefers-color-scheme: dark)");
  const placeCredit = () => {
    if (destroyed) return;
    doc.body.append(credit);
    tintCredit();
    for (const node of [doc.documentElement, doc.body]) themeWatch?.observe(node, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    scheme?.addEventListener?.("change", tintCredit);
    if (doc.readyState !== "complete") win.addEventListener("load", tintCredit, { once: true }); // late style sheets
  };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", placeCredit, { once: true }); // so that it ends up after everything on the page
  else placeCredit();

  reportSite(win, options, lang);
  labelLauncher();
  (doc.body || doc.documentElement).append(host); // the script may run from <head>
  root.classList.toggle("still", isStill());
  drop.update(props());
  if (!greeted && options.greeting !== false && options.greeting !== "") {
    later("hello", () => {
      if (greeted || launcher.hidden || bubbleSlot.firstChild) return;
      greeted = true;
      const words = options.greeting || (hasChat ? t.greetingChat : steps.length ? t.greetingGuide : t.greetingPlain);
      bubble(words, { ms: 12000, ...(steps.length ? { action: { label: t.showMe, run: () => api.guide(steps, { returnFocus: hit }) } } : {}) });
      drop.greet();
    }, 700);
  }
  current = api;
  return api;
}

/** Tests only. */
export const resetForTests = () => (greeted = false);
