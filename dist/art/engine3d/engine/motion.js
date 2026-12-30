// How Sellis moves: breathing, blinking, gestures, moods, a springy curl, a mouth that follows a voice.
// Works only on an avatar's state, so it is independent of drawing and of any website.
function spring(stiffness, damping) {
  let x = 0, v = 0;
  const run = (target, dt) => { v += ((target - x) * stiffness - v * damping) * dt; x += v * dt; return x; };
  run.kick = (speed) => { v += speed; };
  return run;
}

// The same states a chat or voice assistant goes through. arms: how far into each gesture; head: [pitch, yaw, roll].
export const STATES = {
  idle:      { arms: {}, head: [0, 0, 0], brows: [0, 0], smile: .16, gaze: null },
  dancing:   { arms: {}, head: [0, 0, 0], brows: [.7, 0], smile: .9, mouth: .3, gaze: [0, 0], dance: true, lasts: 5 },
  sleeping:  { arms: {}, head: [.17, 0, .17], brows: [0, .1], smile: .22, gaze: [0, -.6], asleep: true, lasts: 600 },
  dizzy:     { arms: { presentR: .7, presentL: .7 }, head: [0, 0, 0], brows: [.5, .5], smile: 0, mouth: .45, round: 1, gaze: [0, 0], dizzy: true, lasts: 3 },
  cheering:  { arms: { presentR: 1, presentL: 1 }, head: [-.1, 0, 0], brows: [.8, 0], smile: .9, mouth: .6, gaze: [0, 0], clap: true, lasts: 2.4 },
  greeting:  { arms: { raiseR: 1 }, head: [-.02, 0, .12], brows: [.6, 0], smile: .6, mouth: .5, gaze: [0, 0], wave: true, lasts: 3.2 },
  listening: { arms: {}, head: [.05, .10, .15], brows: [.15, .25], smile: .22, gaze: [0, 0] },
  thinking:  { arms: { chinR: 1 }, head: [-.10, -.22, .12], brows: [.45, .15], smile: .12, gaze: [.8, .8] },
  speaking:  { arms: { presentR: 1 }, head: [0, 0, -.05], brows: [.15, 0], smile: .25, gaze: [0, 0], gestures: true },
  surprised: { arms: { chinR: 1, chinL: 1 }, head: [-.12, 0, .09], brows: [1, 0], smile: 0, mouth: .62, round: 1, gaze: [0, .12], staring: 2.0, lasts: 2.8 },
  success:   { arms: { presentR: 1, presentL: 1 }, head: [-.08, 0, 0], brows: [.8, 0], smile: .9, mouth: .65, gaze: [0, 0], lasts: 2.4 },
  notfound:  { arms: { presentR: .85, presentL: .85 }, head: [-.02, 0, -.14], brows: [1, 0], smile: 0, mouth: .95, round: 1, gaze: [0, .25], staring: 2.4, lasts: 3.4 },
};
const ARMS = ["raiseR", "raiseL", "chinR", "chinL", "presentR", "presentL", "placeR", "placeL"];

export function createMotion(avatar) {
  const s = avatar.state;
  const want = { headYaw: 0, headPitch: 0, headRoll: 0, gazeX: 0, gazeY: 0, mouth: 0 };
  const yaw = spring(70, 13), pitch = spring(70, 13), roll = spring(55, 11);
  const curlSide = spring(120, 9), curlNod = spring(120, 9), tipSide = spring(90, 8), bounce = spring(190, 10);
  const gx = spring(220, 28), gy = spring(220, 28), mouth = spring(600, 40), lit = spring(170, 15);
  const arm = Object.fromEntries(ARMS.map((n) => [n, spring(48, 12)]));
  const settings = { alive: true, moveHead: true, talking: false, heart: false, star: true };
  let state = "idle", since = 0, tapAt = -1, warmth = 0, time = 0, nextBlink = 1.6, blinkAt = -1, again = false, nextLook = 2.4;
  let last = { yaw: 0, pitch: 0, turn: 0, squash: 0 }, show = null;
  let seen = null;                                       // where the visitor's pointer was last: { x, y, at }, x and y from -1 to 1
  const follow = (x, y) => { seen = x === null ? null : { x, y, at: time }; };

  const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  function blink(twice = false) { blinkAt = time; again = twice; }
  let hops = [];                                         // jumps still to come: [when, how long, how high]
  function hop(high = .06, long = .42, delay = 0) { hops.push([time + delay, long, high]); }
  function jumpStep() {
    let up = 0;
    hops = hops.filter(([at, long, high]) => {
      const u = (time - at) / long;
      if (u >= 1) { boing(Math.min(.7, high * 9)); return false; }          // he lands softly, with a little squash
      if (u > 0) up = Math.max(up, high * 4 * u * (1 - u));
      return true;
    });
    s.hop = up;
  }
  function boing(strength = 1) { bounce.kick(-.55 * strength); curlSide.kick(.8 * strength); curlNod.kick(.5 * strength); }
  function setState(name) {
    if (!STATES[name]) return;
    state = name; since = time;
    hops = [];
    if (name === "greeting") boing(1);
    if (name === "success") { boing(.7); hop(.075, .42, .95); hop(.055, .38, 1.45); hop(.040, .34, 1.90); }   // the star first, then he jumps for joy
    if (name === "surprised") hop(.05, .34);
    if (name === "dancing") for (let i = 0; i < 7; i++) hop(.038, .36, .25 + i * .66);
    if (name === "cheering") { boing(.7); hop(.06, .36, .1); hop(.045, .34, .6); hop(.035, .32, 1.1); }
    if (name === "dizzy") boing(1);
    if (name === "notfound" || name === "listening") boing(.35);
    blink();
  }
  const wave = () => setState("greeting");
  function tap() { tapAt = time; boing(.5); }

  // He conjures things, like a magician: paws open, our star flies out, flashes, and the thing is there. What he can
  // wear appears on him. Everything else turns once in the air, comes down beside him and stays.
  let magics = [];
  const coming = new Map();                               // things asked for that have not arrived yet: name -> when to begin
  function arrive(name, when, then) {
    if (!avatar.ready || avatar.ready(name)) return false;
    coming.set(name, when);
    avatar.load(name).then(() => { const at = coming.get(name); if (at === undefined) return; coming.delete(name); then(at); }, (e) => { coming.delete(name); console.warn(e); });
    return true;
  }
  const BURST = .9, LANDING = 2.2;
  function reveal(name, delay = 0) {
    if (!avatar.item(name)) return;
    conceal(name);
    avatar.wear(name, false);
    if (arrive(name, time + delay, (at) => reveal(name, Math.max(0, at - time)))) return;
    const spot = avatar.airSpot(name);
    magics.push({ name, at: time + delay, cloth: avatar.garment(name), spot, dir: spot.side === "R" ? 1 : -1, shown: false });
    if (state !== "idle") { state = "idle"; since = time; }
    boing(.5); blink();
  }
  function conceal(name) {                                // stop a spell that is under way (all of them when no name)
    if (name) coming.delete(name); else coming.clear();
    for (const x of magics) if (!name || x.name === name) { avatar.air(x.name, null); if (!x.shown) avatar.wear(x.name, false); }
    magics = magics.filter((x) => name && x.name !== name);
  }
  function magicStep() {
    const stars = [];
    const home = avatar.starHome(), wait = avatar.manifest.accessories?.spark?.wait || [0, 0, 0];
    for (const x of magics) {
      const t = time - x.at;
      if (t < 0) continue;
      const after = t - BURST, to = x.cloth ? [x.dir * .31, -.17, -.24] : x.spot.at;
      // the star: appears over him, swoops to the spot and flashes once
      if (after < .4) {
        const from = [home[0] + x.dir * Math.abs(wait[0]), home[1] + wait[1], home[2] + wait[2]];
        const u = ease((t - .18) / (BURST - .18));
        const at = from.map((v, i) => v + (to[i] - v) * u + [x.cloth ? x.dir * .15 : 0, .10, -.08][i] * Math.sin(Math.PI * u));
        const size = after < 0 ? ease(t / .22) : (1 + 1.1 * Math.sin(Math.PI * Math.min(1, after / .4))) * (1 - ease((after - .12) / .28));
        stars.push({ at, size, turn: t * 8, warm: 0 });
      }
      if (after > 0 && after < .95) {                        // little stars burst out round it
        const k = after / .95, out = .05 + .19 * (1 - (1 - k) ** 3);
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + .4;
          stars.push({ at: [to[0] + Math.cos(a) * out, to[1] + Math.sin(a) * out, to[2] - .02], size: .48 * (1 - k), turn: a + k * 4, warm: 0 });
        }
      }
      if (x.cloth) {
        if (!x.shown && after > 0) { x.shown = true; avatar.wear(x.name, true); boing(.8); }
        if (after > 1.0) x.done = true;
        continue;
      }
      if (after < -.05) continue;
      if (!x.shown) { x.shown = true; avatar.wear(x.name, true); }
      const grow = after <= 0 ? 0 : 1 - Math.exp(-6 * after) * Math.cos(9 * after);
      const spin = Math.PI * 2 * (1 - (1 - Math.min(1, Math.max(0, after) / 1.1)) ** 3);        // once round, and stops facing you
      const land = ease((t - LANDING) / .75);
      avatar.air(x.name, { grow, turn: spin, bob: (.014 * Math.sin(time * 1.9) + .13 * (1 - ease(after / 1.0))) * (1 - land), land });
      if (t >= LANDING + .8) { avatar.air(x.name, null); x.done = true; boing(.3); }
    }
    magics = magics.filter((x) => !x.done);
    s.sparkles = stars;
  }

  // Put a thing on: it lands on him with a soft pop, then he shows it off with both paws. Nothing small floats about.
  function present(name) {
    if (!avatar.item(name)) return;
    if (arrive(name, time, () => present(name))) return;
    avatar.wear(name, false); avatar.wear(name, true);
    const stand = avatar.manifest.accessories?.[name]?.stand;
    show = { name, at: time, carried: !!stand?.carried, stands: !!stand };
    if (show.carried) avatar.carry(name, 0);
    state = "idle"; boing(1); blink(true);
    presentStep();
  }
  function presentStep() {
    const t = time - show.at, settle = Math.exp(-7 * t) * Math.cos(13 * t);
    if (show.carried) {                                  // in the paw for a moment, then down to the floor
      avatar.carry(show.name, ease((t - .75) / .8));
      if (t > 2.6) show = null;
      return;
    }
    avatar.fly(show.name, t < .6 ? [0, .05 * Math.max(0, 1 - t / .22), 0] : null, 1 + .14 * settle);
    if (t > 3) show = null;
  }

  // any audio can drive the mouth: give hear() a Web Audio AnalyserNode (a voice being played, a microphone...)
  let ear = null, mic = null;
  function hear(analyser) {
    ear = analyser ? { analyser, wave: new Float32Array(analyser.fftSize), bands: new Uint8Array(analyser.frequencyBinCount), floor: .006, loud: .06 } : null;
  }
  async function listen() {
    const context = new (self.AudioContext || self.webkitAudioContext)();
    const resumed = context.resume();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    await resumed;
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024; analyser.smoothingTimeConstant = .5;
    context.createMediaStreamSource(stream).connect(analyser);
    mic = { context, stream };
    hear(analyser);
  }
  function deafen() {
    if (mic) { mic.stream.getTracks().forEach((t) => t.stop()); mic.context.close(); mic = null; }
    hear(null);
  }
  function voice(dt) {                                  // how open, how round, how wide
    ear.analyser.getFloatTimeDomainData(ear.wave);
    let sum = 0;
    for (const v of ear.wave) sum += v * v;
    const level = Math.sqrt(sum / ear.wave.length);
    ear.loud = Math.max(.04, ear.loud * (1 - dt * .4), level);      // adapts to a quiet or a loud speaker
    const open = Math.pow(Math.max(0, Math.min(1, (level - ear.floor) / (ear.loud * .75))), .7);
    ear.analyser.getByteFrequencyData(ear.bands);
    const hz = (ear.analyser.context?.sampleRate || 48000) / ear.analyser.fftSize;
    const band = (from, to) => { let e = 0; for (let i = Math.floor(from / hz); i < to / hz; i++) e += ear.bands[i] ** 2; return e / Math.max(1, (to - from) / hz); };
    const low = band(150, 600), mid = band(900, 1600), high = band(1900, 3400), all = low + mid + high || 1;
    return { open, round: Math.max(0, Math.min(1, (low / all - .55) * 3)), wide: Math.max(0, Math.min(1, (high / all - .22) * 4)) };
  }

  function step(dt) {
    if (!(dt > 0)) return;                              // a first frame can report no time passed: dividing by it would lose the curl
    dt = Math.min(dt, 1 / 30);
    time += dt;
    let mood = STATES[state];
    if (mood.lasts && time - since > mood.lasts) { state = "idle"; since = time; mood = STATES[state]; }
    const t = time - since;
    if (show) presentStep();
    const spell = magics.find((x) => time >= x.at);                 // a spell under way
    const casting = spell ? time - spell.at : -1;
    const showing = show ? time - show.at : -1;

    // arms
    const goal = { ...mood.arms };
    if (mood.gestures && t % 6.4 > 4.2) { delete goal.presentR; goal.chinR = 1; }          // while talking the gesture changes
    if (showing >= 0 && show.carried) {                  // take it, then put it down
      if (showing < .75) goal.presentR = 1;
      else if (showing < 1.75) { delete goal.presentR; goal.placeR = 1; }
    } else if (showing > .7 && showing < 2.3) {
      if (show.stands) goal.presentL = .9;               // "look what I have here"
      else { goal.presentR = .8; goal.presentL = .8; }   // "look at me!"
    }
    if (casting >= 0 && casting < LANDING) {             // both paws open wide; as he folds them the things come down
      for (const n of Object.keys(goal)) delete goal[n];
      goal.presentR = 1; goal.presentL = 1;
    } else if (casting >= LANDING && casting < LANDING + .9) for (const n of Object.keys(goal)) delete goal[n];
    if (mood.dance) { const left = Math.sin(t * 4.6) > 0; goal.raiseR = left ? 0 : 1; goal.raiseL = left ? 1 : 0; }   // one paw, then the other
    const set = {};
    for (const n of ARMS) set[n] = Math.max(0, arm[n](goal[n] || 0, dt));
    for (const side of "RL") {                                                             // one arm is never in two places
      const names = ARMS.filter((n) => n.endsWith(side)), total = names.reduce((a, n) => a + set[n], 0);
      for (const n of names) s.morph[n] = total > 1.04 ? set[n] * 1.04 / total : set[n];
    }
    const beside = mood.wave ? ease(t / .6) * ease((mood.lasts - t) / .5) : 0;
    s.morph.flapR = beside * Math.sin(t * 10.5) * .85;
    if (mood.gestures) { s.morph.presentR *= 1 + .06 * Math.sin(time * 5.2); }
    if (mood.clap) { const clap = .6 + .4 * Math.sin(t * 15); s.morph.presentR *= clap; s.morph.presentL *= clap; }

    // with something round his neck the paws are held clear of it
    const onNeck = Object.entries(avatar.manifest.accessories || {}).some(([n, i]) => i.where === "neck" && avatar.item(n)?.on) ? 1 : 0;
    s.morph.neck = (s.morph.neck || 0) + (onNeck - (s.morph.neck || 0)) * Math.min(1, dt * 6);

    // mouth
    let open = want.mouth || mood.mouth || 0;
    const heard = ear ? voice(dt) : null;
    const chatter = settings.talking || (mood.gestures && !ear);
    if (heard && heard.open > .02) open = heard.open;
    else if (chatter) open = Math.max(0, Math.sin(time * 11.5)) * (.45 + .55 * Math.abs(Math.sin(time * 2.9))) * (Math.sin(time * 1.7) > -.75 ? 1 : 0);
    if (mood.mouth && !chatter) open = mood.mouth * ease(t / .35);
    const m = Math.max(0, Math.min(1, mouth(open, dt)));
    const speaking = chatter || (heard && m > .08);

    // head: the mood's pose, a slow sway, a nod with the voice, a look at the thing he holds
    const proud = showing >= 0 && showing < 2.4 ? ease(showing / .4) * ease((2.4 - showing) / .4) : 0;
    let [tp, ty, tr] = mood.head;
    const weigh = state === "thinking" ? Math.tanh(Math.sin(t * 1.25) * 3) : 0;
    if (state === "thinking") { ty = -.21 * weigh; tr = .15 * weigh; tp = -.10 - .03 * Math.abs(weigh); }
    ty += want.headYaw; tp += want.headPitch + (speaking ? m * .07 : 0); tr += want.headRoll + .07 * proud;
    if (settings.alive && settings.moveHead) {
      const calm = state === "idle" ? 1 : .35;
      ty += calm * (.13 * Math.sin(time * .9) + .04 * Math.sin(time * 2.1));
      tp += calm * .045 * Math.sin(time * 1.3 + 1);
      tr += calm * .06 * Math.sin(time * .7 + 2);
    }
    const watching = casting >= 0 && casting < 3.1 && !spell.cloth ? ease(casting / .45) * ease((3.1 - casting) / .6) : 0;
    ty += watching ? -spell.dir * .24 * watching : 0; tp -= .04 * watching;
    const following = state === "idle" && !!seen && time - seen.at < 4 && casting < 0 && showing < 0;   // only when he has nothing else to do
    if (following && settings.moveHead) { ty += seen.x * .22; tp -= seen.y * .10; }
    if (mood.dance) { tr += .2 * Math.sin(t * 4.6); ty += .18 * Math.sin(t * 2.3); }
    if (mood.dizzy) { const fade = ease((mood.lasts - t) / 1); ty += .24 * Math.sin(t * 7) * fade; tp += .13 * Math.cos(t * 7) * fade; tr += .17 * Math.sin(t * 3.5) * fade; }
    const hy = yaw(ty, dt), hp = pitch(tp, dt), hr = roll(tr, dt);
    s.pose.head = [hp, hy, hr];

    // breathing and bouncing
    s.breath = settings.alive ? Math.sin(time * (speaking ? 2.6 : mood.asleep ? 1.1 : 1.9)) : 0;
    jumpStep();
    s.squash = bounce(0, dt) + (speaking ? m * .006 : 0);

    // the curl is soft: it lags behind every turn and bounce, then settles
    const vy = (hy - last.yaw) / dt, vp = (hp - last.pitch) / dt, vt = (s.turn - last.turn) / dt, vs = (s.squash - last.squash) / dt;
    last = { yaw: hy, pitch: hp, turn: s.turn, squash: s.squash };
    const sway = settings.alive ? .05 * Math.sin(time * 2.4) + (speaking ? .06 * m : 0) : 0;
    const within = (v, most) => Math.max(-most, Math.min(most, v));            // a soft curl sways, it does not flap
    const c1 = curlSide(within(-vy * .08 - vt * .012, .06) + sway * .6, dt), n1 = curlNod(within(-vp * .10 + vs * .10, .05), dt), c2 = tipSide(c1 * 1.3, dt);
    s.pose.curl1 = [0, 0, 0];                              // the root of the curl stays with the head
    s.pose.curl2 = [within(n1, .07), 0, within(c2, .10)];
    s.pose.armR = [0, 0, 0]; s.pose.armL = [0, 0, 0];

    // little feet: they kick in turn
    const k = tapAt < 0 ? -1 : (time - tapAt) / 2.0;
    const busy = k < 0 || k > 1 ? 0 : Math.min(ease(k / .15), ease((1 - k) / .15));
    const stepR = busy * Math.max(0, Math.sin((time - tapAt) * 9)), stepL = busy * Math.max(0, -Math.sin((time - tapAt) * 9));
    s.pose.legR = [-stepR * .34, 0, -stepR * .16];
    s.pose.legL = [-stepL * .34, 0, stepL * .16];

    // blinking: irregular, sometimes twice
    if (settings.alive && time > nextBlink) { blink(Math.random() < .22); nextBlink = time + 2.0 + Math.random() * 3.4; }
    let b = blinkAt < 0 ? 9 : time - blinkAt;
    if (again && b > .34) { b -= .34; if (b > .3) again = false; }
    s.morph.blink = b < .09 ? b / .09 : b < .13 ? 1 : b < .30 ? 1 - (b - .13) / .17 : 0;
    if (mood.staring && t < mood.staring) s.morph.blink = 0;          // surprised: eyes wide open
    if (mood.asleep) s.morph.blink = ease(t / .9);                     // eyes close slowly and stay closed

    // eyes
    let look = mood.gaze;
    if (state === "thinking") look = [.85 * weigh, .75];
    if (look === "search") look = [Math.sin(t * 2.6), .5 + .3 * Math.sin(t * 1.7)];
    if (mood.dizzy && t < mood.lasts - .7) look = [Math.cos(t * 9), Math.sin(t * 9)];   // his eyes go round
    if (proud > .2) look = [0, 0];
    if (watching > .2) look = [-spell.dir * .9, .1];
    if (!look) {
      if (settings.alive && time > nextLook) {
        want.gazeX = Math.random() < .5 ? 0 : (Math.random() - .5) * 1.6;
        want.gazeY = Math.random() < .7 ? 0 : (Math.random() - .5) * 1.2;
        nextLook = time + 1.4 + Math.random() * 2.6;
      }
      look = following ? [seen.x, seen.y] : [want.gazeX, want.gazeY];
    }
    const x = gx(look[0], dt), y = gy(look[1], dt);
    s.morph.lookRight = Math.max(0, x); s.morph.lookLeft = Math.max(0, -x);
    s.morph.lookUp = Math.max(0, y); s.morph.lookDown = Math.max(0, -y);

    // face
    const happy = Math.max(proud, casting >= 0 && casting < 3.6 ? ease((casting - .7) / .3) * ease((3.6 - casting) / .5) : 0);
    const round = heard && heard.open > .02 ? heard.round : chatter ? Math.max(0, Math.sin(time * 4.3)) * .6 : mood.round || 0;
    const wide = heard && heard.open > .02 ? heard.wide * (1 - round) : 0;
    s.morph.aa = m * Math.max(0, 1 - round - wide); s.morph.oh = m * round; s.morph.ee = m * wide;
    const soften = Math.min(1, dt * 7);
    const brows = [mood.brows[0] + (speaking ? m * .35 : 0) + happy * .6, mood.brows[1]];
    s.morph.browUp += (Math.min(1, brows[0]) - s.morph.browUp) * soften;
    s.morph.browSad += (brows[1] - s.morph.browSad) * soften;
    s.morph.smile += ((speaking ? 0 : Math.max(mood.smile + .08 * s.breath, happy * .8)) - s.morph.smile) * soften;

    // the heart fades in and out softly and beats twice, rests, beats again
    warmth += ((settings.heart ? 1 : 0) - warmth) * Math.min(1, dt * 4);
    const beat = (at) => Math.exp(-(((time % 1.4) - at) ** 2) / .008);
    s.heart = warmth * (.64 + .36 * Math.min(1, beat(.2) + .75 * beat(.48)));

    // the star: waits by his head while he thinks; when he has found something it bounces off the crown, pam, pam
    const found = state === "success", T = time - since;
    const wait = avatar.manifest.accessories?.spark?.wait || [0, 0, 0];
    const gone = found ? 1 - ease((T - 1.0) / .35) : 1;
    const shining = settings.star && (state === "thinking" || found);
    s.spark = shining ? Math.max(0, lit(1, dt)) * gone : Math.max(0, lit(0, dt));
    s.sparkWarm = 0;
    s.sparkGlow = found ? .50 + .35 * Math.max(0, 1 - Math.abs(T - .34) / .25) : .40 + .10 * Math.sin(time * 2.3);
    s.sparkTime = time;
    if (state === "thinking") {                            // floats by his head like something alive
      s.sparkShift = [wait[0] + .020 * Math.sin(time * 1.7), wait[1] + .022 * Math.sin(time * 3.4) * .7 + .008 * Math.sin(time * 1.1), wait[2]];
      s.sparkTurn = (s.sparkTurn + dt * (1.1 + .8 * Math.sin(time * 1.3))) % (Math.PI * 2);
      s.spark *= 1 + .07 * Math.sin(time * 4.1);
    } else if (found) {                                    // swoops in, touches the crown twice and springs away
      const fall = Math.min(1, T / .34), hop = (from, long, high) => { const u = (T - from) / long; return u > 0 && u < 1 ? high * 4 * u * (1 - u) : 0; };
      const off = ease((T - .74) / .6);
      s.sparkShift = [wait[0] * (1 - ease(T / .34)) + wait[0] * .55 * off, wait[1] * (1 - fall * fall) + hop(.34, .40, .105) + wait[1] * .9 * off + s.hop, wait[2] * (1 - ease(T / .3))];
      s.sparkTurn = (s.sparkTurn + dt * 5) % (Math.PI * 2);
      for (const at of [.34, .74]) if (settings.star && T >= at && T - dt < at) boing(at < .5 ? .45 : .25);
    }

    if (magics.length) magicStep(); else s.sparkles = [];

    const tint = avatar.manifest.colours[s.colour];
    s.tint = s.tint.map((v, i) => v + (tint[i] - v) * Math.min(1, dt * 7));
  }

  return { want, settings, step, follow, blink, boing, hop, wave, tap, reveal, conceal, revealed: () => magics[0]?.name, present, setState, state: () => state, hear, listen, deafen, listening: () => !!mic, setMouth: (v) => { want.mouth = v; } };
}
