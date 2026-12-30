/**
 * Puts the 3D SELLIS into a box that already shows today's SELLIS (the drop or the orb). Plain JavaScript on purpose: the React apps, the developer page and the marketplace use the very same file.
 *
 * Rules it keeps:
 *  - nothing is downloaded until the box is near the screen and the page has finished its own loading (the engine is a separate chunk, the model about 3 MB);
 *  - if anything fails (no WebGL, software drawing, a very weak device, a missing file, a lost context, frames too slow) the caller is told and today's SELLIS stays;
 *  - nothing is drawn while he is off screen or the tab is hidden; a visitor who asked for reduced motion gets one still picture;
 *  - the canvas never takes a tap: the button around it works exactly as before.
 * Whether a page may show him at all is decided by hosts.js, not here.
 */
import { DEFAULT_LOOK, OWN_COLOUR, PALETTES, normalizeLook } from "./look.js";

/** Where the canvas sits, as shares of the box: he stands where the drop stands (feet at 95%, about nine tenths of the box tall). The canvas is a little larger than the box so raised paws and the star are not cut. */
export const FRAME = { size: 1.1, left: -0.05, top: -0.062 };

/** The states the apps already have, as the engine's own. */
const STATES = { idle: "idle", listening: "listening", thinking: "thinking", searching: "thinking", comparing: "thinking", presenting: "success", speaking: "speaking", waiting: "idle", success: "success", notfound: "notfound", greeting: "greeting", dancing: "dancing", sleeping: "sleeping", dizzy: "dizzy", cheering: "cheering" };
export const motionState = (s) => STATES[s] ?? "idle";

/** A rough "can this device draw him comfortably": not on a data saver, a very small phone, or without a real graphics chip. */
export function deviceCanShow3d(win = typeof window === "undefined" ? undefined : window) {
  if (!win) return false;
  const nav = win.navigator;
  if (nav?.connection?.saveData) return false;
  if (typeof nav?.deviceMemory === "number" && nav.deviceMemory < 2) return false;
  if (typeof nav?.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 2) return false;
  if (!win.WebGLRenderingContext || typeof win.createImageBitmap !== "function") return false;
  try {
    const gl = win.document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true });
    if (!gl || !gl.getExtension("OES_element_index_uint")) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** A voice that is only a loudness (0..1) read from somewhere, shaped like the Web Audio analyser the engine listens to. */
export function levelVoice(level) {
  return { fftSize: 256, frequencyBinCount: 128, context: { sampleRate: 48000 }, getFloatTimeDomainData: (a) => a.fill(level()), getByteFrequencyData: (a) => a.fill(0) };
}

/** The mouth for a recorded answer played in an <audio> element: the loudness is read from the file itself, so the playback is not rerouted or changed in any way. */
export async function elementVoice(audio, blob) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const decoded = await new Offline(1, 1, 44100).decodeAudioData(await blob.arrayBuffer());
  const data = decoded.getChannelData(0);
  const step = Math.max(1, Math.floor(decoded.sampleRate * 0.02));
  const env = [];
  for (let i = 0; i < data.length; i += step) {
    let sum = 0;
    const end = Math.min(data.length, i + step);
    for (let j = i; j < end; j++) sum += data[j] * data[j];
    env.push(Math.sqrt(sum / (end - i)));
  }
  return levelVoice(() => (audio.paused || audio.ended ? 0 : env[Math.floor(audio.currentTime / 0.02)] || 0));
}

/** After the page has loaded and is idle: the character never competes with the first paint. */
function whenIdle(run) {
  const idle = () => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(run, { timeout: 2500 }) : window.setTimeout(run, 250));
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
}

/**
 * host: an element of the box's size with position set (relative/absolute/fixed). Returns { set(patch), destroy() }.
 * options: follow (his eyes follow the pointer while he is idle), base (folder of the model files), look, state, turn (a slight turn toward the middle of the screen), voice (an analyser), reducedMotion, still, onReady, onFail.
 * set({ gazeAt: { x, y } }) makes him look at a point of the window while he is idle; set({ gazeAt: null }) gives his eyes back.
 */
export function attachSellis(host, options = {}) {
  const want = { state: "idle", turn: 0, voice: null, look: DEFAULT_LOOK, reducedMotion: undefined, ...options };
  want.look = normalizeLook(want.look);
  let dead = false, avatar = null, motion = null, canvas = null, raf = 0, last = 0, visible = false, started = false, ready = false;
  let io = null, resize = null, media = null, worn = [], state = null, voice = null, times = [], frames = 0;

  const still = () => want.still || (want.reducedMotion ?? !!media?.matches);

  function fail(reason) {
    if (dead) return;
    destroy();
    want.onFail?.(reason);
  }

  // a colour chosen for one thing (look.tint) wins over the colour that goes with his own
  const paint = (key) => avatar.dye(key, want.look.tint?.[key] ?? (OWN_COLOUR.includes(key) ? null : PALETTES[want.look.colour]));

  function dress(first) {
    const items = want.look.items.filter((key) => avatar.manifest.accessories[key]);
    for (const key of worn) {
      if (items.includes(key)) continue;
      motion.conceal(key);
      avatar.wear(key, false);
    }
    avatar.setColour(want.look.colour, first || still()); // at the start he is that colour from the first picture; a change on the panel fades in
    for (const key of items) {
      paint(key);
      if (worn.includes(key)) continue;
      const item = avatar.manifest.accessories[key];
      if (first || still()) avatar.wear(key, true);
      else if (item.stand || avatar.garment(key)) motion.reveal(key);
      else motion.present(key);
    }
    worn = items;
  }

  /** One finished picture, without movement: the springs are run to their rest first. */
  function drawStill() {
    if (!avatar || dead) return;
    Object.assign(motion.settings, { alive: false, moveHead: false, talking: false });
    motion.hear(null);
    motion.setState("idle");
    avatar.setColour(want.look.colour, true);
    for (let i = 0; i < 45; i++) motion.step(1 / 30);
    avatar.state.morph.blink = 0;
    for (let i = 0; i < 30; i++) avatar.draw();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (last && now - last < 30) return; // about 30 pictures a second are enough, and easier on a battery
    const dt = last ? (now - last) / 1000 : 1 / 30;
    last = now;
    const t0 = performance.now();
    if (want.gazeAt) aim(want.gazeAt.x, want.gazeAt.y);
    motion.step(dt);
    avatar.draw();
    // a device that cannot keep up gets today's SELLIS back (the first frames compile the drawing programs and are not counted)
    if (++frames > 6 && times.length < 40) {
      times.push(performance.now() - t0);
      if (times.length === 40 && [...times].sort((a, b) => a - b)[20] > 45) fail("slow");
    }
  }

  function run() {
    const on = ready && !dead && visible && !document.hidden && !still();
    if (on && !raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!on && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function apply() {
    if (!ready || dead) return;
    avatar.state.turn = want.turn;
    if (still()) return drawStill();
    Object.assign(motion.settings, { alive: true, moveHead: true });
    if (voice !== want.voice) motion.hear((voice = want.voice));
    const next = motionState(want.state);
    if (next !== state) motion.setState((state = next));
  }

  async function load() {
    if (dead) return;
    try {
      const [{ createAvatar }, { createMotion }] = await Promise.all([import("./engine/avatar.js"), import("./engine/motion.js")]);
      if (dead) return;
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      canvas.setAttribute("data-sellis-3d", "");
      canvas.style.cssText = `position:absolute;left:${FRAME.left * 100}%;top:${FRAME.top * 100}%;width:${FRAME.size * 100}%;height:${FRAME.size * 100}%;max-width:none;pointer-events:none;opacity:0;transition:opacity .25s`;
      host.appendChild(canvas);
      avatar = await createAvatar(canvas, new URL(want.base ?? "/sellis-3d/", window.location.href));
      if (dead) return release();
      canvas.addEventListener("webglcontextlost", () => fail("lost"));
      motion = createMotion(avatar);
      avatar.setColour(want.look.colour, true);
      const asked = want.look.items.filter((key) => avatar.manifest.accessories[key]);
      await Promise.all(asked.map((key) => avatar.load(key).catch(() => undefined)));
      if (dead) return release();
      dress(true);
      ready = true;
      apply();
      if (!still()) {
        motion.step(1 / 30);
        avatar.draw();
      }
      if (typeof ResizeObserver !== "undefined") {
        resize = new ResizeObserver(() => ready && avatar && avatar.draw());
        resize.observe(canvas);
      }
      canvas.style.opacity = "1";
      run();
      want.onReady?.();
    } catch (e) {
      if (dead) return release();
      console.warn("sellis 3d:", e);
      fail("error");
    }
  }

  function release() {
    if (!canvas) return;
    const gl = canvas.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
    canvas = null;
  }

  function start() {
    if (started || dead) return;
    started = true;
    whenIdle(load);
  }

  const within = (v) => Math.max(-1, Math.min(1, v));
  function aim(x, y) {
    const r = canvas.getBoundingClientRect();
    if (r.width) motion.follow(within((x - r.left - r.width / 2) / 220), within((r.top + r.height * 0.4 - y) / 220));
  }
  const onPointer = (e) => {
    if (!ready || dead || !canvas || !raf || want.gazeAt) return;
    aim(e.clientX, e.clientY);
  };

  const onVisibility = () => run();
  const onMotion = () => {
    apply();
    run();
  };

  function destroy() {
    if (dead) return;
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    io?.disconnect();
    resize?.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    media?.removeEventListener?.("change", onMotion);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("pointerdown", onPointer);
    motion?.deafen();
    release();
  }

  if (!deviceCanShow3d()) {
    dead = true;
    queueMicrotask(() => want.onFail?.("device"));
    return { set() {}, destroy() {} };
  }
  media = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  media?.addEventListener?.("change", onMotion);
  document.addEventListener("visibilitychange", onVisibility);
  if (want.follow) {
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
  }
  if (typeof IntersectionObserver === "undefined") {
    visible = true;
    start();
  } else {
    io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) start();
      run();
    });
    io.observe(host);
  }

  return {
    set(patch) {
      if (dead) return;
      const before = want.look;
      Object.assign(want, patch);
      want.look = patch.look ? normalizeLook(patch.look) : before;
      if (ready && want.look !== before && JSON.stringify(want.look) !== JSON.stringify(before)) dress(false);
      apply();
      run();
    },
    destroy,
  };
}
