/** How SELLIS is dressed: his colour and the things he wears. Pure functions (no drawing), shared by the dashboard panel and the mount. */

/** His colours, by the names the engine's manifest uses. "błękitna" (blue) is how he introduces himself. */
export const COLOURS = ["błękitna", "beżowa", "różowa", "miętowa", "lawendowa", "perłowa", "srebrna", "grafitowa", "złota"];
export const DEFAULT_COLOUR = "błękitna";
export const DEFAULT_LOOK = Object.freeze({ colour: DEFAULT_COLOUR, items: Object.freeze([]) });

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const set = (main, soft, deep) => ({ main: rgb(main), soft: rgb(soft), deep: rgb(deep) });
/** For each of his colours, the colours of the things that go with it (from the engine's demo page). */
export const PALETTES = {
  "beżowa": set("#a4603a", "#ead6b6", "#70402a"),
  "różowa": set("#b93a62", "#f6c9d3", "#7c2645"),
  "miętowa": set("#2f7c66", "#c9e8d8", "#1f5445"),
  "lawendowa": set("#7656aa", "#dccdf2", "#4b3672"),
  "błękitna": set("#34528f", "#cbdcf6", "#22365f"),
  "perłowa": set("#5d6c94", "#e4e8f4", "#3d486b"),
  "srebrna": set("#6b7488", "#e1e5ee", "#464e60"),
  "grafitowa": set("#4b5263", "#d4d8e2", "#30364a"),
  "złota": set("#9c7a36", "#f0e0b4", "#6f5524"),
};
/** These keep a colour of their own. */
export const OWN_COLOUR = ["ballet", "tshirt", "wianek"];

/** Whatever was stored or passed in, as a look that can be drawn: a known colour and a list of thing names. */
export function normalizeLook(raw) {
  const colour = raw && COLOURS.includes(raw.colour) ? raw.colour : DEFAULT_COLOUR;
  const items = raw && Array.isArray(raw.items) ? [...new Set(raw.items.filter((x) => typeof x === "string" && /^[a-z]{2,20}$/.test(x) && x !== "spark"))].slice(0, 12) : [];
  return raw?.tint && Object.keys(raw.tint).length ? { colour, items, tint: raw.tint } : { colour, items };
}

/** Put a thing on, or take it off. One thing per place: one on the head, one round the neck, one on each side of him; a peaked cap and a glasses frame cannot share his brow. */
export function toggleItem(items, key, accessories) {
  if (items.includes(key)) return items.filter((x) => x !== key);
  const item = accessories[key];
  if (!item) return items;
  const side = item.stand?.side;
  const kept = items.filter((other) => {
    const it = accessories[other];
    if (!it) return false;
    const pair = [key, other];
    if (pair.includes("cap") && pair.some((k) => k.endsWith("glasses"))) return false;
    return !(side ? it.stand?.side === side : item.where && it.where === item.where && !it.stand);
  });
  return [...kept, key];
}
