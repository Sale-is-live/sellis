// The colour of the small line at the end of the host page. The line takes the page's own text colour; only when that would be hard to read on the page's
// background (a dark page whose body keeps a dark text colour, or the other way round) it takes white or near black instead.

const LIGHT = "#ffffff";
const DARK = "#1b1b1b";

/** "rgb(…)" or "rgba(…)" as [r, g, b]; null for anything see-through or written another way. */
export function solidColour(value) {
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(String(value || "").trim());
  if (!m) return null;
  const alpha = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : Number(m[4]);
  return alpha >= 0.5 ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

const luminance = ([r, g, b]) => {
  const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** null = keep the page's own text colour. Without a background set by the page we change nothing: we cannot know what is behind the line. */
export function creditColour(text, background) {
  const fg = solidColour(text);
  const bg = solidColour(background);
  if (!fg || !bg || contrast(fg, bg) >= 4.5) return null;
  return contrast([255, 255, 255], bg) >= contrast([27, 27, 27], bg) ? LIGHT : DARK;
}
