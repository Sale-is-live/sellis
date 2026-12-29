// The one-script-tag build: <script src="/sellis/sellis.js" data-endpoint="/api/sellis"></script>. Puts `window.Sellis` on the page.
import { mount } from "./widget.js";

const script = document.currentScript;
let instance = null;
const queue = [];
const ready = (fn) => (instance ? fn(instance) : queue.push(fn));

function start(options) {
  // the art sits next to this file unless the page says otherwise
  const assetBase = script?.src && /^(https?|file):/i.test(script.src) ? new URL("art", script.src).href : "/sellis/art";
  instance = mount({ assetBase, ...options });
  for (const fn of queue.splice(0)) fn(instance);
  return instance;
}

const api = {
  mount: start,
  ready,
  open: () => ready((s) => s.open()),
  close: () => ready((s) => s.close()),
  guide: (steps, options) => ready((s) => s.guide(steps, options)),
  stopGuide: () => ready((s) => s.stopGuide()),
  setSteps: (steps) => ready((s) => s.setSteps(steps)),
  react: (kind, words) => ready((s) => s.react(kind, words)),
  say: (words) => ready((s) => s.say(words)),
  setLook: (look) => ready((s) => s.setLook(look)),
  destroy: () => {
    instance?.destroy();
    instance = null;
  },
};

function optionsFromTag(tag) {
  const d = tag.dataset;
  const options = {};
  for (const [name, key] of [["endpoint", "endpoint"], ["lang", "lang"], ["colour", "colour"], ["wear", "wear"], ["tint", "tint"], ["modelBase", "modelBase"], ["position", "position"], ["voice", "voice"], ["motion", "motion"], ["follow", "follow"], ["drag", "drag"], ["readPage", "readPage"], ["greeting", "greeting"], ["assetBase", "assetBase"], ["report", "report"], ["apiKey", "apiKey"]])
    if (d[name] !== undefined) options[key] = d[name];
  return options;
}

// a tag pasted twice must not put two drops on the page
if (!window.Sellis) window.Sellis = api;
if (window.Sellis === api && script && script.dataset.auto !== "off") {
  const go = () => instance || start(optionsFromTag(script));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
  else go();
}
