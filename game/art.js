// The things the game draws itself: the golden gates and the passport stamps.

/* ---------- stamps ---------- */

/** Little drawings for the middle of a stamp, as SVG paths in a 24×24 box. */
export const ICONS = {
  cookie: "M12 2a10 10 0 1 0 10 10 4 4 0 0 1-4-4 4 4 0 0 1-4-4 4 4 0 0 1-2-2zM7.5 9a1.5 1.5 0 1 1 0 .1zM9 15.5a1.5 1.5 0 1 1 0 .1zM15 14a1.5 1.5 0 1 1 0 .1z",
  letter: "M3 6h18v12H3zM3 7l9 7 9-7",
  signpost: "M12 3v18M6 5h11l3 3-3 3H6zM18 13H7l-3 3 3 3h11z",
  heart: "M12 21C5 16 3 12.5 3 9a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 9c0 3.500-2 7-9 12z",
  gate: "M4 21V11a8 8 0 0 1 16 0v10M12 3v18M2 21h20M9.500 13v1M14.500 13v1",
  drop: "M13 2c1 4-1 4 2 7s5 5 5 7.500C20 20 16.500 22 12 22s-8-2-8-5.500C4 12 11 9 13 2z",
  star: "M12 2l2.900 6.300 6.900.700-5.200 4.600 1.500 6.800L12 17l-6.100 3.400 1.500-6.800L2.200 9l6.900-.700z",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2",
  moon: "M20 15.500A9 9 0 0 1 8.500 4 9 9 0 1 0 20 15.500z",
  leaf: "M4 20C4 10 10 4 21 3c0 11-6 17-14 16M4 20c3-5 7-8 11-10",
  lock: "M6 11h12v10H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3M12 15v2.500",
  robot: "M5 8h14v11H5zM12 8V4M11 3.500h2M9 12v1M15 12v1M9 16h6M3 12v3M21 12v3",
};
export const HOST_ICONS = ["drop", "star", "sun", "moon", "leaf", "heart"];
export const INKS = ["#2b4ecf", "#c02b4a", "#1f7a5c", "#7a3fb0", "#a2630f"];

function around(c, text, radius, bottom) {
  const letters = [...text.toUpperCase().slice(0, 22)];
  const measure = () => letters.map((l) => c.measureText(l).width + radius * 0.035);
  c.save();
  let widths = measure();
  let total = widths.reduce((a, b) => a + b, 0) / radius;
  const room = Math.PI * 0.84; // each half of the ring, so the two lines never meet
  if (total > room) {
    c.font = c.font.replace(/([\d.]+)px/, (_, px) => `${(Number(px) * room) / total}px`);
    widths = measure();
    total = widths.reduce((a, b) => a + b, 0) / radius;
  }
  let angle = bottom ? Math.PI / 2 + total / 2 : -Math.PI / 2 - total / 2;
  letters.forEach((letter, i) => {
    const half = widths[i] / 2 / radius;
    angle += bottom ? -half : half;
    c.save();
    c.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
    c.rotate(angle + (bottom ? -Math.PI / 2 : Math.PI / 2));
    c.fillText(letter, 0, 0);
    c.restore();
    angle += bottom ? -half : half;
  });
  c.restore();
}

/** One round ink stamp on a canvas. */
export function drawStamp(c, x, y, r, { top, bottom, icon, ink, tilt = 0 }) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.globalAlpha = 0.9;
  c.strokeStyle = c.fillStyle = ink;
  c.lineWidth = r * 0.07;
  c.beginPath();
  c.arc(0, 0, r - c.lineWidth, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = r * 0.025;
  c.beginPath();
  c.arc(0, 0, r * 0.52, 0, Math.PI * 2);
  c.stroke();
  c.font = `700 ${r * 0.17}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  around(c, top, r * 0.71, false);
  around(c, bottom, r * 0.71, true);
  const scale = (r * 0.68) / 24;
  c.scale(scale, scale);
  c.translate(-12, -12);
  c.lineWidth = 1.6;
  c.lineCap = c.lineJoin = "round";
  c.stroke(new Path2D(ICONS[icon] ?? ICONS.drop));
  c.restore();
}

export function stampCanvas(stamp, size = 110) {
  const canvas = document.createElement("canvas");
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.height = size * ratio;
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", `${stamp.top}, ${stamp.bottom}`);
  const c = canvas.getContext("2d");
  c.scale(ratio, ratio);
  drawStamp(c, size / 2, size / 2, size / 2, stamp);
  return canvas;
}

/* ---------- the golden gates ---------- */

// one leaf of the gate; the other is its mirror image
const LEAF = `<svg viewBox="0 0 110 280" preserveAspectRatio="none" aria-hidden="true">
<defs>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#8a5a12"/><stop offset=".22" stop-color="#f3cf6a"/><stop offset=".4" stop-color="#fff4c2"/>
    <stop offset=".58" stop-color="#d9a63a"/><stop offset=".8" stop-color="#f9e08a"/><stop offset="1" stop-color="#8f601a"/>
  </linearGradient>
  <linearGradient id="deep" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0" stop-color="#a8761f"/><stop offset=".5" stop-color="#e7bb4e"/><stop offset="1" stop-color="#b98528"/>
  </linearGradient>
</defs>
<path d="M2 278V118C2 56 52 6 110 2V278Z" fill="url(#gold)" stroke="#7a4f0e" stroke-width="2.5"/>
<path d="M12 268V120C13 72 50 28 100 15V268Z" fill="none" stroke="#fff6cf" stroke-width="1.5" opacity=".9"/>
<path d="M20 128C22 90 52 55 90 36V128Z" fill="url(#deep)" stroke="#7a4f0e" stroke-width="1.5"/>
<path d="M20 142H90V196H20Z" fill="url(#deep)" stroke="#7a4f0e" stroke-width="1.5"/>
<path d="M20 208H90V258H20Z" fill="url(#deep)" stroke="#7a4f0e" stroke-width="1.5"/>
<g fill="none" stroke="#fff1b8" stroke-width="1.8" stroke-linecap="round">
  <path d="M30 122c4-18 14-33 30-44M44 124c2-14 10-26 24-34M62 124c0-10 6-18 18-24"/>
  <path d="M58 148c2 9-3 11 7 20 6 6 4 22-10 22s-19-14-10-22c7-6 14-11 13-20z"/>
  <path d="M55 216l5 12 13 1-10 9 3 13-11-7-11 7 3-13-10-9 13-1z"/>
</g>
<g fill="#fff4c2" stroke="#7a4f0e" stroke-width=".8">
  ${[30, 62, 94, 126, 158, 190, 222, 254].map((y) => `<circle cx="7" cy="${y + (y < 90 ? 70 : 0)}" r="2.6"/>`).join("")}
</g>
<path d="M110 60c-3 14-18 22-18 38a18 18 0 0 0 18 18Z" fill="#fff8dc" stroke="#7a4f0e" stroke-width="1.5"/>
<circle cx="98" cy="176" r="8" fill="none" stroke="#fff4c2" stroke-width="3.5"/>
<circle cx="98" cy="167" r="3.5" fill="#7a4f0e"/>
</svg>`;

/** The exit: two golden leaves with light behind them. Add the class "near" when he is close and "open" to let him through. */
export function goldenGates(label) {
  const gate = document.createElement("div");
  gate.className = "gates";
  gate.setAttribute("role", "img");
  gate.setAttribute("aria-label", label);
  gate.innerHTML = `<div class="rays" aria-hidden="true"></div>
    <div class="light" aria-hidden="true"><span>${label}</span></div>
    <div class="leaf l">${LEAF}</div><div class="leaf r">${LEAF}</div>
    <div class="crest" aria-hidden="true">★</div><div class="step" aria-hidden="true"></div>`;
  return gate;
}
