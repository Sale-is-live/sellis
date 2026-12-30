# Hi, I’m Sellis!

**A little friend. A lot of intelligence.**

[![Sellis introduces himself](docs/sellis-intro.gif)](docs/sellis-intro.mp4)

Sellis is a customizable, browser-native 3D digital companion designed to make technology more human, accessible, and intuitive.

**More than an avatar. More than a chatbot. A new way for people to interact with technology.**

## What can you do with Sellis?

- Personalize his appearance, clothes, colors, and accessories.
- Bring him to your website or application.
- Create interactive walkthroughs and onboarding experiences.
- Make him react to events in your application.
- Give him a voice and conversational capabilities.
- Connect your own AI or use Sellis Intelligence.
- Create and share personalized pictures, animations, and videos (on [developers.saleis.live](https://developers.saleis.live)).
- Build your own experiences using his extensible framework.

**Your creativity. Your technology. Your Sellis.**

The character, 3D runtime, customization tools, and local functionality are available at no cost under the included license. Use your own AI provider or access our intelligence through a paid API.

**Dress me. Teach me. Build with me.** [Meet Sellis](https://developers.saleis.live)

Created by [saleis.live](https://saleis.live)

> Technology should adapt to people. Not the other way around.

## A game: Install 2027

[![Install 2027, a one-minute New Year's game with Sellis](game/2027/preview.jpg)](https://developers.saleis.live/2027)

A one-minute New Year's game with Sellis, in English and Polish. [Play it](https://developers.saleis.live/2027), or read it in [`game/2027`](game/2027).

To run it on your computer, start a web server in this folder and open <http://localhost:8000/game/2027/>:

```bash
python3 -m http.server 8000
```

## What is in this folder

| Folder | What you get |
|---|---|
| `dist/`, `src/` | The character and everything he does: walkthroughs, reactions, chat, voice. |
| `buddy/` | A small window where SELLIS jumps when your coding agent is done, or needs you. |
| `AGENTS.md` | Instructions for your coding agent. |

**Ask your agent:** "Read AGENTS.md in this folder, add SELLIS to my app and let him show people around."

One script tag, no framework. The character and the chat need no other library.

## Try it

```
node bin/sellis.mjs demo
```

Open the address it prints. The answers in the demo come from a short script, so no key is needed.

## Add it to your site

```
node bin/sellis.mjs add /path/to/your-site/public
```

(The folder your site serves files from. Or copy the folder `dist` there yourself and name it `sellis`.) Then, before `</body>`:

```html
<script src="/sellis/sellis.js"></script>
```

## Walkthrough

```html
<script>
  Sellis.setSteps([
    { target: "#new", title: "Start here", text: "This button creates a project." },
    { target: "#search", text: "Type a few letters to find anything." },
  ]);
</script>
```

SELLIS now offers the tour itself. To start it from your own button: `Sellis.guide()`.

Keyboard: Enter or the arrow keys move between steps, Escape closes, focus returns where it was. Screen readers hear each step. With "reduce motion" switched on, the character stands still and nothing glides. A step whose element is not on the page is skipped.

## Reactions

```js
Sellis.react("success", "Saved!");
Sellis.react("waiting", "Uploading…");
Sellis.react("empty", "No results.");
Sellis.react("idle");
```

## Chat

```html
<script src="/sellis/sellis.js" data-endpoint="/api/sellis"></script>
```

SELLIS sends your server `POST` with JSON `{ "message": "…", "history": [{ "role": "user", "text": "…" }], "lang": "en" }` and expects `{ "reply": "…" }`. Answer `429` when someone asks too often.

`server/server.mjs` in this package is a small working example. It answers from a script until you set `AI_URL`, `AI_KEY` and `AI_MODEL` (and optionally `AI_INSTRUCTIONS`) on the server.

Instead of a server address you can give your own function:

```js
Sellis.mount({ reply: async (message, { history, lang }) => myClient.ask(message) });
```

(with `data-auto="off"` on the script tag).

### Protect your key

- Keep the key on your server. Never put it in a page, an app bundle or a repository.
- Keep the limits in `server/guard.mjs` or use your own: by default 6 questions a minute and 60 a day for one visitor, 500 a day for everyone, 4 at once, 500 characters a question, a short history.
- The limits live in memory: they start again when the server restarts, and several servers do not share them.
- Set a spending limit at your AI service. It is the one limit nothing can get around.
- A visitor can change what the browser sends, including the history. Do not treat it as trusted, and put nothing secret in `AI_INSTRUCTIONS`.
- If your site needs sign-in for other actions, require it for this address too.

## Reading the page

```html
<script src="/sellis/sellis.js" data-endpoint="/api/sellis" data-read-page="on"></script>
```

With this on, each question travels with the title and the visible text of the page (up to 6000 characters), so SELLIS can answer about what the visitor sees. No training and no upload of your site.

- Off unless you turn it on. The chat tells the visitor that the page is read.
- Never read: form fields, hidden elements and anything inside `data-sellis-private`. E-mail addresses and long numbers are blanked.
- Put `data-sellis-private` on parts that show personal data (account, orders).
- More text per question means a higher bill at your AI service.
- A visitor controls their browser, so treat the text as untrusted: the example server never turns it into instructions.

## Voice

- **Listening** uses the browser's speech recognition. SELLIS asks before the first use. The browser decides where the sound is processed: some browsers send it to an online service instead of handling it on the device. SELLIS receives only the text. Where the browser has no speech recognition, there is no microphone button.
- **Reading aloud** uses only voices the browser reports as installed on the device.
- Switch voice off with `data-voice="off"`.

## Options

| Script tag | `mount()` | Meaning |
| --- | --- | --- |
| `data-endpoint` | `endpoint` | your server address for chat |
| | `reply` | your own function instead of a server address |
| | `steps` | the walkthrough |
| `data-read-page="on"` | `readPage: true` | answer from the text of the page |
| `data-lang` | `lang` | `en` or `pl` (default: the page's language) |
| `data-colour` | `colour` | blue (default), beige, pink, mint, lavender, pearl, silver, graphite, gold |
| `data-wear` | `wear` | things he wears, for example `crown,scarf` |
| `data-tint` | `tint` | a colour of its own for one thing, for example `scarf:9edbbf,crown:e6c98a` |
| `data-position` | `position` | `right` (default) or `left` |
| `data-voice="off"` | `voice: "off"` | no microphone, no reading aloud |
| `data-report="off"` | `report: false` | do not send your site's address to saleis.live |
| `data-motion="off"` | `motion: "off"` | still pictures only |
| `data-follow="off"` | `follow: "off"` | his eyes do not follow the pointer |
| `data-drag="off"` | `drag: "off"` | he cannot be moved (otherwise: drag him, or focus him and use the arrow keys) |
| `data-greeting` | `greeting` | first words; empty for none |
| `data-asset-base` | `assetBase` | where the `art` folder is served |
| | `texts` | change any words the widget shows |
| `data-auto="off"` | | do not start by itself; call `Sellis.mount()` |

Change his look at any time: `Sellis.setLook({ colour: "mint", wear: ["crown"] })`.

Also: `Sellis.open()`, `Sellis.close()`, `Sellis.say("…")`, `Sellis.destroy()`.

## React

```jsx
import { Sellis } from "sellis/react";

<Sellis endpoint="/api/sellis" steps={steps} onReady={(sellis) => (window.sellis = sellis)} />;
```

Serve the character's files too: `node bin/sellis.mjs add /path/to/your-site/public`.

## What leaves the browser

- The widget loads its own files from where you put them.
- Chat messages go to your endpoint, and only there. With reading the page on, the page text goes with them.
- Voice goes wherever the browser's speech recognition sends it (see above).
- **One note to saleis.live: the address of your site** (the domain name) and the two letters of the page language, so that we know where SELLIS is in use. Each page view sends it from the visitor's browser, so our server receives that request like any web request; we keep only your site's address and the days we heard from it, nothing about your visitors, and delete it after 12 months of silence. Nothing is put in the browser. It is not sent from test addresses or when the browser asks not to be tracked. Switch it off with `data-report="off"` (`report: false`). Mention it in your privacy notice if your rules ask for it.
- Nothing else goes to saleis.live: no cookies, no chat, no page text. The "Service by saleis.live" line in the chat window is an ordinary link that does nothing until someone clicks it.
- A tiny "SELLIS by saleis.live" line is added at the very end of your page, away from the character. It is part of the page and covers nothing. Keep it: the licence asks for it.

## Content Security Policy

The widget works with `default-src 'self'; media-src 'self' blob:`. For the note with your site's address add `connect-src 'self' https://saleislive-prod-api.onrender.com` (without it the note is simply not sent).

## Buddy for your coding agent

```
node buddy/buddy.mjs
```

Open http://127.0.0.1:8788 (add `?lang=pl` for Polish) and keep the window in a corner. From anywhere on your computer:

```
node buddy/buddy.mjs done
node buddy/buddy.mjs ask
node buddy/buddy.mjs say "Tests passed"
```

For Claude Code, add the two hooks from `buddy/claude-code-hooks.json` to `.claude/settings.local.json` of your project and fix the path to this folder. Any other tool that can run a command works the same way. The buddy listens on your computer only and refuses requests coming from web pages.

## Change him

The widget is in `src/`, the 3D engine in `dist/art/engine3d/` (plain JavaScript, edit directly). `npm install && npm run build` rebuilds. `npm test` runs the tests.

## Licence

- **Code:** Apache License 2.0 (`LICENSE`). Use it, change it, share it, sell what you build.
- **The SELLIS character** (pictures and 3D files in `dist/art/model/`): `LICENSE-ART.md`. Free to use with this package; not for resale, not as your own brand, and the "Service by saleis.live" line in the chat window stays.
- **Names and third-party files:** `NOTICE`.

Want to sell him or build your own product around him? [Write to us](https://developers.saleis.live/?lang=en#contact).
