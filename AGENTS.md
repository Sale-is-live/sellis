# Instructions for coding agents

You are adding SELLIS, a 3D character, to your user's project. Ask before changing files outside the step you were asked for, and never put an API key into a web page.

## Add him to a web page
1. `node bin/sellis.mjs add <the folder the site serves static files from>` (or copy `dist/` there as `sellis/`).
2. Put `<script src="/sellis/sellis.js"></script>` before `</body>`. In a bundled app: `npm install <path to this folder>`, then `import { mount } from "sellis"` or `sellis/react`, and serve `dist/art` as static files.
3. Check that the page shows him and the console has no errors.

## Teach him the app
- Walkthrough (no AI): `Sellis.setSteps([{ target: "#selector", title: "...", text: "..." }])`. Use elements that really exist; write short, plain sentences in the user's language.
- Reactions (no AI): call `Sellis.react("success" | "waiting" | "empty" | "idle", "words")` where the app already knows what happened.
- Own words: `Sellis.say("...")`. Look: `Sellis.setLook({ colour: "mint", wear: ["crown"] })`. All options: `types/index.d.ts`.

## Chat with the user's own AI
- `data-endpoint="/api/sellis"`: the page sends `POST {message, history, lang}` and expects `{reply}`. Start from `server/server.mjs`; keys stay on the server.
- Or `mount({ reply: async (message, { history, lang }) => "..." })`.
- A public chat costs the owner money per question: keep the limits from `server/guard.mjs`.

## Buddy
Ask the user first, then add `buddy/claude-code-hooks.json` to `.claude/settings.local.json` with the right path, and start `node buddy/buddy.mjs`.

## Changing him
Edit `src/` (behaviour, texts, styles) or `dist/art/engine3d/` (movement), then `npm run build` and `npm test`.

## Keep
The licence files, and the "Service by saleis.live" line in the chat window (required by `LICENSE-ART.md`).
