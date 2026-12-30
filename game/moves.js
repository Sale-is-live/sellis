// Two things he does by himself, in both games: he dozes off when nothing happens, and he gets dizzy when you shake him.
export function liven(sellis, figure, { react, say, lines }) {
  let from = 0, way = 0, turns = [], held = false, asleep = false, nap = 0;
  const zzz = document.createElement("span");
  zzz.className = "zzz";
  zzz.setAttribute("aria-hidden", "true");
  zzz.textContent = "z z z";
  const sleep = () => {
    if (document.hidden || held) return;
    asleep = true;
    react("sleeping", 600000);
    figure.append(zzz);
  };
  const stir = () => {
    clearTimeout(nap);
    nap = setTimeout(sleep, 16000);
    if (!asleep) return;
    asleep = false;
    zzz.remove();
    react("surprised", 900);
    say(lines().woke);
  };
  for (const type of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) addEventListener(type, stir, { passive: true });
  sellis.addEventListener("pointerdown", (e) => { held = true; from = e.clientX; way = 0; turns = []; });
  sellis.addEventListener("pointermove", (e) => {
    const moved = e.clientX - from;
    if (!held || Math.abs(moved) < 14) return;
    from = e.clientX;
    const now = performance.now();
    if (way && Math.sign(moved) !== way) turns.push(now);
    way = Math.sign(moved);
    turns = turns.filter((at) => now - at < 1400);
  });
  const release = () => {
    held = false;
    if (turns.length < 4) return;
    turns = [];
    setTimeout(() => { react("dizzy", 3000); say(lines().dizzy); }, 60); // after whatever the drop itself did
  };
  sellis.addEventListener("pointerup", release);
  sellis.addEventListener("pointercancel", release);
  stir();
}
