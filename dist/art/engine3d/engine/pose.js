// Where bones and arms are at a given moment. Used by the drawing engine and by the clash test, so both agree.
export const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export function multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export function local(t, [pitch, yaw, roll]) {                // translate, then turn: yaw, pitch, roll
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
  return new Float32Array([
    cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr, 0,
    -cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr, 0,
    sy * cp, -sp, cy * cp, 0,
    t[0], t[1], t[2], 1]);
}

export function boneMatrices(bones, pose) {
  const world = [], out = new Float32Array(16 * 8);
  for (let i = 0; i < 8; i++) out.set(identity(), i * 16);
  bones.forEach((b, i) => {
    const m = local(b.t, pose[b.name]);
    world[i] = b.parent < 0 ? m : multiply(world[b.parent], m);
    out.set(multiply(world[i], b.inverse), i * 16);
  });
  return out;
}

// ---- arms: a chain of equal pieces. A gesture says which way each piece points, so the arm bends and never stretches.
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const turn = (a, b, t) => {                          // from direction a toward b, evenly (t below 0 turns the other way)
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), angle = Math.acos(dot);
  if (angle < 1e-3) return b.slice();
  const s = Math.sin(angle), u = Math.sin((1 - t) * angle) / s, v = Math.sin(t * angle) / s;
  return unit(a.map((x, i) => x * u + b[i] * v));
};
export const GESTURES = ["raise", "chin", "present", "place"];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const spin = (v, axis, angle) => {                   // v turned about a unit axis
  const c = Math.cos(angle), s = Math.sin(angle), x = cross(axis, v), d = dot(axis, v) * (1 - c);
  return v.map((e, i) => e * c + x[i] * s + axis[i] * d);
};
const carry = (v, from, to) => {                     // v carried by the shortest turn that takes "from" to "to"
  const axis = cross(from, to), s = Math.hypot(...axis);
  return s < 1e-6 ? v.slice() : spin(v, axis.map((e) => e / s), Math.atan2(s, dot(from, to)));
};
const clean = (a, t) => unit(a.map((v, i) => v - t[i] * dot(a, t)));
const tangents = (dirs) => Array.from({ length: 9 }, (_, k) => (k === 0 ? dirs[0] : k === 8 ? dirs[7] : unit(dirs[k - 1].map((v, i) => v + dirs[k][i]))));
// the side vector is turned along with the arm (projecting it instead flips the hand where the arm bends sharply)
const frames = (first, tangent) => { let a = first, before = tangent[0]; return tangent.map((t) => { a = clean(carry(a, before, t), t); before = t; return a; }); };
const rolls = new WeakMap();
// How far the forearm is turned at the middle and the end of each gesture, measured from rest. Fixed numbers: no jumps.
function keyRolls(rig) {
  if (rolls.has(rig)) return rolls.get(rig);
  const rest0 = rig.rest[0], side = Math.sign(rig.shoulder[0]);
  const start = clean([rest0[1], -rest0[0], 0], rest0);
  const wrist = (dirs, roll) => {                   // the back of the wrist for a given pose and roll
    const tangent = tangents(dirs), first = spin(carry(start, rest0, dirs[0]), dirs[0], roll);
    const a = frames(first, tangent)[7];
    return { a, t: tangent[7], back: cross(a, tangent[7]) };
  };
  const toward = (dirs, want) => {                  // the roll that brings the back of the wrist closest to "want"
    const w = wrist(dirs, 0), goal = clean(want, w.t);
    return Math.atan2(dot(goal, w.a), dot(goal, w.back)) * -1;
  };
  const best = (dirs, want) => {                    // two senses of turning: keep the one that really reaches it
    const x = toward(dirs, want), goal = clean(want, wrist(dirs, 0).t);
    return dot(wrist(dirs, x).back, goal) >= dot(wrist(dirs, -x).back, goal) ? x : -x;
  };
  const rest = best(rig.rest, [side * .45, .25, -.86]);                 // resting: the back of the paw faces out and forward
  const out = { start, rest };
  for (const pose of GESTURES) {
    out[pose] = [0, 1].map((k) => {                 // gestures keep the turn they were drawn with
      const dirs = rig[pose][k], tangent = tangents(dirs), d0 = dirs[0];
      const old = frames(clean([d0[1], -d0[0], 0], d0), tangent)[7];
      let turned = best(dirs, cross(old, tangent[7])) - rest;
      return Math.atan2(Math.sin(turned), Math.cos(turned));
    });
  }
  rolls.set(rig, out);
  return out;
}

export function armChain(manifest, morph, side) {
  const rig = manifest.arms[side];
  const keys = keyRolls(rig);
  let weight = 0, half = null, end = null, raisedBy = 0, halfRoll = 0, endRoll = 0;
  for (const pose of GESTURES) {                     // several gestures at once: turn between them, piece by piece
    const x = morph[pose + side] || 0;
    if (x <= 0) continue;
    weight += x;
    half = half ? half.map((d, k) => turn(d, rig[pose][0][k], x / weight)) : rig[pose][0];
    end = end ? end.map((d, k) => turn(d, rig[pose][1][k], x / weight)) : rig[pose][1];
    halfRoll += (keys[pose][0] - halfRoll) * (x / weight); endRoll += (keys[pose][1] - endRoll) * (x / weight);
    if (pose === "raise") raisedBy = x;
  }
  const w = Math.min(1, weight), flap = (morph["flap" + side] || 0) * Math.min(1, raisedBy);
  const dirs = rig.rest.map((rest, k) => {
    let d = !end ? rest : w < .5 ? turn(rest, half[k], w * 2) : turn(half[k], end[k], w * 2 - 1);
    if (flap) d = unit(d.map((v, i) => v + (rig.wag[k][i] - rig.raise[1][k][i]) * flap));   // the wave
    const clear = (morph.neck || 0) * w;             // something round his neck: hold the paws clear of it
    if (clear) { const [out, up, ahead] = manifest.arms.clear, side_ = Math.sign(rig.shoulder[0]); d = unit([d[0] + side_ * out * clear, d[1] + up * clear, d[2] - ahead * clear]); }
    return d;
  });
  const step = manifest.arms.length / 8, spine = [rig.shoulder], tangent = [], across = [];
  for (const d of dirs) spine.push(spine[spine.length - 1].map((v, i) => v + d[i] * step));
  for (let k = 0; k <= 8; k++) tangent.push(k === 0 ? dirs[0] : k === 8 ? dirs[7] : unit(dirs[k - 1].map((v, i) => v + dirs[k][i])));
  const extra = w < .5 ? halfRoll * w * 2 : halfRoll + (endRoll - halfRoll) * (w * 2 - 1);
  let a = spin(carry(keys.start, rig.rest[0], dirs[0]), dirs[0], keys.rest + extra);
  across.push(...frames(a, tangent));
  return { weight: w, rootNormal: rig.rootNormal, spine: spine.flat(), tangent: tangent.flat(), across: across.flat(), tip: spine[8].map((v, i) => v + dirs[7][i] * .05) };
}
