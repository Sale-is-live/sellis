// Sellis Avatar Engine: draws a rigged glTF avatar with WebGL. No libraries, no dependency on any website or service.
// The model, its materials, bones, shapes and accessories live in assets/; this file only shows and moves them.

import { readOwnModel } from "./own.js";
import { armChain, boneMatrices, GESTURES } from "./pose.js";

const MARK_SIDE = -1, MARK_AT = [-.130, -.222];          // our mark on the outer side of one paw: raised arm, resting arm

const VS = `attribute vec3 p, n, c; attribute vec2 uv; attribute vec4 joints, weights;
uniform mat4 bones[8]; uniform mat3 view; uniform vec3 centre; uniform float scale, grow, breath, squash, floorY, hop;
uniform vec4 fly; uniform vec3 pivotAt; uniform mat3 lay;
uniform float bent, armLength; uniform vec3 spine[9], tangent[9], across[9], rootNormal;
varying vec3 vn, vc, vo, vw, vex, vey; varying vec2 vuv, vq; varying float vfront;
void main(){
  mat4 m = bones[int(joints.x)] * weights.x + bones[int(joints.y)] * weights.y + bones[int(joints.z)] * weights.z + bones[int(joints.w)] * weights.w;
  vec3 at = p, facing = n;
  vec3 along = vec3(0., 1., 0.), over = vec3(1., 0., 0.);        // the two directions a mark is drawn in
  if (bent > .5) {                                                                  // an arm is stored straight and bent along its chain
    float s = clamp(p.x / armLength, 0., 1.) * 8.;
    int k = int(min(floor(s), 7.));
    float f = s - float(k);
    vec3 t = normalize(mix(tangent[k], tangent[k + 1], f));
    vec3 a = mix(across[k], across[k + 1], f); a = normalize(a - t * dot(a, t));
    vec3 d = cross(a, t);
    float beyond = p.x < 0. ? p.x : max(p.x - armLength, 0.);
    at = mix(spine[k], spine[k + 1], f) + t * beyond + a * p.y + d * p.z;
    facing = normalize(mix(rootNormal, t * n.x + a * n.y + d * n.z, smoothstep(.0, .55, uv.x)));
    along = t; over = a;
  }
  mat3 turned = view * lay * mat3(m[0].xyz, m[1].xyz, m[2].xyz);
  vex = turned * along; vey = turned * over;
  vec3 rest = at + facing * grow;
  float belly = exp(-pow((at.y + .22) / .15, 2.));                                  // breathing: the chest fills, the head rides up
  rest.xz += (at.xz - vec2(0., -.045)) * breath * belly * .022;
  rest.y += breath * smoothstep(-.32, -.08, at.y) * .007;
  vec3 pos = (m * vec4(rest, 1.)).xyz;
  pos = pivotAt + lay * (pos - pivotAt) * fly.w + fly.xyz;
  pos.y = floorY + (pos.y - floorY) * (1. + squash);                                // a soft bounce keeps its volume
  pos.xz *= 1. - squash * .5;
  pos.y += hop;                                                                      // a jump: all of him, and what he wears
  vw = pos;
  vec3 q = view * (pos - centre) * scale;
  vfront = -(mat3(m[0].xyz, m[1].xyz, m[2].xyz) * facing).z;
  vn = view * (lay * (mat3(m[0].xyz, m[1].xyz, m[2].xyz) * facing)); vc = c; vuv = uv; vo = p;
  float w = 1. - q.z * .12;
  vq = q.xy;
  gl_Position = vec4(q.x, q.y, -q.z * .6 * w, w);
}`;

const FS = `precision highp float;
uniform vec4 mark, magic; uniform vec3 starAt;
uniform sampler2D tex; uniform sampler2D detailMap, innerMap, bareMap, ownPrint; uniform float printKind; uniform float hasDetail; uniform vec2 sheet, armsDown; uniform vec3 project, neckCurve; uniform vec4 imageFit;
uniform float metal; uniform vec2 foldNeck; uniform vec3 foldCurve; uniform float fade, role, useTex, tintable, alpha, heart, heartSize, cool, limb, section, plain, wool; uniform vec4 paw0, paw1; uniform vec3 tint, skinRef, heartAt, dye; uniform vec4 factor, vestNeck; uniform vec2 vestHem; uniform float sleeve, style, legHem;
varying vec3 vn, vc, vo, vw, vex, vey; varying vec2 vuv, vq; varying float vfront;
float pawShade(vec4 paw){                                  // the soft shadow a raised hand throws on what is behind it
  vec2 d = vw.xy - paw.xy - vec2(-.014, -.022);
  return paw.w * exp(-dot(d, d) / .0042) * smoothstep(paw.z, paw.z + .05, vw.z)          // just behind the hand,
    * (1. - smoothstep(.09, .17, vw.z - paw.z)) * smoothstep(-.1, .35, vfront);              // never through him onto his back
}
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float heartShape(vec2 p){                              // distance to a heart outline, negative inside
  p.x = abs(p.x);
  if (p.y + p.x > 1.) return length(p - vec2(.25, .75)) - .3536;
  vec2 a = p - vec2(0., 1.), b = p - .5 * max(p.x + p.y, 0.);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
}
float neckline(vec3 p){                                  // the crease between head and body: low in front, high at the back
  float th = atan(p.x - vestNeck.x, vestNeck.y - p.z);
  return neckCurve.x + neckCurve.y * cos(th) + neckCurve.z * cos(2. * th);
}
float creaseY(vec3 p){                                 // where that fold runs, round him
  float th = atan(p.x - foldNeck.x, foldNeck.y - p.z);
  return foldCurve.x + foldCurve.y * cos(th) + foldCurve.z * cos(2. * th);
}
float inVest(vec3 p){                                  // how far inside the vest a point of his torso is; below zero: bare
  float front = 1. - smoothstep(vestNeck.y - .04, vestNeck.y + .04, p.z);
  float dx = (p.x - vestNeck.x) / .085;
  float collar = neckline(p) - vestNeck.w * front * max(0., 1. - abs(dx));               // a soft V under the chin
  return min(collar - p.y, p.y - mix(vestHem.y, vestHem.x, front));
}
float logo(vec2 p){                                   // our six-ray symbol, exactly as drawn: rays from 19 to 96, 32 wide
  float turn = floor(atan(p.x, p.y) / 1.0471976 + .5) * 1.0471976;
  p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
  p.y -= clamp(p.y, 35., 80.);
  return length(p) - 16.;
}
float raised(vec2 p){ return 1. - smoothstep(-13., 9., logo(p)); }
vec3 worn(vec3 cloth, float vest, vec3 detail){       // cloth lies on him: it keeps his creases and sits in the neck's shade
  cloth *= clamp(pow(dot(detail, vec3(.3, .6, .1)), 2.2), .60, 1.18);      // stronger than on skin: it is all that tells sleeve from body
  if (wool > .5) {
    float below = neckline(vo) - vo.y;
    cloth *= 1. - .20 * (1. - smoothstep(.006, .050, below));
  }
  return cloth;
}
void main(){
  vec3 n = normalize(vn);
  if (magic.x > 1.5) {                                 // the little light round the star
    float r = length(vo.xy - starAt.xy) / .082;
    float a = exp(-r * r * 4.) * (1. - smoothstep(.75, 1., r)) * magic.w;
    gl_FragColor = vec4(vec3(1., .92, .88) * a * .8, a * .8); return;
  }
  if (magic.x > .5) {                                  // our star: a pearly shadow with a soft shine, no outline
    vec2 q = (vo.xy - starAt.xy) / starAt.z, p = q * 96.;
    float l = logo(p), d = clamp((l + 16.) / 16., 0., 1.);                    // 0 along the middle of a ray, 1 at its edge
    vec2 slope = vec2(logo(p + vec2(2., 0.)) - l, logo(p + vec2(0., 2.)) - l) * .5;
    vec3 n = normalize(vec3(slope * d * .9, sqrt(max(.05, 1. - d * d * .81)))), sun = normalize(vec3(.45, .65, .62));   // rounded like a bead
    float lit = dot(n, sun) * .5 + .5;
    vec3 col = mix(vec3(.62, .50, .54), vec3(.91, .82, .82), lit * lit);
    col = mix(col, mix(vec3(.90, .70, .72), vec3(.70, .76, .90), .5 + .5 * sin(q.x * 2.6 - q.y * 1.7 + magic.z * 1.3)), .28);   // mother of pearl
    float inner = 1. - d * d;                          // the shine stays inside, so the shape is always whole
    float sweep = q.x * .75 + q.y * .66 - (fract(magic.z * .42) * 4. - 2.);
    col = mix(col, vec3(1., .985, .97), inner * min(1., .9 * pow(max(dot(n, normalize(sun + vec3(0., 0., 1.))), 0.), 22.) + .65 * exp(-sweep * sweep * 7.)));
    gl_FragColor = vec4(col, 1.); return;
  }
  float emboss = 0.;
  if (mark.w != 0. && role < .5) {
    bool waving = abs(mark.w) < 1.5;                   // a raised arm is measured along itself, a resting one from the front
    bool here = waving ? vo.z * mark.w > .012 : vo.z < -.13 && n.z > .2;
    vec2 q = (waving ? vec2(vo.y - mark.y, vo.x - mark.x) : vo.xy - mark.xy) / mark.z * 96.;
    if (!here) q = vec2(999.);
    if (length(q) < 122.) {
      vec2 g = vec2(raised(q + vec2(5., 0.)) - raised(q - vec2(5., 0.)), raised(q + vec2(0., 5.)) - raised(q - vec2(0., 5.)));
      n = normalize(n - (g.x * normalize(vey) + g.y * normalize(vex)) * .85);
      emboss = raised(q);
    }
  }
  vec3 key = normalize(vec3(-.5, .62, .6));
  vec4 t = useTex > .5 ? texture2D(tex, vuv) : vec4(pow(max(vc, 0.), vec3(1. / 2.2)), 1.);
  vec3 base = t.rgb * factor.rgb;
  if (useTex < .5 && dot(vc, vc) == 0.) base = factor.rgb;
  if (tintable > .5) {                                 // shading that reads warm on beige reads as dirt on other colours
    vec3 ratio = base / skinRef;
    base = clamp(plain > .5 ? pow(tint, vec3(1. + 1.4 * (1. - dot(ratio, vec3(.3, .6, .1))))) : ratio * tint, 0., 1.08);
  }
  float ndl = dot(n, key);

  if (role > 12.5) {                                   // a model of one's own: its colours as they are, softly lit
    gl_FragColor = vec4(base * (.64 + .44 * clamp(ndl, 0., 1.)) + vec3(.10) * pow(max(dot(n, normalize(key + vec3(0., 0., 1.))), 0.), 30.), 1.); return;
  }

  if (role > 10.5) {                                   // smooth cloth on a piece of its own; 12 = with the dress's dots
    float soft = clamp((dot(n, key) + .75) / 1.75, 0., 1.);
    vec3 col = mix(factor.rgb * vec3(.74, .68, .74), factor.rgb * 1.14, smoothstep(.05, .95, soft));
    if (role > 11.5) {
      vec2 cell = vec2(atan(vo.x - vestNeck.x, vestNeck.y - vo.z) * .2, vo.y) / .034;
      cell.x += .5 * mod(floor(cell.y), 2.);
      col = mix(col, vec3(.98, .96, .95) * (.84 + .16 * soft), 1. - smoothstep(.16, .21, length(fract(cell) - .5)));
    }
    gl_FragColor = vec4(min(col, 1.), 1.); return;
  }
  if (role > 9.5) {                                    // polished gold: bright sky above, warm shade below, sharp points of light
    vec3 h = normalize(key + vec3(0., 0., 1.)), h2 = normalize(vec3(.55, .25, .80));
    float sky = smoothstep(-.55, .85, n.y + .35 * n.x);
    vec3 col = factor.rgb * mix(vec3(.66, .56, .46), vec3(1.22, 1.20, 1.10), sky) + factor.rgb * .14 * clamp(ndl, 0., 1.);
    col += vec3(1., .95, .80) * (pow(max(dot(n, h), 0.), 28.) * .55 + pow(max(dot(n, h2), 0.), 80.) * .75);
    col += vec3(.30, .22, .08) * pow(1. - clamp(n.z, 0., 1.), 2.);
    gl_FragColor = vec4(min(col, 1.), 1.); return;
  }
  if (role > 8.5) {                                    // pearls: soft white with a bright point and a tinted rim
    vec3 h = normalize(key + vec3(0., 0., 1.));
    float rim = pow(1. - clamp(n.z, 0., 1.), 2.);
    vec3 col = factor.rgb * (.74 + .24 * clamp(ndl, 0., 1.));
    col = mix(col, vec3(.95, .82, .90), rim * .5);
    col += vec3(1., .97, .94) * pow(max(dot(n, h), 0.), 60.) * .65;
    gl_FragColor = vec4(min(col, 1.), 1.); return;
  }
  if (role > 7.5) {                                    // knitted cloth: matte, with fine ribs
    float fz = noise(vo * 230.) * .6 + noise(vo * 520.) * .4;
    float wrap = clamp((dot(n, key) + .75) / 1.75, 0., 1.);
    vec3 col = mix(base * vec3(.76, .66, .66), base * 1.06, smoothstep(.05, .95, wrap));
    col += base * vec3(.07, .03, .01) * exp(-pow((dot(n, key) + .1) * 2.2, 2.));
    float rib = sin(vo.x * 520. + 2.2 * sin(vo.y * 230.)) * sin(vo.y * 560.);
    col *= 1. + .035 * rib + .09 * (fz - .5);
    col = mix(col, vec3(1., .93, .86), .30 * pow(1. - clamp(n.z, 0., 1.), 1.6));
    col *= mix(vec3(1.), vec3(.86, .80, .80), smoothstep(.0, .95, -n.y));
    col *= 1. - .30 * (1. - limb) * min(1., pawShade(paw0) + pawShade(paw1));
    if (heart > .001) {                                // the heart shines through
      float d = heartShape((vo.xy - heartAt.xy) / heartSize + vec2(0., .56));
      float facing = 1. - smoothstep(heartAt.z + .03, heartAt.z + .10, vo.z);
      col = mix(col, vec3(1., .72, .34), exp(-max(d, 0.) * 2.6) * facing * heart * .5);
      col = mix(col, vec3(1., .90, .62), (1. - smoothstep(-.22, .16, d)) * facing * heart * .7);
    }
    gl_FragColor = vec4(min(col, 1.), 1.); return;
  }

  if (role < .5 || role > 6.5) {                       // the soft body: velvet, light passing through, a pearly edge
    float fz = noise(vo * 230.) * .6 + noise(vo * 520.) * .4;
    float own = hasDetail * (1. - limb) * vuv.x;           // below the neck: clean light, creases from the sheet
    vec3 detail = vec3(1.); float inner = 0.;
    if (own > .001) {
      vec2 q = vec2(300. - (vo.x - project.x) * project.z, 300. - (vo.y - project.y) * project.z);
      vec2 at = (q - imageFit.yz) / imageFit.x / imageFit.w;
      vec3 ratio_ = texture2D(detailMap, (at + sheet) * .5).rgb * (255. / 128.);
      float face_ = own * smoothstep(.0, .30, vfront);     // drawn for the front: it fades as a surface turns away
      detail = mix(vec3(1.), mix(ratio_, vec3(dot(ratio_, vec3(.3, .6, .1))), plain), face_);
      inner = texture2D(innerMap, at).r * own;
    }
    float calm = 1. - (1. - limb) * vuv.x;
    calm = limb > .5 ? .25 : calm;
    vec3 nn = normalize(n + .10 * calm * (vec3(noise(vo * 160.), noise(vo * 160. + 7.), noise(vo * 160. + 19.)) - .5));
    float wrap = clamp((dot(nn, key) + .75) / 1.75, 0., 1.);
    float clean_ = limb > .5 ? 1. : vuv.x;                 // 1 below the neck and on the arms
    vec3 shadow = base * mix(mix(vec3(.88, .70, .61), vec3(.915, .785, .705), clean_), mix(vec3(.66, .74, .92), vec3(.85, .89, .97), clean_), cool), lit = base * vec3(1.035, 1.035, 1.04);
    vec3 col = mix(shadow, lit, smoothstep(.05, .95, wrap));
    float scatter = exp(-pow((dot(n, key) + .1) * 2.2, 2.));          // warm glow where light turns into shade
    col += base * mix(vec3(.12, .038, .004), vec3(.0, .02, .09), cool) * scatter * (1. - .75 * clean_);
    col += vec3(.035, .03, .028) * max(dot(nn, normalize(vec3(.6, .1, .8))), 0.);
    col *= 1. + .055 * calm * (fz - .5);
    col = mix(col, col * vec3(.955, .925, .915), emboss);        // pressed in his own tone
    col *= detail;
    if (metal > .5) {                                    // silver and gold: a soft shine, nothing mirror-like
      float shine_ = pow(max(dot(nn, normalize(vec3(-.45, .75, .65))), 0.), 6.);
      col = mix(col, col * col * 1.18, .22 * (1. - shine_)) + vec3(.20, .18, .13) * shine_;
    }
    if (limb < .5) {                                     // the soft fold between head and body, tinted like him so it never reads as a smudge
      float at_ = vo.y - creaseY(vo);
      col *= mix(vec3(1.), mix(vec3(.90, .82, .78), vec3(.80, .86, .97), cool), .6 * exp(-pow(at_ / (at_ > 0. ? .016 : .045), 2.)));
    }
    float vest = wool > .5 ? inVest(vo) : wool < -2.5 ? vo.z - legHem - .006 * abs(sin(vo.x * 130.)) * step(3.5, style)
                 : wool < -1.5 ? (sleeve - vuv.x) * .26 : -1.;   // sleeves on the paws, a skirt or a long coat over the thighs
    float cuffHere = 0.;
    if (wool > .5 && hasDetail > .5) {                   // resting hands and feet stay bare, wherever the garment goes
      vec2 q = vec2(300. - (vo.x - project.x) * project.z, 300. - (vo.y - project.y) * project.z);
      vec2 at = (q - imageFit.yz) / imageFit.x / imageFit.w;
      float panel = style > 3.5 ? 1. : style == 0. ? 2. : 0.;
      vec3 m = texture2D(bareMap, vec2((at.x + panel) * .25, at.y)).rgb * step(0., vfront);
      float hand = max(m.r * armsDown.x, m.g * armsDown.y);
      vest = min(vest, (.5 - max(hand, m.b)) * .012);
      vec2 ring = texture2D(bareMap, vec2((at.x + 3.) * .25, at.y)).rg * armsDown * step(0., vfront);
      cuffHere = panel < .5 ? max(ring.x, ring.y) * (1. - smoothstep(.40, .60, hand)) : 0.;
    }
    float edge = pow(1. - clamp(n.z, 0., 1.), 1.9) * (1. - .85 * inner);          // the pearly rim belongs to the outline only
    col = mix(col, mix(vec3(1., .91, .83), vec3(.86, .91, 1.), cool), .20 * pow(1. - clamp(n.z, 0., 1.), .9));          // the soft inner glow of a pearl
    vec3 pearl = mix(mix(vec3(1., .92, .82), vec3(.95, .93, 1.), cool), vec3(.95, .93, 1.), smoothstep(-.6, .7, n.y - .6 * n.x));
    float side = .45 + .40 * clamp(-n.x * 1.4 + .2, 0., 1.) + .15 * clamp(n.y, 0., 1.);
    float free = smoothstep(.12, .55, vuv.x);                         // 0 at the shoulder, 1 along the free part of an arm
    col = mix(col, pearl * (1.02 + .06 * fz), clamp(edge * side * 1.25, 0., .94) * (1. - limb * .42));
    col = mix(col, base * mix(vec3(.93, .80, .72), vec3(.74, .80, .94), cool), limb * free * .26 * smoothstep(.40, .98, 1. - n.z));   // an arm in front reads as an arm
    col *= mix(vec3(1.), mix(vec3(.95, .89, .86), vec3(.90, .92, .97), cool), limb * smoothstep(.0, .95, -n.y));   // shaded underneath, like the tummy
    if (role > 6.5) {                                  // a thin fluffy outline around the silhouette
      float hair = smoothstep(.50, .86, noise(vo * 300.));
      float a = smoothstep(.52, .06, abs(n.z)) * hair * .55 * mix(1., wool < 0. ? smoothstep(.62, .85, vuv.x) : smoothstep(.2, .6, vuv.x), limb);
      a *= 1. - inner;                                    // no fibres in the creases: there they read as stubble
      a *= 1. - smoothstep(-.004, .001, vest);                   // no pale skin fibres over the vest
      if (wool > .5) a *= smoothstep(neckline(vo), neckline(vo) + .03, vo.y);    // dressed: fluff on the head only, none on the torso
      gl_FragColor = vec4(mix(col, pearl, .35) * a, a); return;
    }
    if (heart > .001) {                                // a light inside the body, not a sticker
      float d = heartShape((vo.xy - heartAt.xy) / heartSize + vec2(0., .56));
      float facing = 1. - smoothstep(heartAt.z + .03, heartAt.z + .10, vo.z);
      float halo = exp(-max(d, 0.) * 2.6) * facing * heart;
      float core = (1. - smoothstep(-.22, .16, d)) * facing * min(heart * 1.15, 1.);
      col = mix(col, vec3(1., .62, .24), halo * .62);
      col = mix(col, mix(vec3(1., .80, .36), vec3(1., .97, .80), smoothstep(.0, -.3, d)), core);
    }
    col *= mix(vec3(1.), mix(vec3(.90, .83, .80), vec3(.87, .89, .95), cool), (1. - limb) * min(1., pawShade(paw0) + pawShade(paw1)));
    if (style > 4.5) {                                  // a T-shirt printed all over with our star
      if (vest > -.009) {
        float inside = smoothstep(-.0011, .0011, vest);
        float soft = clamp((dot(n, key) + .75) / 1.75, 0., 1.);
        vec3 cloth = mix(dye * vec3(.78, .78, .86), dye * 1.04, smoothstep(.05, .95, soft));
        float round_ = wool < -1.5 ? atan(vo.z, vo.y) * .055 : atan(vo.x - vestNeck.x, vestNeck.y - vo.z) * .2;
        float along_ = wool < -1.5 ? vo.x : vo.y;
        if (printKind < .5) {
          vec2 cell = vec2(round_, along_) / .084;
          cell.x += .5 * mod(floor(cell.y), 2.);
          float star_ = 1. - smoothstep(-4., 8., logo((fract(cell) - .5) * .084 * (96. / .029)));
          cloth = mix(cloth, mix(vec3(.17, .33, .72), vec3(.34, .56, .95), soft), star_);
        } else {                                                                              // the wearer's own picture
          vec2 at_ = printKind > 1.5 ? vec2(-round_, -(vo.y - (vestNeck.z - .058))) / .098 + .5 : vec2(-round_, -along_) / .085;
          float on_ = printKind > 1.5 ? step(abs(at_.x - .5), .5) * step(abs(at_.y - .5), .5) * step(-1.5, wool) : 1.;
          vec4 pic = texture2D(ownPrint, printKind > 1.5 ? at_ : fract(at_));
          cloth = mix(cloth, pic.rgb * mix(.80, 1.02, soft), pic.a * on_);
        }
        cloth *= 1. - .10 * (1. - smoothstep(.0008, .0025, abs(vest - .012)));                // the stitched edge
        col = mix(col * (1. - .07 * smoothstep(-.008, 0., vest)), worn(cloth, vest, detail), inside);
      }
    } else if (style > 3.5) {                           // the dress: dots, a round white collar, a sash with a bow
      if (vest > -.009) {
        float inside = smoothstep(-.0011, .0011, vest);
        float soft = clamp((dot(n, key) + .75) / 1.75, 0., 1.);
        vec3 cloth = mix(dye * vec3(.74, .66, .74), dye * 1.16, smoothstep(.05, .95, soft));
        vec3 white = vec3(.98, .96, .95) * (.84 + .16 * soft);
        float round_ = wool < -1.5 ? atan(vo.z, vo.y) * .055 : atan(vo.x - vestNeck.x, vestNeck.y - vo.z) * .2;
        float along_ = wool < -1.5 && wool > -2.5 ? vo.x : vo.y;
        vec2 cell = vec2(round_, along_) / .034;
        cell.x += .5 * mod(floor(cell.y), 2.);
        cloth = mix(cloth, white, 1. - smoothstep(.16, .21, length(fract(cell) - .5)));
        if (wool > .5) {
          float front = 1. - smoothstep(vestNeck.y - .045, vestNeck.y - .005, vo.z);
          float x = abs(vo.x - vestNeck.x), down = neckCurve.x + neckCurve.y + neckCurve.z - vo.y;
          float collar = (1. - smoothstep(.030, .032, vest + .010 * smoothstep(.0, .05, x))) * step(down, .07);
          cloth = mix(cloth, white, collar * (1. - front * (1. - smoothstep(.001, .004, x))));
          cloth *= 1. - .16 * (1. - smoothstep(.0008, .003, abs(vest + .010 * smoothstep(.0, .05, x) - .031))) * step(down, .07);
          float sash = smoothstep(.090, .093, down) * (1. - smoothstep(.112, .115, down));
          float loop_ = 1. - smoothstep(.85, 1., length(vec2((x - .024) / .022, (down - .102 - (x - .024) * .25) / .013)));
          float knot = 1. - smoothstep(.0085, .0100, length(vec2(x, down - .102)));
          cloth = mix(cloth, white, max(sash, max(loop_ * front, knot * front)));
          cloth *= 1. - .22 * front * (1. - smoothstep(.001, .004, abs(length(vec2(x, down - .102)) - .0105)));
        } else {
          cloth = mix(cloth, white, 1. - smoothstep(.009, .011, vest));                              // a white hem
        }
        col = mix(col * (1. - .07 * smoothstep(-.008, 0., vest)), worn(cloth, vest, detail), inside);
      }
    } else if (style == 1. || style == 3.) {            // jacket and trench coat: smooth cloth, lapels, shirt, buttons
      float inside = smoothstep(-.0011, .0011, vest);
      float soft = clamp((dot(n, key) + .75) / 1.75, 0., 1.);
      vec3 cloth = mix(dye * vec3(.70, .70, .78), dye * 1.22, smoothstep(.05, .95, soft));
      cloth *= 1. + .05 * (noise(vo * 420.) - .5) + .07 * (fz - .5);
      cloth = mix(cloth, vec3(.72, .76, .92), .16 * pow(1. - clamp(n.z, 0., 1.), 1.8));
      cloth *= mix(vec3(1.), vec3(.84, .83, .87), smoothstep(.0, .95, -n.y));
      if (wool > .5) {
        float front = 1. - smoothstep(vestNeck.y - .045, vestNeck.y - .005, vo.z);
        float x = abs(vo.x - vestNeck.x), down = neckCurve.x + neckCurve.y + neckCurve.z - vo.y, t = down / .092;
        float coat = step(2.5, style);
        float open = .060 * max(0., 1. - t), wide = (.027 + .006 * coat) * (1. - .45 * clamp(t, 0., 1.));
        vec3 linen = vec3(.97, .96, .94) * (.84 + .16 * soft);
        linen *= 1. - .16 * (1. - smoothstep(.0008, .0022, x)) * step(.012, down);                       // the placket
        linen *= 1. - .14 * (1. - smoothstep(.0006, .0022, abs(x - .016 - down * .9))) * step(down, .03);   // the collar points
        float lapel = (1. - smoothstep(wide - .001, wide + .001, x - open)) * step(t, 1.06);
        cloth = mix(cloth, cloth * 1.30 + .03, lapel * front);
        cloth *= 1. - .38 * (1. - smoothstep(.0007, .0024, abs(x - open - wide))) * step(t, 1.04) * front;  // the lapel's edge
        cloth *= 1. - .38 * (1. - smoothstep(.0007, .0022, abs(down - .022 - (x - open) * .5))) * lapel * front;   // its notch
        cloth *= 1. - .30 * (1. - smoothstep(.0006, .0022, x)) * step(1., t) * front;                  // where the fronts close
        cloth = mix(cloth, linen, smoothstep(-.0009, .0009, open - x) * step(t, 1.) * front);
        if (coat > .5) {                                                                              // the belt and its buckle
          float belt = smoothstep(.096, .099, down) * (1. - smoothstep(.122, .125, down));
          cloth = mix(cloth, cloth * .72, belt);
          float buckle = max(abs(vo.x - vestNeck.x) / .017, abs(down - .110) / .016);
          cloth = mix(cloth, vec3(.86, .68, .36) * (.8 + .4 * soft), (1. - smoothstep(.92, 1., buckle)) * smoothstep(.55, .62, buckle) * front);
        }
        for (int k = 0; k < 4; k++) {
          if (coat < .5 && k > 1) break;
          float row = coat > .5 ? (k < 2 ? .070 : .150) : .103 + .030 * float(k);
          float column = coat > .5 ? (mod(float(k), 2.) < .5 ? -.030 : .030) : .011;
          vec2 d = vec2(vo.x - vestNeck.x - column, down - row);
          float r = length(d), dot_ = (1. - smoothstep(.0068, .0084, r)) * front;
          vec3 gold = vec3(.86, .68, .36) * (.78 + .5 * max(0., 1. - length(d - vec2(-.0022, -.0024)) / .007));
          cloth = mix(cloth * (1. - .22 * (1. - smoothstep(.008, .013, r)) * front), gold, dot_);
        }
      } else if (wool < -2.5) {
        cloth *= 1. - .22 * (1. - smoothstep(.006, .009, vest));                                     // the hem over his thighs
      } else {
        float cuff = 1. - smoothstep(.019, .021, vest);                                                // a white shirt cuff
        cloth = mix(cloth, style > 2.5 ? cloth * .76 : vec3(.97, .96, .94) * (.84 + .16 * soft), cuff);
        cloth *= 1. - .25 * (1. - smoothstep(.0008, .0024, abs(vest - .021)));
      }
      if (style == 1. || style == 3.) cloth = mix(cloth, style > 2.5 ? cloth * .74 : vec3(.97, .96, .94) * (.86 + .14 * soft), cuffHere);
      col = mix(col, worn(cloth, vest, detail), inside);
    } else if (vest > -.009) {                         // a knitted vest: its edges are drawn point by point, so they stay smooth
      float inside = smoothstep(-.0011, .0011, vest), band = 1. - smoothstep(.017, .020, vest);
      float soft = clamp((dot(n, key) + .75) / 1.75, 0., 1.);
      vec3 knitted = mix(dye * vec3(.72, .68, .73), dye * 1.08, smoothstep(.05, .95, soft));
      float round_ = atan(vo.x - vestNeck.x, vestNeck.y - vo.z);
      if (wool < -1.5) round_ = atan(vo.z, vo.y) * .42;              // on a sleeve the ribs run along the arm
      float ribs = .085 * cos(round_ * 44.) + .028 * sin((wool < -1.5 ? vo.x : vo.y) * 330. + 2. * sin(round_ * 44.));
      float lip = .13 * sin(clamp(vest / .019, 0., 1.) * 3.1416) - .08 + .05 * cos(round_ * 130.);
      knitted *= 1. + mix(ribs, lip, band) + .07 * (fz - .5);
      knitted *= 1. - .10 * smoothstep(.019, .022, vest) * (1. - smoothstep(.022, .030, vest));   // the groove beside the band
      knitted = mix(knitted, vec3(1., .95, .90), .18 * pow(1. - clamp(n.z, 0., 1.), 1.8));
      knitted *= mix(vec3(1.), vec3(.86, .84, .87), smoothstep(.0, .95, -n.y));
      knitted *= 1. - cuffHere * (.20 - .10 * cos(round_ * 130.));
      col = mix(col * (1. - .07 * smoothstep(-.008, 0., vest)), worn(knitted, vest, detail), inside);
    }
    if (limb > .5 && section > .5 && (vuv.x < .34) != (section > 1.5)) discard;   // the shoulder and the rest of the arm are drawn apart
    float a = mix(1., wool < -1.5 ? smoothstep(.10, .20, vuv.x) : wool < 0. ? smoothstep(.17, .29, vuv.x) : smoothstep(.02, .34, vuv.x), limb);   // over knit the shoulder starts crisply, no pale smudge             // an arm grows out of the body: no edge where it starts
    if (limb > .5 && fade > .5 && (a < .9) != (fade > 1.5)) discard;    // the soft start of an arm is drawn apart, only over him
    if (limb > .5 && a < .03) discard;                  // an unseen shoulder must not hide the vest behind it
    gl_FragColor = vec4(clamp(col, 0., 1.) * a, a); return;
  }
  if (role < 1.5) {                                    // white of the eye
    vec3 col = base * (.93 + .09 * clamp(ndl, 0., 1.));
    gl_FragColor = vec4(min(col, 1.), 1.); return;
  }
  if (role < 2.5) {                                    // iris: its own picture, a soft lift at the bottom for depth
    vec2 d = vuv - vec2(.5, .74);
    vec3 col = base * (.95 + .10 * clamp(ndl, 0., 1.)) + vec3(.16, .075, .02) * exp(-dot(d, d) * 38.);
    if (cool > .5) col = col.bgr * vec3(.9, 1.05, 1.12);      // blue eyes belong to the blue drop
    gl_FragColor = vec4(min(col, 1.) * t.a, t.a); return;
  }
  if (role < 3.5) {                                    // drawn lines, lashes, brows
    vec3 col = cool > .5 && dot(base, vec3(.3, .59, .11)) < .45 ? base.bgr : base;
    gl_FragColor = vec4(col * (.9 + .14 * clamp(ndl, 0., 1.)), 1.); return;
  }
  if (role < 4.5) { gl_FragColor = vec4(vec3(.96), .96); return; }                                  // highlight
  if (role < 5.5) {                                    // frame of the glasses
    vec3 h = normalize(key + vec3(0., 0., 1.));
    vec3 col = factor.rgb * (.55 + .7 * clamp(ndl, 0., 1.)) + vec3(1., .93, .84) * pow(max(dot(n, h), 0.), 40.) * .5;
    gl_FragColor = vec4(col, 1.); return;
  }
  float streak = smoothstep(.06, .0, abs(vo.x * .9 + vo.y - .12 - .05 * sin(vo.x * 9.)));            // lens
  if (factor.a > .5) {                                                                 // smoked lens
    vec3 dark = factor.rgb + (vec3(.10, .11, .15) * smoothstep(-.02, .10, vo.y - .10) + vec3(.55, .60, .70) * streak) * (1.12 - factor.r);   // coloured glass keeps its colour
    gl_FragColor = vec4(dark * factor.a, factor.a); return;
  }
  float a = factor.a * .55 + .10 * streak;
  gl_FragColor = vec4(vec3(.93, .96, 1.) * a, a);
}`;

const SHADOW_VS = `attribute vec2 q; varying vec2 v; uniform vec4 box;
void main(){ v = q; gl_Position = vec4(box.x + q.x * box.z, box.y + q.y * box.w, .9, 1.); }`;
const SHADOW_FS = `precision mediump float; varying vec2 v;
void main(){ float a = .26 * pow(clamp(1. - length(v), 0., 1.), 1.6); gl_FragColor = vec4(vec3(.35, .21, .13) * a, a); }`;

const ROLE = { skin: 0, lid: 0, sclera: 1, iris: 2, paint: 3, glint: 4, gloss: 5, lens: 6, cloth: 8, pearl: 9, metal: 10, fabric: 11, dotted: 12, model: 13 };
const COMPONENTS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

async function readGlb(url) {
  const buf = await (await fetch(url, { cache: "no-cache" })).arrayBuffer();
  const length = new DataView(buf).getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, length)));
  const start = 20 + length + 8;
  const view = (i) => { const v = json.bufferViews[i]; return buf.slice(start + (v.byteOffset || 0), start + (v.byteOffset || 0) + v.byteLength); };
  const data = (i) => { const a = json.accessors[i]; return new COMPONENTS[a.componentType](view(a.bufferView), a.byteOffset || 0, a.count * SIZES[a.type]); };
  return { json, view, data };
}

export async function createAvatar(canvas, base) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true, stencil: true });
  if (!gl || !gl.getExtension("OES_element_index_uint")) throw new Error("WebGL is not available");
  const manifest = await (await fetch(new URL("avatar.json", base), { cache: "no-cache" })).json();

  const compile = (vs, fs) => {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    return prog;
  };
  const prog = compile(VS, FS), shadowProg = compile(SHADOW_VS, SHADOW_FS);
  const fold = Object.values(manifest.accessories || {}).find((x) => x.vest?.curve)?.vest;   // the neckline is measured with the garments
  const U = Object.fromEntries(["bones[0]", "view", "centre", "scale", "grow", "role", "useTex", "tintable", "tint", "skinRef", "factor", "heart", "heartSize", "heartAt", "breath", "squash", "floorY", "hop", "fade", "fly", "pivotAt", "lay", "cool", "limb", "section", "plain", "wool", "vestNeck", "ownPrint", "printKind", "vestHem", "sleeve", "style", "legHem", "paw0", "paw1", "dye", "detailMap", "hasDetail", "project", "neckCurve", "imageFit", "innerMap", "sheet", "bareMap", "armsDown", "bent", "armLength", "spine[0]", "tangent[0]", "across[0]", "rootNormal", "mark", "magic", "starAt", "foldNeck", "foldCurve", "metal"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const AT = Object.fromEntries(["p", "n", "c", "uv", "joints", "weights"].map((n) => [n, gl.getAttribLocation(prog, n)]));
  const buffer = (target, arr, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, arr, use); return b; };
  const quad = buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]));

  const picture = async (file, unit) => {
    const bitmap = await createImageBitmap(await (await fetch(new URL(file, base), { cache: "no-cache" })).blob());
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.activeTexture(gl.TEXTURE0);
    return t;
  };
  const detail = manifest.detail ? [await picture(manifest.detail.image, 1), await picture(manifest.detail.inner, 2), await picture(manifest.detail.bare, 3)] : null;

  async function load(url, fallbackBone) {
    const { json, view, data } = await readGlb(url);
    const textures = await Promise.all((json.textures || []).map(async (tx) => {
      const img = json.images[tx.source];
      const bitmap = await createImageBitmap(new Blob([view(img.bufferView)], { type: img.mimeType }), { premultiplyAlpha: "none" });
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    }));
    const meshes = json.meshes.map((mesh) => {
      const prim = mesh.primitives[0], a = prim.attributes, mat = json.materials[prim.material];
      const pbr = mat.pbrMetallicRoughness;
      const basePos = data(a.POSITION), count = basePos.length / 3, idx = data(prim.indices);
      const joints = a.JOINTS_0 !== undefined ? data(a.JOINTS_0) : Uint8Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : fallbackBone));
      const weights = a.WEIGHTS_0 !== undefined ? data(a.WEIGHTS_0) : Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1));
      const targets = (prim.targets || []).map((t) => data(t.POSITION));
      const turns = (prim.targets || []).map((t) => (t.NORMAL === undefined ? null : data(t.NORMAL)));
      const baseNor = data(a.NORMAL);
      return {
        name: mesh.name, count: idx.length, basePos, targets, turns, baseNor,
        normal: turns.some(Boolean) ? new Float32Array(baseNor) : null, names: mesh.extras?.targetNames || [], applied: targets.map(() => 0),
        position: targets.length ? new Float32Array(basePos) : null,
        p: buffer(gl.ARRAY_BUFFER, basePos, targets.length ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW),
        n: buffer(gl.ARRAY_BUFFER, baseNor, turns.some(Boolean) ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW),
        c: a.COLOR_0 !== undefined ? buffer(gl.ARRAY_BUFFER, data(a.COLOR_0)) : null,
        uv: a.TEXCOORD_0 !== undefined ? buffer(gl.ARRAY_BUFFER, data(a.TEXCOORD_0)) : null,
        joints: buffer(gl.ARRAY_BUFFER, joints), weights: buffer(gl.ARRAY_BUFFER, weights),
        idx: buffer(gl.ELEMENT_ARRAY_BUFFER, idx),
        tex: pbr.baseColorTexture ? textures[pbr.baseColorTexture.index] : null,
        factor: pbr.baseColorFactor || [1, 1, 1, 1], blend: mat.alphaMode === "BLEND",
        role: ROLE[mat.extras?.role] ?? 0, tintable: !!mat.extras?.tintable, kind: mat.extras?.role, material: mat.name,
        own: a.COLOR_0 !== undefined ? ((c) => [0, 1, 2].map((i) => Math.pow(Math.max(0, c[i]), 1 / 2.2) || 1))(data(a.COLOR_0)) : [1, 1, 1],
      };
    });
    return { json, data, meshes };
  }

  const model = await load(new URL(manifest.model, base), 0);
  const skin = model.json.skins[0];
  const inverse = model.data(skin.inverseBindMatrices);
  const bones = skin.joints.map((node, i) => {
    const n = model.json.nodes[node];
    return { name: n.name, t: n.translation || [0, 0, 0], parent: -1, inverse: inverse.subarray(i * 16, i * 16 + 16), node };
  });
  for (const b of bones) b.parent = bones.findIndex((o) => (model.json.nodes[o.node].children || []).includes(b.node));
  const headIndex = bones.findIndex((b) => b.name === "head");
  // Things are fetched only when first asked for: opening him costs the body alone, however many things there are.
  const accessories = {}, loading = {};
  for (const [name, item] of Object.entries(manifest.accessories || {})) {
    accessories[name] = { dye: item.dye, woven: item.vest?.colour, where: item.where, band: item.band, stand: item.stand, at: item.at, wait: item.wait,
      vest: item.vest && { ...item.vest }, on: false, down: 1, fly: null, centre: [0, -.2, 0], size: .4, ring: 1, meshes: [], ready: false };
  }
  const fetchItem = async (name) => {
    const item = manifest.accessories[name], it = accessories[name];
    const collar = item.collar ? (await load(new URL(item.collar, base), 0)).meshes : [];
    if (item.vest && !item.file) it.meshes = collar;       // worn on the torso itself: no pieces of its own
    else {
      const loaded = await load(new URL(item.file, base), bones.findIndex((b) => b.name === item.bone));
      loaded.meshes.push(...collar);
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const mesh of loaded.meshes) mesh.basePos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
      Object.assign(it, loaded, { centre: lo.map((v, i) => (v + hi[i]) / 2), size: Math.max(...hi.map((v, i) => v - lo[i])), ring: (hi[2] - lo[2]) / Math.max(1e-3, hi[1] - lo[1]) });
    }
    it.ready = true;
    if (it.palette !== undefined) paintItem(it, name);
  };
  const need = (name) => (accessories[name] ? (loading[name] ??= fetchItem(name).catch((e) => { delete loading[name]; throw e; })) : Promise.resolve());
  const paintItem = (item, name) => {
    const palette = item.palette;
    for (const m of item.meshes) {
      const shade = item.dye?.[m.material] ?? (m.material === "collar" && name !== "dress" ? "main" : null);
      if (!shade) continue;
      m.first ??= m.factor;
      m.factor = palette ? [...[0, 1, 2].map((i) => Math.min(palette.chosen ? 3 : 1.6, palette[shade][i] / Math.max(.05, m.own[i]))), m.first[3]] : m.first;
    }
  };
  if (accessories.spark) await need("spark");             // our star is part of him

  const toTexture = (source) => {                          // any picture as a texture, never larger than 1024
    const k = Math.min(1, 1024 / Math.max(source.width, source.height));
    const sheet = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(source.width * k)), height: Math.max(1, Math.round(source.height * k)) });
    sheet.getContext("2d").drawImage(source, 0, 0, sheet.width, sheet.height);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    return t;
  };
  const blank = toTexture(Object.assign(document.createElement("canvas"), { width: 1, height: 1 }));
  let printed = null;                                      // the wearer's own picture for the T-shirt
  const OWN = "own";
  async function addModel(file, label) {                   // a person's own 3D file: it is conjured and stands beside him
    const { parts, size } = readOwnModel(file);
    const meshes = [];
    for (const part of parts) {
      const tex = part.image ? toTexture(await createImageBitmap(part.image)) : null;
      const count = part.positions.length / 3;
      meshes.push({ name: OWN, count: part.indices.length, basePos: part.positions, targets: [], turns: [], baseNor: part.normals, normal: null, names: [], applied: [], position: null,
        p: buffer(gl.ARRAY_BUFFER, part.positions), n: buffer(gl.ARRAY_BUFFER, part.normals), c: null, uv: part.uv ? buffer(gl.ARRAY_BUFFER, part.uv) : null,
        joints: buffer(gl.ARRAY_BUFFER, Uint8Array.from({ length: count * 4 }, () => 0)), weights: buffer(gl.ARRAY_BUFFER, Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1))),
        idx: buffer(gl.ELEMENT_ARRAY_BUFFER, part.indices), tex, factor: part.color, blend: false, role: ROLE.model, tintable: false, kind: "gloss", material: OWN, own: [1, 1, 1] });
    }
    for (const old of accessories[OWN]?.meshes || []) { for (const b of [old.p, old.n, old.uv, old.joints, old.weights, old.idx]) if (b) gl.deleteBuffer(b); if (old.tex) gl.deleteTexture(old.tex); }
    const scale = 2.3, half = Math.max(size[0], size[2]) / 2 * scale;
    const stand = { side: "R", at: [centre[0] + .285 + half, -.13], scale, w: half, carried: false };
    manifest.accessories[OWN] = { label, where: "beside", stand };
    accessories[OWN] = { where: "beside", stand, on: false, down: 1, fly: null, centre: [0, size[1] / 2, 0], size: Math.max(...size), ring: 1, meshes, ready: true };
    loading[OWN] = Promise.resolve();
    return OWN;
  }

  // the framing comes from the body's own size
  const body = model.meshes.find((m) => m.name === "body");
  const soft = [body, ...model.meshes.filter((m) => /^(rest|belly|limb|wave|paw)_/.test(m.name))];
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const mesh of soft.filter((m) => m === body || m.name.startsWith("rest_"))) mesh.basePos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const centre = lo.map((v, i) => (v + hi[i]) / 2);
  const scale = 1.68 / Math.max(hi[0] - lo[0], hi[1] - lo[1]);

  const state = {
    turn: 0, tip: 0,                                   // the whole view, set by dragging
    heart: 0,                                          // the glowing heart, 0 = off
    breath: 0, squash: 0, hop: 0,
    pose: Object.fromEntries(bones.map((b) => [b.name, [0, 0, 0]])),
    morph: Object.fromEntries((manifest.morphs || []).map((m) => [m, 0])),
    colour: Object.keys(manifest.colours)[0],
    tint: [...Object.values(manifest.colours)[0]],
    sparkles: [], spark: 0, sparkTurn: 0, sparkShift: [0, 0, 0], sparkWarm: 0, sparkTime: 0, sparkGlow: 0,
  };

  function resize() {
    const side = Math.min(1100, Math.round((canvas.clientWidth || 360) * Math.min(2.5, self.devicePixelRatio || 1)));
    if (canvas.width !== side) canvas.width = canvas.height = side;
  }

  const matrices = () => boneMatrices(bones, state.pose);

  let chains = {};
  const vested = () => Object.values(accessories).some((x) => x.vest && x.on);

  function bend(mesh) {
    const garment = Object.values(accessories).find((x) => x.on && x.vest)?.vest;   // over cloth, paws start crisply
    gl.uniform1f(U.wool, !garment ? 0 : /^(body$|belly_|rest_)/.test(mesh.name) ? 1 : mesh.name.startsWith("wave_") ? (garment.coat ? -2 : -1)
      : mesh.name.startsWith("limb_") && garment.leg ? -3 : 0);
    const [kind, part] = mesh.name.split("_");
    const under = { belly_arms: [1, 0], belly_armR: [0, 1], belly_armL: [1, 1] }[mesh.name] || [0, 0];
    gl.uniform2f(U.sheet, ...under);
    const c = kind === "wave" ? chains[part.slice(-1)] : null;
    gl.uniform1f(U.bent, c ? 1 : 0);
    if (mesh.name === "wave_armL") gl.uniform4f(U.mark, .292, 0, .030, MARK_SIDE);
    else if (mesh.name === "rest_armL" || mesh.name === "paw_armL") gl.uniform4f(U.mark, ...MARK_AT, .028, 2);
    else gl.uniform4f(U.mark, 0, 0, 1, 0);
    if (!c) return;
    gl.uniform1f(U.armLength, manifest.arms.length); gl.uniform3fv(U.rootNormal, c.rootNormal);
    gl.uniform3fv(U["spine[0]"], c.spine); gl.uniform3fv(U["tangent[0]"], c.tangent); gl.uniform3fv(U["across[0]"], c.across);
  }

  function morph(mesh) {
    // "...Arc" shapes follow their motion by themselves: largest half way, where a straight path would cut through the body
    const next = mesh.names.map((n) => {
      const arc = n.match(/^(\w+?)Arc([RL]?)$/);
      if (!arc) return state.morph[n] || 0;
      const x = state.morph[arc[1] + arc[2]] || 0;
      return 4 * x * (1 - x);
    });
    if (next.every((v, i) => Math.abs(v - mesh.applied[i]) < 1e-4)) return;
    mesh.position.set(mesh.basePos);
    next.forEach((w, t) => { if (w) { const d = mesh.targets[t]; for (let i = 0; i < d.length; i++) mesh.position[i] += d[i] * w; } });
    mesh.applied = next;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.p); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.position);
    if (mesh.normal) {
      mesh.normal.set(mesh.baseNor);
      next.forEach((w, t) => { const d = mesh.turns[t]; if (w && d) for (let i = 0; i < d.length; i++) mesh.normal[i] += d[i] * w; });
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.n); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.normal);
    }
  }

  const attribute = (name, b, size, type, fallback) => {
    const at = AT[name];
    if (at < 0) return;
    if (!b) { gl.disableVertexAttribArray(at); gl.vertexAttrib4f(at, ...fallback); return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, false, 0, 0);
  };

  function paint(mesh, role = mesh.role, grow = 0) {
    if (mesh.targets.length) morph(mesh);
    bend(mesh);
    attribute("p", mesh.p, 3, gl.FLOAT); attribute("n", mesh.n, 3, gl.FLOAT);
    attribute("c", mesh.c, 3, gl.FLOAT, [0, 0, 0, 0]); attribute("uv", mesh.uv, 2, gl.FLOAT, [0, 0, 0, 0]);
    attribute("joints", mesh.joints, 4, gl.UNSIGNED_BYTE); attribute("weights", mesh.weights, 4, gl.FLOAT);
    gl.uniform1f(U.role, role); gl.uniform1f(U.grow, grow);
    gl.uniform1f(U.useTex, mesh.tex ? 1 : 0); gl.uniform1f(U.tintable, mesh.tintable ? 1 : 0);
    gl.uniform4fv(U.factor, mesh.factor);
    if (mesh.tex) gl.bindTexture(gl.TEXTURE_2D, mesh.tex);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
  }

  function dress() {                                   // what the skin shader needs to know about the vest
    const v = Object.values(accessories).find((x) => x.vest && x.on)?.vest;
    if (!v) return;
    gl.uniform4fv(U.vestNeck, v.neck); gl.uniform2fv(U.vestHem, v.hem); gl.uniform1f(U.sleeve, v.coat ? v.sleeve : 0); gl.uniform1f(U.style, v.style || 0); gl.uniform1f(U.legHem, v.leg || 0);
    gl.uniform3fv(U.dye, v.colour.map((x) => x / 255)); gl.uniform3fv(U.neckCurve, v.curve);
  }

  const STRAIGHT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  let zoom = 1;                                        // he steps back a little when something stands beside him

  function laid(stand) {                               // tipped over (about x), then turned (about y)
    if (!stand.lay) return STRAIGHT;
    const [x, y] = stand.lay.map((v) => v * Math.PI / 180), cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y);
    return [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx];
  }

  function rest(item) {                                // where its middle goes so that its lowest point touches the floor
    if (item.rest) return item.rest;
    const R = laid(item.stand), size = item.stand.scale;
    let low = 1e9;
    for (const mesh of item.meshes) for (let i = 0; i < mesh.basePos.length; i += 3) {
      const [x, y, z] = [mesh.basePos[i], mesh.basePos[i + 1], mesh.basePos[i + 2]];
      low = Math.min(low, (R[1] * x + R[4] * y + R[7] * z) * size);
    }
    return (item.rest = [item.stand.at[0], lo[1] - low, item.stand.at[1]]);
  }

  function place(item) {                               // where it is now
    const floor = rest(item), d = item.down;
    if (!item.stand.carried || d >= 1) return { at: floor, lay: laid(item.stand), size: item.stand.scale };
    const spine = chains[item.stand.side].spine, tip = [spine[24], spine[25] + .045, spine[26] - .045];
    const at = tip.map((v, i) => v + (floor[i] - v) * d);
    at[1] += Math.sin(Math.PI * d) * .03;
    const R = laid(item.stand);
    return { at, lay: STRAIGHT.map((v, i) => v + (R[i] - v) * d), size: item.stand.scale };
  }

  function airSpot(item) {                             // where a thing floats when it is shown off: beside him, at his chest
    const stand = item.stand, side = stand ? stand.side : "R";
    if (side === "B") return { side, size: stand.scale * .8, half: stand.w * .8, at: [centre[0], .46, .26] };   // behind him: it comes down over his head
    const size = stand ? stand.scale * 1.12 : Math.min(2.4, Math.max(.75, .38 / item.size));
    const half = stand ? stand.w * 1.12 : (item.size * size) / 2;
    return { side, size, half, at: [centre[0] + (side === "R" ? 1 : -1) * (.40 + half), .10, -.12] };
  }

  function airPose(item) {                             // where it is on its way: in the air, or coming down to its place
    const spot = airSpot(item), { grow, turn, bob, land = 0 } = item.air;
    const c = Math.cos(turn), s = Math.sin(turn);
    let at = [spot.at[0], spot.at[1] + bob, spot.at[2]], size = spot.size, lay = [c, 0, -s, 0, 1, 0, s, 0, c];
    if (item.stand && land > 0) {
      const floor = rest(item), R = laid(item.stand), q = item.centre, end = item.stand.scale;
      const down = [0, 1, 2].map((i) => floor[i] + end * (R[i] * q[0] + R[3 + i] * q[1] + R[6 + i] * q[2]));
      at = at.map((v, i) => v + (down[i] - v) * land);
      size += (end - size) * land;
      lay = lay.map((v, i) => v + (R[i] - v) * land);
    }
    return { at, size: size * grow, lay, half: spot.half * (1 - land) + (item.stand ? item.stand.w * 1.1 : spot.half) * land };
  }

  function drawAir(item, blend) {                       // its own middle is what it turns about
    if (item.air.grow < .01) return;
    const pose = airPose(item);
    gl.uniform1f(U.breath, 0); gl.uniform1f(U.squash, 0); gl.uniform1f(U.hop, 0);
    gl.uniform4f(U.fly, ...pose.at.map((v, i) => v - item.centre[i]), pose.size); gl.uniform3fv(U.pivotAt, item.centre);
    gl.uniformMatrix3fv(U.lay, false, pose.lay);
    for (const mesh of item.meshes) if (mesh.blend === blend && !/^(belly|limb|wave|paw)_/.test(mesh.name)) paint(mesh);
    gl.uniformMatrix3fv(U.lay, false, STRAIGHT);
    gl.uniform1f(U.breath, state.breath); gl.uniform1f(U.squash, state.squash); gl.uniform1f(U.hop, state.hop);
  }

  function drawStanding(item, blend) {
    const where = place(item);
    gl.uniform1f(U.breath, 0); gl.uniform1f(U.squash, 0); gl.uniform1f(U.hop, 0);
    gl.uniform4f(U.fly, ...where.at, where.size * (item.fly ? item.fly.scale : 1)); gl.uniform3fv(U.pivotAt, [0, 0, 0]);
    gl.uniformMatrix3fv(U.lay, false, where.lay);
    for (const mesh of item.meshes) if (mesh.blend === blend) paint(mesh);
    gl.uniformMatrix3fv(U.lay, false, STRAIGHT);
    gl.uniform1f(U.breath, state.breath); gl.uniform1f(U.squash, state.squash); gl.uniform1f(U.hop, state.hop);
  }

  function draw() {
    resize();
    const standing = Object.values(accessories).filter((x) => x.on && x.ready && x.stand && !x.air);
    const floating = Object.values(accessories).filter((x) => x.on && x.ready && x.air);
    const reach = Math.max(0, ...standing.map((x) => Math.abs(x.stand.at[0] - centre[0]) + x.stand.w),      // the furthest edge of a thing
      ...floating.map((x) => Math.abs(airSpot(x).at[0] - centre[0]) + airSpot(x).half));
    zoom += ((reach ? Math.min(standing.length || floating.length ? .86 : 1, .97 / (scale * reach)) : 1) - zoom) * .08;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(shadowProg); gl.disable(gl.DEPTH_TEST);
    const q = gl.getAttribLocation(shadowProg, "q");
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
    const size = scale * zoom, box = gl.getUniformLocation(shadowProg, "box");
    gl.uniform4f(box, 0, (lo[1] - centre[1]) * size + .02, .78 * zoom * (1 - state.hop * 2.4), .09 * zoom * (1 - state.hop * 2.4));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    for (const item of [...standing, ...floating]) {
      if (!item.air && item.stand.carried && item.down < .6) continue;
      const pose = item.air && airPose(item), floor = pose ? pose.at : rest(item), dx = floor[0] - centre[0], dz = floor[2] - centre[2], turn = state.turn + Math.PI, tip = state.tip;
      const x = Math.cos(turn) * dx + Math.sin(turn) * dz, z = -Math.cos(tip) * Math.sin(turn) * dx + Math.cos(tip) * Math.cos(turn) * dz;
      const y = Math.sin(tip) * Math.sin(turn) * dx + Math.cos(tip) * (lo[1] - centre[1]) - Math.sin(tip) * Math.cos(turn) * dz;
      const w = 1 - z * size * .12;
      gl.uniform4f(box, x * size / w, y * size / w + .012, (pose ? pose.half * item.air.grow * (.8 + .45 * (item.air.land || 0)) : item.stand.w * 1.25) * size, .034 * zoom * (pose ? .7 + .3 * (item.air.land || 0) : 1));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.disableVertexAttribArray(q);

    gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.uniform1f(U.hasDetail, detail ? 1 : 0); gl.uniform1i(U.detailMap, 1); gl.uniform1i(U.innerMap, 2); gl.uniform1i(U.bareMap, 3); gl.uniform1i(U.ownPrint, 4);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, printed?.texture || blank); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(U.printKind, printed ? printed.kind : 0);
    if (detail) {
      detail.forEach((t, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.activeTexture(gl.TEXTURE0);
      gl.uniform3fv(U.project, manifest.detail.project); gl.uniform4fv(U.imageFit, manifest.detail.image_fit);
    }
    dress();
    const a = state.turn + Math.PI, b = state.tip;      // the model faces -z
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    gl.uniformMatrix3fv(U.view, false, [ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca]);
    gl.uniform3fv(U.centre, centre); gl.uniform1f(U.scale, size); gl.uniformMatrix3fv(U.lay, false, STRAIGHT);
    gl.uniform1f(U.breath, state.breath); gl.uniform1f(U.squash, state.squash); gl.uniform1f(U.hop, state.hop); gl.uniform1f(U.floorY, lo[1]);
    gl.uniform4f(U.fly, 0, 0, 0, 1);
    gl.uniform1f(U.heart, state.heart); gl.uniform1f(U.heartSize, manifest.heart.size);
    gl.uniform3fv(U.heartAt, manifest.anchors[manifest.heart.anchor]);
    if (fold) { gl.uniform2f(U.foldNeck, fold.neck[0], fold.neck[1]); gl.uniform3fv(U.foldCurve, fold.curve); }
    gl.uniform1f(U.metal, (manifest.metal || []).includes(state.colour) ? 1 : 0); gl.uniform1f(U.cool, (manifest.cool || []).includes(state.colour) ? 1 : 0); gl.uniform3fv(U.tint, state.tint); gl.uniform1f(U.plain, state.colour === Object.keys(manifest.colours)[0] ? 0 : 1); gl.uniform3fv(U.skinRef, manifest.skinReference);
    gl.uniformMatrix4fv(U["bones[0]"], false, matrices());

    // At rest a limb area is the original surface. A moving limb shows the belly underneath and the paw or arm on top.
    const raised = (side) => GESTURES.some((pose) => (state.morph[pose + side] || 0) > .03);
    const moving = (area) => (area.startsWith("arm") ? raised(area.slice(-1)) : Math.hypot(...state.pose[area]) > .012);
    ["R", "L"].forEach((side, i) => {                  // where each arm is now, and the shadow of its hand
      chains[side] = armChain(manifest, state.morph, side);
      gl.uniform4f(U["paw" + i], ...chains[side].tip, raised(side) ? chains[side].weight : 0);
    });
    const dressed = vested();                          // then every limb is its own piece on the whole torso, at rest too
    const visible = (m) => {                           // clothes use the same part names, so they follow the same rule
      const [kind, part] = m.name.split("_");
      if (!part) return true;
      if (kind === "rest") return !moving(part);
      if (kind === "wave") return raised(part.slice(-1));
      if (kind === "paw") return false;                          // the resting arm stays exactly as at rest
      if (part === "arms") return raised("R") && raised("L");     // one clean belly under both arms
      if (kind === "belly" && part.startsWith("arm")) return moving(part) && !(raised("R") && raised("L"));
      if (kind === "belly" || kind === "limb") return moving(part);   // the belly underneath, a kicking foot
      return true;
    };
    gl.uniform2f(U.armsDown, raised("R") ? 0 : 1, raised("L") ? 0 : 1);
    const shown = soft.filter(visible);
    const glow = (mesh) => gl.uniform1f(U.heart, /^(wave|limb)_/.test(mesh.name) ? 0 : state.heart);
    const around = Object.values(accessories).some((x) => x.on && x.where === "neck");   // then a shoulder must not hide what lies on it
    const isArm = (mesh) => mesh.name.startsWith("wave_");
    const arms = (section) => {                         // first the solid part, then the soft start, kept inside his outline
      gl.uniform1f(U.limb, 1); gl.uniform1f(U.section, section);
      for (const fade of [1, 2]) {
        if (fade === 2) { gl.stencilFunc(gl.EQUAL, 1, 255); gl.depthMask(false); }
        gl.uniform1f(U.fade, fade);
        for (const mesh of shown) if (isArm(mesh)) { glow(mesh); paint(mesh); }
      }
      gl.stencilFunc(gl.ALWAYS, 1, 255); gl.uniform1f(U.fade, 0);
    };
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.uniform1f(U.limb, 0); gl.uniform1f(U.section, 0); gl.uniform1f(U.fade, 0);
    for (const mesh of shown) if (!isArm(mesh)) { glow(mesh); paint(mesh); }         // him, marked where he is
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    arms(around ? 1 : 0); gl.depthMask(true);
    if (around) { arms(2); gl.depthMask(true); }
    gl.disable(gl.STENCIL_TEST);
    gl.uniform1f(U.section, 0);
    gl.uniform1f(U.limb, 0);
    gl.depthMask(false); for (const mesh of shown) if (!/^(paw|belly)_/.test(mesh.name)) { glow(mesh); gl.uniform1f(U.limb, mesh.name.startsWith("wave_") ? 1 : 0); paint(mesh, 7, .007); } gl.depthMask(true);
    gl.uniform1f(U.limb, 0);
    gl.uniform1f(U.heart, state.heart);
    for (const mesh of model.meshes) if (!soft.includes(mesh) && !(mesh.kind === "glint" && state.morph.blink > .55)) paint(mesh);   // a closing eye loses its sparkle
    // worn things; one still on its way to him keeps its own shape and is drawn smaller, out in front
    const worn = Object.values(accessories).filter((x) => x.on && x.ready);
    state.morph.over = vested() ? 1 : 0;                      // things round the neck go over the sweater
    state.morph.apart = raised("R") || raised("L") ? 1 : 0;    // chains lie on whichever skin is showing
    for (const blend of [false, true]) {
      gl.depthMask(!blend);
      for (const item of worn) {
        const f = item.fly;
        let move = f ? f.offset : [0, 0, 0], pivot = item.centre;
        if (item.air) { drawAir(item, blend); continue; }
        if (item.stand) {                                        // on the floor beside him, or on its way there in the paw
          drawStanding(item, blend);
          continue;
        }
        gl.uniform4f(U.fly, ...move, f ? f.scale : 1); gl.uniform3fv(U.pivotAt, pivot);
        for (const mesh of item.meshes) if (mesh.blend === blend && (f ? !/^(belly|limb|wave|paw)_/.test(mesh.name) : visible(mesh))) paint(mesh);
      }
    }
    gl.depthMask(true); gl.uniform4f(U.fly, 0, 0, 0, 1);
    const star = accessories.spark;                          // our star: size = how lit it is, shift = where from its landing place
    const drawStar = (shift, size, turn, warm, glow) => {
      const c = Math.cos(turn), s = Math.sin(turn);
      gl.uniform4f(U.fly, ...shift, size); gl.uniform3fv(U.pivotAt, star.at);
      gl.uniformMatrix3fv(U.lay, false, [c, s, 0, -s, c, 0, 0, 0, 1]);
      gl.uniform3f(U.starAt, star.at[0], star.at[1], .044);       // its own setting: paint() resets the paw mark
      const halo = (mesh) => mesh.name === "halo";
      gl.depthMask(false); gl.disable(gl.DEPTH_TEST);            // the light first, lying softly over whatever is behind
      gl.uniform4f(U.magic, 2, warm, 0, glow);
      for (const mesh of star.meshes) if (halo(mesh)) paint(mesh);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.uniform4f(U.magic, 1, warm, state.sparkTime, 1);
      for (const mesh of star.meshes) if (!halo(mesh)) paint(mesh);
    };
    if (star) {
      if (state.spark > .02) drawStar(state.sparkShift, state.spark, state.sparkTurn, state.sparkWarm, state.sparkGlow * Math.min(1, state.spark));
      for (const x of state.sparkles) if (x.size > .02) drawStar(x.at.map((v, i) => v - star.at[i]), x.size, x.turn, x.warm, .5 * Math.min(1, x.size * 2));
      gl.uniform4f(U.magic, 0, 0, 0, 0);
      gl.uniformMatrix3fv(U.lay, false, STRAIGHT); gl.uniform4f(U.fly, 0, 0, 0, 1);
    }
  }

  return {
    manifest, state, draw, headIndex,
    bones: bones.map((b) => b.name),
    setColour(name, now) { if (manifest.colours[name]) { state.colour = name; if (now) state.tint = [...manifest.colours[name]]; } },   // now: no fading in
    addModel,
    turnModel() {                                          // a quarter turn of one's own model: files do not agree where "front" is
      const item = accessories[OWN];
      if (!item) return;
      item.stand.lay = [0, ((item.stand.lay?.[1] || 0) + 90) % 360];
      item.rest = null;
    },
    print(source, kind) {                                  // kind: 0 our stars, 1 the picture repeated, 2 once on the chest
      if (printed) gl.deleteTexture(printed.texture);
      printed = source && kind ? { texture: toTexture(source), kind } : null;
    },
    wear(name, on) {
      if (!accessories[name]) return;
      Object.assign(accessories[name], { on, fly: null, air: null, down: 1 });
      if (on) need(name).catch((e) => console.warn(e));
    },
    load: need,                                            // fetch a thing ahead of time
    ready: (name) => !!accessories[name]?.ready,
    dye(name, palette) {                                   // { main, soft, deep } as rgb 0..1; null gives back its own colours
      const item = accessories[name];
      if (!item || !(item.dye || item.vest)) return false;
      if (item.vest) item.vest.colour = palette ? palette.main.map((v) => v * 255) : item.woven;
      item.palette = palette;                              // also for one still on its way
      paintItem(item, name);
      return true;
    },
    dyeable: (name) => !!(accessories[name]?.dye || accessories[name]?.vest),
    air(name, how) { if (accessories[name]) accessories[name].air = how; },                  // floating beside him: { grow, turn, bob }
    airSpot: (name) => accessories[name] && airSpot(accessories[name]),
    garment: (name) => !!accessories[name]?.vest || /^(feet|wrist)/.test(accessories[name]?.where || ""),   // fits only on him: it is not floated
    starHome: () => accessories.spark?.at,
    carry(name, down) { if (accessories[name]) accessories[name].down = down; },            // 0 in the paw, 1 on the floor
    item: (name) => accessories[name] && { centre: accessories[name].centre, size: accessories[name].size, on: accessories[name].on },
    fly(name, offset, scale) { if (accessories[name]) accessories[name].fly = offset && { offset, scale }; },
    stats: () => ({ triangles: model.meshes.reduce((s, m) => s + m.count / 3, 0), meshes: model.meshes.length }),
  };
}
