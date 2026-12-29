// SELLIS in 3D inside the widget: the same engine saleis.live shops use, loaded as plain files from the art folder.
// Until the model is drawn (or where the device cannot draw it) a still picture of him stands in the same place.
import { el } from "./dom.js";

export const DROP3D_CSS = `
.drop3d{position:absolute;inset:0;pointer-events:none}
.drop3d img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
`;

/** The colours a developer may ask for, by the names the engine knows them. */
export const COLOURS = { blue: "błękitna", beige: "beżowa", pink: "różowa", mint: "miętowa", lavender: "lawendowa", pearl: "perłowa", silver: "srebrna", graphite: "grafitowa", gold: "złota" };

const HEX = /^#?([0-9a-f]{6})$/i;
/** `{ scarf: "#9edbbf" }` or `"scarf:9edbbf,hat:c7b2eb"`: a colour of its own for one thing he wears. */
export function tintFrom(tint) {
  const pairs = typeof tint === "string" ? tint.split(",").map((x) => x.split(":")) : Object.entries(tint ?? {});
  const out = {};
  for (const [name, value] of pairs) {
    const key = String(name ?? "").trim();
    const hex = HEX.exec(String(value ?? "").trim())?.[1];
    if (!/^[a-z]{2,20}$/.test(key) || !hex) continue;
    const main = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    out[key] = { chosen: true, main, soft: main.map((v) => v + (1 - v) * 0.6), deep: main.map((v) => v * 0.7) };
  }
  return out;
}

export function lookFrom(colour, wear, tint) {
  const c = String(colour ?? "").trim().toLowerCase();
  const items = (Array.isArray(wear) ? wear : String(wear ?? "").split(",")).map((x) => String(x).trim()).filter((x) => /^[a-z]{2,20}$/.test(x));
  return { colour: COLOURS[c] ?? COLOURS.blue, items, tint: tintFrom(tint) };
}

const slash = (s) => `${String(s).replace(/\/+$/, "")}/`;

export class Drop3D {
  constructor(doc, { onPresentation, importEngine } = {}, props) {
    const art = slash(props.assetBase);
    const models = slash(props.modelBase || `${art}model`);
    this.root = el(doc, "div", { class: "drop3d" });
    const still = el(doc, "img", { alt: "", src: `${models}still-r.png` });
    still.addEventListener("error", () => onPresentation?.({ kind: "orb" }));
    this.root.append(still);
    this.look = lookFrom(props.colour, props.wear, props.tint);
    this.state = "idle";
    this.reducedMotion = !!props.reducedMotion;
    this.handle = null;
    this.destroyed = false;
    this.follow = !!props.follow;
    const load = importEngine ?? ((url) => import(url));
    // an absolute address: a relative one would be read from the script's folder by import() and from the page by everything else
    const engine = new URL(`${art}engine3d/mount.js`, doc.baseURI).href;
    Promise.resolve()
      .then(() => load(engine))
      .then((m) => {
        if (this.destroyed) return;
        this.handle = m.attachSellis(this.root, {
          base: models,
          look: this.look,
          state: this.state,
          reducedMotion: this.reducedMotion,
          follow: this.follow,
          onReady: () => setTimeout(() => still.remove(), 300),
          onFail: () => { if (!still.isConnected) this.root.append(still); },
        });
      })
      .catch((e) => console.warn("[sellis] the 3D character did not load, the picture stays:", e));
  }

  update(props) {
    this.reducedMotion = !!props.reducedMotion;
    this.handle?.set({ reducedMotion: this.reducedMotion });
  }

  setLook(colour, wear, tint) {
    this.look = lookFrom(colour, wear, tint);
    this.handle?.set({ look: this.look });
  }

  greet() {
    this.play("greeting", true);
  }

  play(state, replay = false) {
    if (this.destroyed) return;
    if (replay && this.state === state) this.handle?.set({ state: "idle" });
    this.state = state;
    this.handle?.set({ state });
  }

  destroy() {
    this.destroyed = true;
    this.handle?.destroy();
    this.handle = null;
    this.root.remove();
  }
}
