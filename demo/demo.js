// The example app. Everything SELLIS needs from it: one mount call (or just the script tag), a list of steps, and a react() where something happens.
const TEXT = {
  en: {
    app: "My projects",
    headline: "Meet SELLIS in 3D, for your app",
    lead: "It walks people through a page, reacts to what happens and chats through your own AI service.",
    tour: "Show me around",
    chat: "Open the chat",
    projects: "Projects",
    search: "Search projects",
    add: "New project",
    items: ["Website refresh", "Spring newsletter", "Team offsite"],
    newItem: (n) => `New project ${n}`,
    added: "Project added!",
    none: "No project matches that.",
    reactions: "Reactions",
    reactionsLead: "Your app says what happened, SELLIS shows it.",
    success: "Task done",
    waiting: "Saving",
    empty: "Empty list",
    code: "All it takes",
    codeNote: "The key to your AI service stays on your server. The walkthrough and the reactions need no AI at all.",
    steps: [
      { target: "#new", title: "Start here", text: "This button creates a project." },
      { target: "#search", title: "Find anything", text: "Type a few letters and the list narrows as you go." },
      { target: "#reactions", title: "Feedback", text: "I celebrate, wait with you, or tell you that nothing is there." },
    ],
  },
  pl: {
    app: "Moje projekty",
    headline: "To jest SELLIS w 3D, do Twojej aplikacji",
    lead: "Oprowadza po stronie, reaguje na to, co się dzieje, i rozmawia przez Twoją własną usługę AI.",
    tour: "Oprowadź mnie",
    chat: "Otwórz czat",
    projects: "Projekty",
    search: "Szukaj projektów",
    add: "Nowy projekt",
    items: ["Odświeżenie strony", "Wiosenny newsletter", "Wyjazd zespołu"],
    newItem: (n) => `Nowy projekt ${n}`,
    added: "Projekt dodany!",
    none: "Żaden projekt nie pasuje.",
    reactions: "Reakcje",
    reactionsLead: "Aplikacja mówi, co się stało, a SELLIS to pokazuje.",
    success: "Zadanie udane",
    waiting: "Zapisywanie",
    empty: "Pusta lista",
    code: "Tyle wystarczy",
    codeNote: "Klucz do Twojej usługi AI zostaje na Twoim serwerze. Oprowadzanie i reakcje nie potrzebują AI.",
    steps: [
      { target: "#new", title: "Zacznij tutaj", text: "Tym przyciskiem tworzysz nowy projekt." },
      { target: "#search", title: "Znajdź, co chcesz", text: "Wpisz kilka liter, a lista zawęzi się od razu." },
      { target: "#reactions", title: "Reakcje", text: "Cieszę się razem z Tobą, czekam albo mówię, że nic tu nie ma." },
    ],
  },
};

const wanted = new URLSearchParams(location.search).get("lang") || window.DEMO_LANG || navigator.language || "en";
const lang = wanted.toLowerCase().startsWith("pl") ? "pl" : "en";
const t = TEXT[lang];
document.documentElement.lang = lang;
for (const node of document.querySelectorAll("[data-t]")) node.textContent = t[node.dataset.t];
for (const node of document.querySelectorAll("[data-t-label]")) node.setAttribute("aria-label", t[node.dataset.tLabel]);
for (const node of document.querySelectorAll("[data-t-placeholder]")) node.placeholder = t[node.dataset.tPlaceholder];

const projects = [...t.items];
const list = document.getElementById("list");
const search = document.getElementById("search");
function draw() {
  const q = search.value.trim().toLowerCase();
  const found = projects.filter((p) => p.toLowerCase().includes(q));
  list.replaceChildren(...found.map((p) => Object.assign(document.createElement("li"), { textContent: p })));
  return found.length;
}
draw();

Sellis.mount({ endpoint: "/api/sellis", lang, steps: t.steps, readPage: true });

let wasEmpty = false;
search.addEventListener("input", () => {
  const empty = draw() === 0;
  if (empty && !wasEmpty) Sellis.react("empty", t.none);
  wasEmpty = empty;
});
document.getElementById("new").addEventListener("click", () => {
  search.value = "";
  projects.unshift(t.newItem(projects.length + 1));
  draw();
  Sellis.react("success", t.added);
});
document.getElementById("tour").addEventListener("click", () => Sellis.guide(t.steps));
document.getElementById("chat").addEventListener("click", () => Sellis.open());
for (const button of document.querySelectorAll("[data-react]")) button.addEventListener("click", () => Sellis.react(button.dataset.react));
