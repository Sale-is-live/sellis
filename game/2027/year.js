// Install 2027: a one-minute New Year's game with the travelling SELLIS.
// Same engine calls as the first game. The pictures behind the screens are ready-made files; nothing is generated while you play,
// no network calls, nothing is collected.
import { attachSellis } from "../../dist/art/engine3d/mount.js";
import { drawStamp, ICONS } from "../art.js";
import { liven } from "../moves.js";

const TEXT = {
  en: {
    title: "Install 2027", other: "PL", app: "Frictionless™", sellis: "SELLIS. Drag him, or move him with the arrow keys.",
    foot: "365 days. No subscription required. Probably.",
    u_h: "A new year is available", u_p: "Size: 365 days. Battery required: yours.", u_go: "Install 2027", u_later: "Remind me tomorrow", u_say: "Hi! I'm coming with you into the new year. Press the big one.", u_flee: "Tomorrow is also 2027. Nice try.",
    r_h: "Terms of 2027", r_p: "We have ticked your resolutions for you. You're welcome.", r_go: "Continue",
    wishes: ["Wake up at 5:00, smiling", "Inbox zero, forever", "Learn Rust, Japanese and pottery", "Reply within four seconds", "Finish all nine side projects", "Drink water like a spreadsheet says"],
    r_say: "You owe the year nothing. Untick them, or just drop me on the pile.", r_flee: ["It ran. Emails do that.", "Nearly. Try once more."], r_caught: "Caught. Inbox zero. Enjoy it while it lasts.", r_trap: "Accepted. 2027 expects all of it by Tuesday. Undone.", r_sweep: "Swept. Now the year is yours.", r_done: "Empty. What a lovely way to start.", r_hint: "Drag me onto the list.",
    i_h: "Installing 2027", i_steps: ["Downloading January…", "Copying unread mail into next year…", "Migrating bugs from 2026. All of them…", "Compiling motivation… failed, retrying…", "Removing one leap second nobody will miss…"],
    i_stuck: "Waiting for midnight. Estimated time: 4 years.", i_cancel: "Cancel", i_retry: "Retry", i_c: "Time cannot be cancelled. We tried.", i_r: "Retrying… 99%. Still 99%.", i_say: "Stuck at 99. Put me on the bar. I'll push.", i_push: "Hnnng… almost…",
    d_h: "2027 installed", d_notes: ["✓ Fixed: 2026", "✓ New: 365 blank days", "✓ Improved: your chances", "⚠ Known issue: Mondays"], d_btn: "Open the backpack", d_say: "We made it. I brought you something.",
    c_h: "Your card for 2027", c_btn: "Keep it", p_h: "Happy new year", p_save: "Save my postcard", p_send: "Send it to a friend", p_again: "Play again", p_more: "Put him on your site", p_say: "Take it with you. And give one to someone.", p_copied: "Copied. Paste it to someone you like.",
    woke: "I was only resting my eyes.", dizzy: "Whoa. 2027 is spinning.", post: "My card for 2027", share: "I installed 2027 without ticking a single resolution. My card says: “{card}” Get yours:",
  },
  pl: {
    title: "Zainstaluj 2027", other: "EN", app: "Frictionless™", sellis: "SELLIS. Przeciągnij go albo przesuwaj strzałkami.",
    foot: "365 dni. Bez abonamentu. Chyba.",
    u_h: "Dostępny jest nowy rok", u_p: "Rozmiar: 365 dni. Wymagana bateria: Twoja.", u_go: "Zainstaluj 2027", u_later: "Przypomnij jutro", u_say: "Cześć! Wchodzę z Tobą w nowy rok. Naciśnij ten duży.", u_flee: "Jutro to też 2027. Dobra próba.",
    r_h: "Regulamin roku 2027", r_p: "Postanowienia już zaznaczyliśmy za Ciebie. Nie ma za co.", r_go: "Dalej",
    wishes: ["Pobudka o 5:00, z uśmiechem", "Zero maili w skrzynce, na zawsze", "Rust, japoński i garncarstwo", "Odpisywać w cztery sekundy", "Skończyć wszystkie dziewięć projektów po godzinach", "Pić wodę tak, jak każe arkusz"],
    r_say: "Nowemu rokowi nic nie jesteś winien ani winna. Odznacz je albo rzuć mnie na tę stertę.", r_flee: ["Uciekło. Maile tak mają.", "Prawie. Spróbuj jeszcze raz."], r_caught: "Złapane. Zero maili. Ciesz się, póki trwa.", r_trap: "Przyjęte. 2027 czeka na to wszystko do wtorku. Cofnięte.", r_sweep: "Zmiecione. Teraz ten rok jest Twój.", r_done: "Pusto. Piękny początek.", r_hint: "Przeciągnij mnie na listę.",
    i_h: "Instalowanie 2027", i_steps: ["Pobieranie stycznia…", "Przenoszenie nieprzeczytanych maili na nowy rok…", "Migracja błędów z 2026. Wszystkich…", "Kompilowanie motywacji… błąd, ponawiam…", "Usuwanie sekundy przestępnej, której nikt nie zauważy…"],
    i_stuck: "Czekanie na północ. Szacowany czas: 4 lata.", i_cancel: "Anuluj", i_retry: "Spróbuj ponownie", i_c: "Czasu nie da się anulować. Próbowaliśmy.", i_r: "Ponawiam… 99%. Nadal 99%.", i_say: "Utknęło na 99. Posadź mnie na pasku, to popchnę.", i_push: "Yyych… jeszcze trochę…",
    d_h: "2027 zainstalowany", d_notes: ["✓ Naprawiono: 2026", "✓ Nowość: 365 czystych dni", "✓ Ulepszono: Twoje szanse", "⚠ Znany błąd: poniedziałki"], d_btn: "Otwórz plecak", d_say: "Udało się. Coś Ci przyniosłem.",
    c_h: "Twoja kartka na 2027", c_btn: "Zachowuję", p_h: "Szczęśliwego nowego roku", p_save: "Zapisz pocztówkę", p_send: "Wyślij komuś", p_again: "Jeszcze raz", p_more: "Dodaj go do swojej strony", p_say: "Weź ją ze sobą. A jedną komuś podaruj.", p_copied: "Skopiowane. Wklej komuś, kogo lubisz.",
    woke: "Ja tylko przymknąłem oczy.", dizzy: "Oj. 2027 się kręci.", post: "Moja kartka na 2027", share: "Rok 2027 zainstalowany bez ani jednego postanowienia. Na mojej kartce jest: „{card}” Zdobądź swoją:",
  },
};

export const YEAR_CARDS = [
  ["Start small. January is long enough.", "Zacznij od małego. Styczeń i tak jest długi."],
  ["You do not need a new you. This one knows where the files are.", "Nie potrzeba nowej wersji Ciebie. Ta wie, gdzie leżą pliki."],
  ["One promise is enough: lunch away from the screen.", "Wystarczy jedna obietnica: obiad z dala od ekranu."],
  ["2026 has shipped. Whatever was left, you may close.", "2026 wydany. To, co zostało, wolno zamknąć."],
  ["Call the friend you keep meaning to call.", "Zadzwoń do tej osoby, do której masz zadzwonić od dawna."],
  ["A year is 365 small releases. Some will be hotfixes.", "Rok to 365 małych wydań. Część to poprawki na szybko."],
  ["Be who you hoped to meet in your first week at work.", "Bądź kimś, kogo warto spotkać w pierwszym tygodniu pracy."],
  ["Not every idea needs a domain name. Some need a walk.", "Nie każdy pomysł potrzebuje domeny. Niektórym wystarczy spacer."],
  ["Say no a little sooner, and sleep well after.", "Powiedz „nie” trochę wcześniej i śpij spokojnie."],
  ["Thank one person by name before your first January meeting.", "Przed pierwszym styczniowym spotkaniem podziękuj komuś po imieniu."],
  ["Rest is not a bug.", "Odpoczynek to nie błąd."],
  ["You have survived every deploy so far.", "Każde wdrożenie do tej pory udało się przeżyć."],
  ["Learn something useless on purpose. It won't be.", "Naucz się celowo czegoś bezużytecznego. Okaże się inaczej."],
  ["Let the notification wait until they finish talking.", "Niech powiadomienie poczeka, aż ktoś skończy do Ciebie mówić."],
];

const $ = (id) => document.getElementById(id);
const stage = $("stage"), sellis = $("sellis"), bubble = $("bubble");
const query = new URLSearchParams(location.search);
let lang = TEXT[query.get("lang")] ? query.get("lang") : "en";
const t = () => TEXT[lang];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- the character (the same one, dressed the same) ---------- */
const colour = (hex) => {
  const main = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return { chosen: true, main, soft: main.map((v) => v + (1 - v) * 0.6), deep: main.map((v) => v * 0.7) };
};
const TRAVELLER = { colour: "błękitna", items: ["backpack", "scarf", "hat"], tint: { backpack: colour("e0a92e"), scarf: colour("e0a92e"), hat: colour("a8743a") } };
let handle = null, mood = 0, hush = 0;
function react(state, ms = 2600) {
  clearTimeout(mood);
  handle?.set({ state: "idle" });
  handle?.set({ state });
  mood = setTimeout(() => handle?.set({ state: "idle" }), ms);
}
function say(words) {
  clearTimeout(hush);
  bubble.textContent = words;
  bubble.hidden = !words;
  if (words) hush = setTimeout(() => (bubble.hidden = true), Math.max(4500, words.length * 90));
}

/* ---------- carrying him ---------- */
let at = { x: 0, y: 0 }, grab = null, onDrop = null, onCarry = null;
const size = () => sellis.offsetWidth;
const narrow = () => innerWidth <= 600;
function place(x, y, glide = false) {
  const to = { x: Math.max(0, Math.min(x, innerWidth - size())), y: Math.max(48, Math.min(y, innerHeight - size())) };
  if (Math.abs(to.x - at.x) > 1 || Math.abs(to.y - at.y) > 1) sellis.classList.remove("side", "home");
  at = to;
  sellis.classList.toggle("glide", glide && !reduced);
  sellis.style.left = `${at.x}px`;
  sellis.style.top = `${at.y}px`;
  sellis.classList.toggle("edge-left", at.x < 90);
  sellis.classList.toggle("edge-right", at.x + size() > innerWidth - 90);
}
/** Where he waits: beside the window on a computer, at the top of the night sky on a phone. */
function home(rise = 1.12) {
  const body = stage.querySelector(".app-body")?.getBoundingClientRect();
  if (!body) return;
  if (narrow()) {
    place(body.right - size() - 4, body.top + 4, true);
    return sellis.classList.add("side");
  }
  place(body.right - size() * 0.92, body.bottom - size() * rise, true);
  sellis.classList.add("home");
}
addEventListener("scroll", () => {
  if (!sellis.classList.contains("side")) return;
  sellis.classList.remove("glide");
  at.y = stage.querySelector(".app-body").getBoundingClientRect().top + 4;
  sellis.style.top = `${at.y}px`;
}, { passive: true });
function covers(node) {
  if (!node) return false;
  const r = node.getBoundingClientRect(), cx = at.x + size() / 2, cy = at.y + size() * 0.6, m = size() * 0.34;
  return cx > r.left - m && cx < r.right + m && cy > r.top - m && cy < r.bottom + m;
}
sellis.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  sellis.setPointerCapture?.(e.pointerId);
  const seen = sellis.getBoundingClientRect();
  sellis.classList.remove("glide");
  place(seen.left, seen.top);
  grab = { id: e.pointerId, dx: e.clientX - at.x, dy: e.clientY - at.y };
  say("");
});
sellis.addEventListener("pointermove", (e) => {
  if (!grab || e.pointerId !== grab.id) return;
  place(e.clientX - grab.dx, e.clientY - grab.dy);
  onCarry?.();
});
const release = () => { if (grab) { grab = null; onDrop?.(); } };
sellis.addEventListener("pointerup", release);
sellis.addEventListener("pointercancel", release);
sellis.addEventListener("keydown", (e) => {
  const step = { ArrowLeft: [-28, 0], ArrowRight: [28, 0], ArrowUp: [0, -28], ArrowDown: [0, 28] }[e.key];
  if (!step) return;
  e.preventDefault();
  place(at.x + step[0], at.y + step[1]);
  onCarry?.();
  onDrop?.();
});

/* ---------- building screens ---------- */
function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value !== undefined && value !== false) node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}
let timers = [], current = null, fortune = 0;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function screen(scene, percent, ...children) {
  const body = h("div", { class: "app-body", "data-scene": scene }, ...children);
  stage.replaceChildren(h("section", { class: "app" },
    h("div", { class: "app-top" },
      h("span", { class: "lights", "aria-hidden": "true" }, h("i"), h("i"), h("i")),
      h("b", {}, t().app),
      h("span", { class: "url" }, "frictionless.app/2027"),
      h("span", { class: "setup" }, `${percent}%`)),
    body,
    h("div", { class: "app-foot" }, h("span", {}, t().foot))));
  return body;
}
function go(step) {
  timers.forEach(clearTimeout);
  timers = [];
  onDrop = onCarry = null;
  current = step;
  say("");
  sellis.classList.remove("gone");
  handle?.set({ state: "idle", gazeAt: null });
  step();
}

/* ---------- 1. an update is available ---------- */
function update() {
  fortune = Math.floor(Math.random() * YEAR_CARDS.length);
  const snooze = h("button", { type: "button", class: "btn tiny" }, t().u_later);
  const field = h("div", { class: "later" }, snooze);
  const flee = (e) => {
    e.preventDefault();
    const x = 12 + Math.random() * 76;
    snooze.style.left = `${x}%`;
    snooze.style.top = `${Math.random() * 14}px`;
    say(t().u_flee);
    react("surprised");
  };
  snooze.addEventListener("pointerenter", flee);
  snooze.addEventListener("click", flee);
  screen("gift", 0,
    h("h2", {}, t().u_h), h("p", { class: "big-year" }, "2027"), h("p", {}, t().u_p),
    h("button", { type: "button", class: "btn huge", style: "width:auto", onclick: () => go(terms) }, t().u_go), field);
  home();
  later(() => { say(t().u_say); react("greeting", 3200); }, 900);
}

/* ---------- 2. the resolutions ---------- */
function terms() {
  let done = false, hops = 0, hoppedAt = 0, spot = null;
  // „Inbox zero” jumps away from the first two tries; the third one gets it
  const hop = (wish) => {
    if (Date.now() - hoppedAt < 450) return;
    hoppedAt = Date.now();
    // where the field belongs, remembered before its first jump (measured against the list, so scrolling does not matter)
    const frame = list.getBoundingClientRect(), now = wish.getBoundingClientRect();
    spot ||= { x: now.left - frame.left, y: now.top - frame.top, width: now.width, height: now.height };
    const r = { left: frame.left + spot.x, top: frame.top + spot.y, width: spot.width, height: spot.height };
    const room = Math.max(0, innerWidth - r.width - 16);
    const left = r.left + r.width / 2 > innerWidth / 2 ? 8 + Math.random() * room * 0.2 : 8 + room * (0.8 + Math.random() * 0.2);
    const wide = room > r.width * 0.6;
    const dx = wide ? left - r.left : (hops ? -1 : 1) * Math.min(room / 2, 24);
    const dy = (hops ? 1 : -1) * (r.height * (wide ? 1.3 : 1.9) + Math.random() * 16);
    wish.classList.add("fled");
    wish.style.transform = `translate(${dx}px, ${dy}px) rotate(${hops ? -7 : 7}deg)`;
    say(t().r_flee[hops]);
    react("surprised");
    hops++;
  };
  const stay = (wish) => { wish.style.transform = ""; wish.classList.remove("fled"); };
  const wishes = t().wishes.map((words, i) => {
    const wish = h("button", { type: "button", class: "wish", "aria-pressed": "true" }, h("i", { "aria-hidden": "true" }), h("span", {}, words));
    if (i === 1) wish.addEventListener("pointerenter", (e) => { if (!done && hops < 2 && e.pointerType === "mouse") hop(wish); });
    wish.addEventListener("click", () => {
      if (done) return;
      if (i === 1 && hops < 2) return hop(wish);
      // a click that lands in the same instant as a jump does not count
      if (i === 1 && Date.now() - hoppedAt < 450) return;
      const on = wish.getAttribute("aria-pressed") !== "true";
      wish.setAttribute("aria-pressed", String(on));
      if (i === 1 && !on) {
        say(t().r_caught);
        react("success");
        later(() => stay(wish), 700);
      }
    });
    return wish;
  });
  const list = h("div", { class: "wishes" }, ...wishes);
  const ticked = () => wishes.filter((w) => w.getAttribute("aria-pressed") === "true");
  const pass = (words) => {
    done = true;
    onDrop = onCarry = null;
    wishes.forEach(stay);
    list.classList.remove("lit");
    react("success");
    say(words);
    later(() => go(install), 2200);
  };
  const cont = h("button", { type: "button", class: "btn", onclick: () => {
    if (done) return;
    if (!ticked().length) return pass(t().r_done);
    react("surprised");
    say(t().r_trap);
  } }, t().r_go);
  screen("papers", 1, h("h2", {}, t().r_h), h("p", {}, t().r_p), list, cont);
  home();
  later(() => say(t().r_say), 500);
  onCarry = () => list.classList.toggle("lit", covers(list));
  onDrop = () => {
    if (done || !covers(list)) return;
    done = true;
    wishes.forEach(stay);
    wishes.forEach((w, i) => later(() => w.setAttribute("aria-pressed", "false"), 120 * i));
    later(() => pass(t().r_sweep), 120 * wishes.length);
  };
}

/* ---------- 3. ninety-nine per cent ---------- */
function install() {
  const fill = h("i");
  const meter = h("div", { class: "meter", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "0" }, fill);
  const number = h("p", { class: "percent" }, "0%");
  const status = h("p", { "aria-live": "polite" }, t().i_steps[0]);
  const actions = h("div", { class: "row" });
  const set = (value) => {
    fill.style.width = `${value}%`;
    number.textContent = `${value}%`;
    meter.setAttribute("aria-valuenow", String(value));
    const top = stage.querySelector(".setup");
    if (top) top.textContent = `${value}%`;
  };
  screen("clock", 0, h("h2", {}, t().i_h), meter, number, status, actions);
  home();
  [14, 37, 58, 81, 99].forEach((value, i) => later(() => { set(value); status.textContent = t().i_steps[i]; }, 500 + i * 950));
  later(() => {
    status.textContent = t().i_stuck;
    actions.replaceChildren(
      h("button", { type: "button", class: "btn tiny", onclick: () => { say(t().i_c); react("surprised"); } }, t().i_cancel),
      h("button", { type: "button", class: "btn tiny", onclick: () => { say(t().i_r); react("surprised"); } }, t().i_retry));
    say(t().i_say);
    onCarry = () => meter.classList.toggle("lit", covers(meter));
    onDrop = () => {
      if (!covers(meter)) return;
      onDrop = onCarry = null;
      meter.classList.remove("lit");
      actions.replaceChildren();
      const r = meter.getBoundingClientRect();
      place(r.right - size() * 0.6, r.top - size() * 0.8, true);
      react("success");
      say(t().i_push);
      later(() => set(100), 1100);
      later(() => go(countdown), 2100);
    };
  }, 5600);
}

function countdown() {
  const box = h("div", { "aria-live": "assertive" });
  screen("clock", 100, box);
  home();
  [3, 2, 1].forEach((n, i) => later(() => box.replaceChildren(h("div", { class: "count" }, String(n))), i * 900));
  later(() => go(installed), 2800);
}

/* ---------- 4. the new year ---------- */
function confetti() {
  const hues = ["#ffd96b", "#8fb4ff", "#ff9db0", "#fff6d0", "#7fe0c0"];
  $("scenery").replaceChildren(...Array.from({ length: 56 }, (_, i) => h("i", { class: "confetti", style: `left:${(i * 37) % 100}%;background:${hues[i % hues.length]};animation-delay:${-(i % 13) * 0.45}s;animation-duration:${4 + (i % 5) * 0.7}s` })));
}
function stars() {
  $("scenery").replaceChildren(...Array.from({ length: narrow() ? 8 : 16 }, (_, i) => {
    const node = h("span", { style: `left:${(i * 61 + 3) % 97}%;top:${(i * 43 + 9) % 92}%;width:${12 + (i % 4) * 6}px;animation-delay:${-i * 0.9}s;animation-duration:${7 + (i % 5) * 2}s` });
    node.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ICONS.star}"/></svg>`; // our own drawing only
    return node;
  }));
}
function installed() {
  confetti();
  screen("fire", 100,
    h("h1", {}, t().d_h), h("ul", { class: "notes" }, ...t().d_notes.map((line) => h("li", {}, line))),
    h("button", { type: "button", class: "btn", onclick: () => go(card) }, t().d_btn));
  home();
  later(() => react("dancing", 5200), 300);
  later(() => say(t().d_say), 800);
}
const words = () => YEAR_CARDS[fortune][lang === "pl" ? 1 : 0];
function card() {
  screen("fire", 100,
    h("h2", {}, t().c_h),
    h("figure", { class: "fortune" }, h("figcaption", {}, "2027"), h("blockquote", {}, words())),
    h("button", { type: "button", class: "btn", onclick: () => go(postcard) }, t().c_btn));
  home();
  const light = h("span", { class: "spark big", "aria-hidden": "true" });
  $("body").append(light);
  setTimeout(() => light.remove(), 2600);
  later(() => react("success"), 300);
}
function postcard() {
  const picture = h("canvas", { class: "result", width: "1200", height: "1200", role: "img", "aria-label": `${t().post}: ${words()}` });
  screen("fire", 100,
    h("h2", {}, t().p_h), picture,
    h("div", { class: "row" },
      h("button", { type: "button", class: "btn", onclick: () => save(picture) }, t().p_save),
      h("button", { type: "button", class: "btn quiet", onclick: send }, t().p_send),
      h("button", { type: "button", class: "btn tiny", onclick: () => { stars(); go(update); } }, t().p_again),
      h("a", { class: "btn tiny", href: "https://github.com/Sale-is-live/sellis", target: "_blank", rel: "noopener" }, t().p_more)));
  paint(picture);
  home(2.1); // higher up, clear of the buttons
  later(() => { say(t().p_say); react("greeting", 3200); }, 600);
}
/** The postcard, drawn here in the browser: the card first, then him, then the night. */
function paint(picture) {
  const c = picture.getContext("2d");
  const night = new Image(), friend = new Image();
  const ready = (image) => image.complete && image.naturalWidth;
  const wrap = (text, width) => text.split(" ").reduce((lines, word) => {
    const last = lines[lines.length - 1];
    if (last && c.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);
  const draw = () => {
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = "#141a3d";
    c.fillRect(0, 0, 1200, 1200);
    if (ready(night)) {
      c.drawImage(night, 0, 1200 - 670, 1200, 670);
      const fade = c.createLinearGradient(0, 530, 0, 700);
      fade.addColorStop(0, "#141a3d");
      fade.addColorStop(1, "rgba(20,26,61,0)");
      c.fillStyle = fade;
      c.fillRect(0, 528, 1200, 180);
    }
    c.fillStyle = "#ffe08a";
    c.font = "800 120px ui-rounded, system-ui, sans-serif";
    c.fillText("2027", 600, 150);
    c.fillStyle = "#fffaf0";
    c.strokeStyle = "#d9b25a";
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect?.(110, 200, 980, 390, 28);
    c.fill();
    c.stroke();
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect?.(128, 218, 944, 354, 18);
    c.stroke();
    c.fillStyle = "#a07a24";
    c.font = "600 28px system-ui, sans-serif";
    c.fillText(t().post.toUpperCase(), 600, 284);
    c.fillStyle = "#6e3b4a";
    c.font = "italic 500 58px Georgia, serif";
    const lines = wrap(words(), 840).slice(0, 3);
    lines.forEach((line, i) => c.fillText(line, 600, 415 - (lines.length - 1) * 36 + i * 76, 880));
    if (ready(friend)) c.drawImage(friend, 330, 560, 540, 540);
    drawStamp(c, 985, 600, 92, { top: "Frictionless", bottom: "2027", icon: "star", ink: "#a2630f", tilt: -0.14 });
    c.fillStyle = "rgba(13,18,48,.82)";
    c.fillRect(0, 1120, 1200, 80);
    c.fillStyle = "#fdf6e3";
    c.font = "500 30px system-ui, sans-serif";
    c.fillText(`${t().title}  ·  SELLIS by saleis.live`, 600, 1170);
  };
  night.addEventListener("load", draw);
  friend.addEventListener("load", draw);
  night.src = "fire.jpg";
  friend.src = "../traveller.png";
  draw();
}
function save(picture) {
  picture.toBlob((blob) => {
    if (!blob) return;
    const link = h("a", { href: URL.createObjectURL(blob), download: "my-2027.png" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }, "image/png");
}
/** Passing it on: the phone's own share sheet, or the words copied to the clipboard. */
async function send() {
  const text = t().share.replace("{card}", words());
  const url = location.origin + location.pathname;
  try {
    if (navigator.share) return await navigator.share({ text, url });
    await navigator.clipboard.writeText(`${text} ${url}`);
    say(t().p_copied);
  } catch {
    /* closed the share sheet, or no clipboard: nothing to do */
  }
}

/* ---------- start ---------- */
function labels() {
  document.documentElement.lang = lang;
  document.title = t().title;
  document.querySelector("[data-t=title]").textContent = t().title;
  $("lang").textContent = t().other;
  sellis.setAttribute("aria-label", t().sellis);
}
$("lang").addEventListener("click", () => {
  lang = lang === "en" ? "pl" : "en";
  labels();
  go(current);
});
addEventListener("resize", () => place(at.x, at.y));
labels();
stars();
place(innerWidth - 220, 200);
handle = attachSellis($("body"), {
  base: "../../dist/art/model/",
  follow: true,
  look: TRAVELLER,
  onReady: () => setTimeout(() => $("still")?.remove(), 300),
});
liven(sellis, $("body"), { react, say, lines: t });
const steps = [update, terms, install, installed, card, postcard];
const jump = location.hostname === "localhost" ? Number(query.get("step")) || 0 : 0; // for testing on this computer
go(steps[Math.max(0, Math.min(jump, steps.length - 1))]);
