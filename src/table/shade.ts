import { FRAME, SQUARE, THICK } from './board'
import { frame, GROUND, shine, type Lamp } from './light'
import { VOICE } from './things'

const f = (n: number) => (Number.isInteger(n) ? `${n}.` : `${+n.toFixed(5)}`), v3 = (v: number[]) => `vec3(${v.map(f).join(',')})`
const lamp = (name: string, l: Lamp) => { const { n, u, v } = frame(l); return `const vec3 ${name}_AT = ${v3(l.at)}, ${name}_N = ${v3(n)}, ${name}_U = ${v3(u.map(x => x / l.half[0]))}, ${name}_V = ${v3(v.map(x => x / l.half[1]))};` }
/** How many pieces can throw a shadow on the board at once: the bishop, and what stands next to it. */
export const SHADOWS = 4

/** Used by both programs. Colors are in amounts of light until the very end. */
const common = `
precision highp float;
precision highp sampler2D;
precision highp sampler2DArray;
uniform vec3 uRoom; // the color of the wall
uniform float uDusk; // how far it is before someone has signed in: 1 is evening, with light from the left only
uniform vec4 uPool; // light on the wall behind the piece: color and strength
uniform vec4 uSpot; // where on the screen that is, and how wide and high
uniform vec4 uSeat; // the middle of the picture: its place on the board, which way round it's seen, and how much there is of the board's edge
uniform vec3 uSquare[2]; // the dark squares and the light ones
uniform vec4 uGlow; // the light of an answer
uniform vec2 uCalm; // from where to where, across the screen, the board goes over into the wall, so words can stand there
uniform vec3 uScan; // a bar of light that passes: where it is, how wide and how strong
uniform vec3 uScanColor;
const float SQ = ${f(SQUARE)};
vec3 fromScreen(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 toScreen(vec3 c) { c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
// A little noise, less than one step of a screen's 256, so slow changes of light have no bands.
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }
float bar(float x) { float d = (x - uScan.x) / uScan.y; return uScan.z * exp(-d * d); }
vec3 wall(vec2 at) { vec2 d = (at - uSpot.xy) / uSpot.zw; float k = exp(-dot(d, d)); return uRoom * mix(vec3(1.), uPool.rgb, uPool.a * k) + uGlow.rgb * uGlow.a * .16 * exp(-dot(d, d) * 2.2); }
/** How light the squares are around a place, seen through a small window: crisp nearby, one even color far away. The bishop's own color is 1. */
float squares(vec2 p, vec2 w) { w = max(w / SQ, vec2(1e-3)); p = p / SQ; vec2 i = 2. * (abs(fract((p - .5 * w) * .5) - .5) - abs(fract((p + .5 * w) * .5) - .5)) / w; return .5 + .5 * i.x * i.y; }
float calm(float x) { return smoothstep(uCalm.x, uCalm.y, x); }
`

export const solidVert = `#version 300 es
${common}
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec4 aUp; // and what it's made of
layout(location = 2) in vec4 aMore; // where in a picture or, for something turned, where its axis is. Then how it moves, and how much.
uniform mat4 uSee;
uniform vec4 uStand; // where the thing stands, and which way round
uniform vec2 uLean; // how far it leans over while it's pushed
uniform sampler2D uBake;
uniform ivec2 uBakeSize; // columns, and rows of one part
uniform float uFlip, uTime;
// Centroid: along an outline, a dot that's only partly covered must not look at what lies outside of it.
centroid out vec3 vAt, vUp;
centroid out vec4 vGot; // how much it gets from the large lamp, the left one, the right one and the open room
centroid out float vLow; // and from the board
centroid out vec2 vUv;
flat out int vGlaze;
float part(int k) { float v = texelFetch(uBake, ivec2(gl_VertexID % uBakeSize.x, gl_VertexID / uBakeSize.x + k * uBakeSize.y), 0).r; return v * v; }
void main() {
  vGot = vec4(part(0), part(1), part(2), part(3)); vLow = part(4);
  vec3 p = aAt;
  p.y += (p.y - ${f(VOICE)}) * aMore.w * sin(uTime * .9 + aMore.z);
  vAt = p * vec3(uStand.w, 1., uStand.w); vUp = aUp.xyz * vec3(uStand.w, 1., uStand.w); vUv = aMore.xy; vGlaze = int(aUp.w + .5);
  gl_Position = uSee * vec4((vAt + uStand.xyz + vec3(uLean.x, 0., uLean.y) * p.y) * vec3(1., uFlip, 1.), 1.);
}`

export const solidFrag = `#version 300 es
${common}
${lamp('WIDE', shine.wide)}
${lamp('THIN', shine.thin)}
centroid in vec3 vAt, vUp;
centroid in vec4 vGot;
centroid in float vLow;
centroid in vec2 vUv;
flat in int vGlaze;
uniform float uFlip;
uniform vec3 uEye; // seen from where the thing stands
uniform vec4 uStand;
uniform vec2 uAhead; // which way someone looks, along the board
uniform vec3 uKey, uLeft, uRight, uOpen, uBelow; // the lamps, the open room, and what the board gives back
uniform vec3 uPaper; // how light a flat sheet is
uniform vec3 uBox; // the large lamp, as it shows in the polish: far brighter than what it lights
uniform vec3 uAir[2]; // the wall and the ceiling, as they show in the polish
uniform vec4 uRim; // what an outline takes on
uniform float uEdge; // and how narrow that is: 1 goes halfway in
uniform vec4 uGlaze[16]; // color, and how matte: 8 for White's side, 8 for Black's
uniform float uVeil; // 1 = gone into the wall behind it
uniform sampler2D uPicture;
uniform sampler2D uBehind; // everything that's drawn already, for glass
uniform float uBlur; // how far frosted glass spreads it, in dots of the screen
uniform sampler2DArray uStone;
uniform float uVeins; // a trace of marble in the light pieces
out vec4 color;
/** How much of a lamp is seen in a direction: 0 outside of it, 1 well inside. \`fade\` lets it get darker towards the right, the way light falls off on the cloth of a studio lamp. */
float seen(vec3 from, vec3 way, vec3 at, vec3 n, vec3 u, vec3 v, float soft, float fade) {
  vec3 s = vec3(uStand.w, 1., uStand.w); at *= s; n *= s; u *= s; v *= s;
  float d = dot(way, n), gap = dot(at - from, n);
  if (d > -1e-3 || gap > 0.) return 0.;
  vec3 q = from + way * (gap / d) - at;
  vec2 o = vec2(dot(q, u), dot(q, v)), k = abs(o);
  vec2 inside = 1. - smoothstep(vec2(1. - soft), vec2(1. + soft), k);
  return inside.x * inside.y * mix(1., pow(clamp(.5 - o.x * .5, 0., 1.), 1.6), fade);
}
void main() {
  vec3 n = normalize(vUp), see = normalize(vAt - uEye);
  if (dot(n, see) > 0.) n = normalize(n - see * dot(n, see) * 1.02); // Seen just past an edge.
  float soft = length(fwidth(n)) * 1.4, facing = mix(max(dot(n, -see), 1e-3), .62, smoothstep(.35, 1.1, soft)); // An edge finer than a dot of the screen shows the average of what it has.
  vec3 way = reflect(see, n);
  // One half of every piece is ivory and the other ebony, and the two run into each other. Usually only one of them is seen.
  vec2 off = vAt.xz - (vGlaze < 5 ? vUv * uStand.w : vec2(0.));
  float black = vGlaze < 5 ? smoothstep(-.12, .12, -off.y / max(length(off), .12)) : 1. - smoothstep(-.2, .2, n.z);
  vec4 g = mix(uGlaze[vGlaze], uGlaze[vGlaze + 8], black);
  vec3 lit = uKey * vGot.x + uLeft * vGot.y + uRight * vGot.z + uOpen * vGot.w + uBelow * vLow;
  // The room in the polish: the squares below, the wall around, the ceiling, and the lamps.
  float up = way.y, down = vAt.y / max(-up, .02);
  vec2 floorAt = (vAt.xz + uStand.xz + way.xz * min(down, 60.)) * uSeat.z + uSeat.xy;
  vec3 board = mix(uSquare[0], uSquare[1], squares(floorAt, vec2(.25 + down * (.12 + soft + g.w))));
  vec3 room = mix(mix(board * .8, uAir[0], smoothstep(8., 60., down) * .85), mix(uAir[0], uAir[1], smoothstep(0., .8, up)), smoothstep(-.34 - g.w, .1 + g.w * .5, up));
  room += uBox * (seen(vAt, way, WIDE_AT, WIDE_N, WIDE_U, WIDE_V, soft + .04 + g.w * .8, .85) + .55 * seen(vAt, way, THIN_AT, THIN_N, THIN_U, THIN_V, soft * 4. + .35 + g.w, 0.));
  float once = 1. - facing, gloss = (.045 + .955 * once * once * once * once * once) * mix(1., .05, max(0., g.w * 1.25 - .25)), shut = mix(smoothstep(0., .35, vGot.w * (n.y < 0. ? 1.6 : 1.)), 1., .25);
  vec3 c;
  if (vGlaze == 1) c = g.rgb * (room * 1.05 + lit * .3); // Brass is nearly all mirror.
  else {
    vec3 body = vGlaze == 6 ? fromScreen(texture(uPicture, vUv).rgb) * g.rgb : g.rgb;
    if (vGlaze == 0 && uVeins > 0.) { vec2 uv = vec2(atan(off.x, off.y) * .11 + .5, vAt.y * .062 + .1); body *= mix(vec3(1.), texture(uStone, vec3(uv, 1.)).rgb / textureLod(uStone, vec3(.5, .5, 1.), 16.).rgb, uVeins * (1. - black)); }
    c = vGlaze == 5 || vGlaze == 6 ? body * uPaper * (.32 + .68 * vGot.x) * (.55 + .45 * vGot.w) : body * lit * (1. - gloss) + room * gloss * shut;
  }
  float right = dot(n.xz, vec2(-uAhead.y, uAhead.x)); // In the evening the light comes from the left only.
  if (uDusk > 0.) c *= mix(1., mix(.13, 1.1, 1. - smoothstep(-.55, .5, right + .12 * max(0., 1. - vGot.x))), uDusk);
  // Where a piece turns away from whoever looks, it takes on what's beside it. Those are the outlines of the two faces.
  float ahead = dot(way, vec3(uAhead.x, 0., uAhead.y));
  float run = uRim.a * pow(once, uEdge) * pow(smoothstep(.3, 1., ahead), .9) * mix(.55, 1., smoothstep(-.4, .1, up)) * (1. - smoothstep(.55, 1., g.w)) * (1. - smoothstep(.9, .999, n.y)) * (1. - uDusk * smoothstep(-.3, .5, right) * .92);
  c = mix(c, uRim.rgb, vGlaze == 1 ? run * .5 : min(run, 1.));
  c += uGlow.rgb * uGlow.a * g.rgb * (.1 + .3 * pow(once, 1.5));
  c += uScanColor * bar(vAt.x * -uAhead.y + vAt.z * uAhead.x + dot(uStand.xz, vec2(-uAhead.y, uAhead.x))) * (g.rgb * .6 + .25 * gloss * 4.);
  if (vGlaze == 7) {
    vec2 size = vec2(textureSize(uBehind, 0));
    c = vec3(0.);
    for (int i = 0; i < 24; i++) { float a = float(i) * 2.39996; vec4 b = textureLod(uBehind, (gl_FragCoord.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 24.) * uBlur) / size, max(0., log2(uBlur * .3))); c += fromScreen(b.rgb + toScreen(uRoom) * (1. - b.a)); }
    // The ground surface catches some of the light itself. Along the edges a pane is clear, and gathers light and color.
    float edge = smoothstep(.02, .35, length(vec2(fwidth(n.x) + fwidth(n.y), 1. - pow(abs(n.z), .5))));
    c = mix(c / 24. * .86 + lit * .13, uRim.rgb * .35 + uAir[0] * .75, edge * .8) + uBox * .02 * seen(vAt, way, WIDE_AT, WIDE_N, WIDE_U, WIDE_V, .9, .5);
  }
  // Bright places end softly, as on film.
  c = mix(c, 1. - .28 * exp(-(c - .72) / .28), step(.72, c));
  float here = 1. - uVeil;
  // What the board mirrors is drawn upside down, and gets lost the higher up it is.
  color = vec4(toScreen(c) + (uFlip > 0. ? grain(gl_FragCoord.xy) / 255. : 0.), 1.) * here * (uFlip > 0. ? 1. : exp(-vAt.y * vAt.y / 9.));
}`

export const roomVert = `#version 300 es
layout(location = 0) in vec2 aAt;
out vec2 vAt;
void main() { vAt = aAt; gl_Position = vec4(aAt, .9999, 1.); }`

export const roomFrag = `#version 300 es
${common}
in vec2 vAt;
uniform mat4 uBack; // from the screen to the room
uniform vec3 uFrame, uLetters, uBrass, uMarked;
uniform vec3 uShare[4]; // how much each lamp and the open room do on the board
uniform vec3 uReach; // how far the lamp reaches, how light it is beyond that, and how polished the board is
uniform vec2 uHaze; // from where to where the far end goes over into the wall
uniform vec2 uSmear; // how far the board goes by while a camera's shutter is open
uniform vec3 uMark[3]; // squares with a tint of brass, for the last move: where, and how much
uniform vec4 uThing[${SHADOWS}]; // where on the board things stand, and how much of a shadow they have
uniform sampler2D uFall0, uFall1, uFall2, uFall3; // the light around each of them
uniform sampler2D uMirror; // what the board mirrors
uniform sampler2D uGlyphs;
uniform sampler2DArray uStone; // dark marble, and light marble
uniform float uVeins; // how much of it is seen
uniform float uFar; // how far away the middle of the picture is
uniform float uHorizon;
uniform bool uBlack; // seen from Black's side
out vec4 color;
const float HALF = ${f(SQUARE * 4)}, EDGE = ${f(SQUARE * 4 + FRAME)}, THICK = ${f(THICK)};
vec4 got(sampler2D map, vec4 thing, vec2 q) {
  if (thing.z == 0.) return vec4(1.);
  vec2 k = clamp((q - thing.xy) * vec2(1., -1.) / ${f(GROUND.reach)}, -1., 1.), e = 1. - smoothstep(vec2(.8), vec2(1.), abs(k));
  k = sign(k) * pow(abs(k), vec2(${f(1 / GROUND.near)})) * .5 + .5;
  return mix(vec4(1.), textureLod(map, k, 0.), e.x * e.y * thing.z);
}
/** How much of something that goes from -r to r is seen through a small window. */
float within(vec2 d, float r, vec2 w) { vec2 k = clamp((r + .5 * w - abs(d)) / w, 0., 1.); return k.x * k.y; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3. - 2. * u); return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), u.x), u.y); }
/** How the stone differs from its own average: 1 where it doesn't. */
vec3 cut(vec2 cell, vec2 at, vec2 dx, vec2 dy) {
  if (uVeins == 0.) return vec3(1.);
  const float PART = .36;
  float turn = floor(hash(cell + 5.) * 4.), layer = mod(cell.x + cell.y, 2.) < .5 ? 1. : 0.;
  mat2 m = turn < 1. ? mat2(1., 0., 0., 1.) : turn < 2. ? mat2(0., 1., -1., 0.) : turn < 3. ? mat2(-1., 0., 0., -1.) : mat2(0., -1., 1., 0.);
  vec2 uv = (m * (at - .5) + .5) * PART + vec2(hash(cell + 11.), hash(cell + 17.)) * (1. - PART);
  vec3 all = textureLod(uStone, vec3(.5, .5, layer), 16.).rgb;
  return mix(vec3(1.), textureGrad(uStone, vec3(uv, layer), m * dx * PART, m * dy * PART).rgb / all, uVeins);
}
/** The letters and numbers in the frame. They stand upright for whoever sits there. */
float sign_(vec2 q, vec2 dx, vec2 dy) {
  vec2 k = abs(q), cell; float row;
  if (max(k.x, k.y) < HALF || min(k.x, k.y) > HALF) return 0.;
  bool side = k.x > k.y; float mid = HALF + ${f(FRAME * 0.52)}, along = side ? -q.y : q.x, n = floor(along / SQ) + 4.;
  if (n < 0. || n > 7.) return 0.;
  vec2 o = side ? vec2(q.x - sign(q.x) * mid, -q.y - (n - 3.5) * SQ) : vec2(q.x - (n - 3.5) * SQ, -(q.y - sign(q.y) * mid));
  if (!side && q.y < 0.) o = -o; // For whoever sits across.
  if (uBlack) n = 7. - n;
  const float S = 2.5;
  o = o / S + .5;
  if (min(o.x, o.y) < 0. || max(o.x, o.y) > 1.) return 0.;
  vec2 g = vec2(mod(n, 4.), floor(n / 4.) + (side ? 2. : 0.));
  return textureGrad(uGlyphs, (g + vec2(o.x, 1. - o.y)) / 4., dx / S / 4., dy / S / 4.).r;
}
/** The wall is the page's own ground, and words can stand between it and the board. So where the wall is seen, only the light on it is drawn. \`much\` is how much of the picture hides what's behind it. The grain is a little coarser than elsewhere, because light falls off so slowly on a wall that the steps would show. */
vec4 over(vec3 c, float much) {
  vec3 to = toScreen(c) + grain(gl_FragCoord.xy) / 105., room = toScreen(uRoom), less = 1. - to / max(room, 1e-3);
  float a = max(much, clamp(max(less.r, max(less.g, less.b)), 0., 1.));
  return vec4(max(to - room * (1. - a), 0.), a);
}
void main() {
  vec4 a = uBack * vec4(vAt, -1., 1.), b = uBack * vec4(vAt, 1., 1.);
  vec3 from = a.xyz / a.w, way = normalize(b.xyz / b.w - from), back = wall(vAt), c = back;
  float much = 0.;
  if (way.y < -1e-4) {
    // On the board, seen from the seat of whoever looks.
    vec2 o = from.xz * uSeat.z + uSeat.xy, d = way.xz * uSeat.z;
    float t = -from.y / way.y, depth = t * length(way.xz);
    vec2 q = o + d * t, dx = dFdx(q), dy = dFdy(q), w = abs(dx) + abs(dy), seat = q - uSeat.xy;
    w = w * (1. + 2.2 * smoothstep(1.15, 3., depth / uFar)) + abs(uSmear); // Far away the lens lets it go soft.
    vec2 cell = floor(q / SQ), at = q / SQ - cell;
    float light = squares(q, w), fine = 1. - smoothstep(.4, 2.4, max(w.x, w.y)), high = max(w.x, w.y);
    // Every square is its own cut of marble, taken from another part of the block and turned another way, so veins end at the joints.
    vec3 vein = cut(cell, at, dx / SQ, dy / SQ) * (1. + (hash(cell + 3.) - .5) * mix(.16, .05, light));
    vec3 stone = mix(uSquare[0], uSquare[1], light) * vein;
    for (int i = 0; i < 3; i++) if (uMark[i].z > 0.) stone = mix(stone, uMarked * vein, uMark[i].z * within(q - uMark[i].xy, SQ * .5, w) * .62);
    vec2 joint = clamp((.022 + .5 * w - abs(fract(q / SQ + .5) - .5) * SQ) / w, 0., 1.) * min(vec2(1.), .044 / w * 2.);
    stone *= 1. - .3 * max(joint.x, joint.y);
    // Around the squares a line of brass, and the frame.
    vec2 k = abs(q); float out_ = max(k.x, k.y), one = max(high, 1e-3), rail = clamp((out_ - HALF) / one + .5, 0., 1.);
    if (rail > 0. && uSeat.w > 0.) {
      vec3 wood = uFrame * (1. + (cloud(q * .5) - .5) * .06 * fine);
      wood = mix(wood, uLetters, sign_(q, dx, dy) * .9);
      wood = mix(wood, uBrass, clamp((.09 + .5 * one - abs(out_ - HALF - .13)) / one, 0., 1.) * min(1., .18 / one));
      stone = mix(stone, wood, rail * uSeat.w);
    }
    // The light that gets there: what the pieces leave of each lamp, the lamp's own reach, and the light of an answer.
    vec4 v = got(uFall0, uThing[0], q) * got(uFall1, uThing[1], q) * got(uFall2, uThing[2], q) * got(uFall3, uThing[3], q);
    vec3 on = (uShare[0] * v.x + uShare[1] * v.y + uShare[2] * v.z + uShare[3] * v.w) * mix(uReach.y, 1., exp(-dot(seat, seat) / (uReach.x * uReach.x)));
    on *= mix(1., mix(.4, 1., 1. - smoothstep(-14., 9., seat.x * uSeat.z)), uDusk); on += uGlow.rgb * uGlow.a * exp(-dot(seat, seat) / 190.) * v.w;
    c = stone * on; much = 1.;
    // What's mirrored: the wall, and the pieces that stand on it. The stone is honed, so it's soft, and more so the higher up it is.
    vec2 s = vAt * .5 + .5;
    vec4 m = textureLod(uMirror, s, 1.); float blur = 1. - m.a, sum = 1.; vec2 step_ = (.8 + 4.5 * blur) / vec2(textureSize(uMirror, 0));
    for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472 + .5; vec2 o = vec2(cos(a) * .8, sin(a) * 1.5); m += textureLod(uMirror, s + step_ * o, .8 + 1.8 * blur) * .7; sum += .7; }
    m /= sum;
    float once = 1. + way.y, shine = uReach.z * (.04 + .96 * once * once * once * once * once) * mix(1., .45, rail);
    vec3 there = mix(wall(vec2(vAt.x, 2. * uHorizon - vAt.y)), fromScreen(m.rgb / max(m.a, 1e-3)), m.a);
    c = mix(c, there, shine);
    c += uScanColor * bar(seat.x) * stone * .5;
    // The board's edge, and the table it lies on.
    if (out_ > EDGE - one && uSeat.w > 0.) {
      vec2 edge = vec2(EDGE), into = (sign(o) * edge - o) / d; // Where a line of sight gets to its sides.
      if (abs(o.x) < EDGE || o.x * d.x > 0.) into.x = -1.; if (abs(o.y) < EDGE || o.y * d.y > 0.) into.y = -1.;
      float in_ = max(into.x, into.y), low = from.y + way.y * in_, t2 = -(from.y + THICK) / way.y;
      vec2 hit = o + d * in_, r = o + d * t2, gap = max(abs(r + vec2(-.5, .4)) - edge, 0.);
      float near_ = length(gap), shade = 1. - .5 * exp(-near_ / .9) - .22 * exp(-near_ / 6.);
      vec3 table = back * shade; much = 1. - uSeat.w * clamp((out_ - EDGE) / one + .5, 0., 1.);
      if (in_ > 0. && low < 0. && low > -THICK && (in_ == into.y ? abs(hit.x) : abs(hit.y)) <= EDGE) { table = uFrame * (.42 + .3 * smoothstep(-THICK, 0., low)) * uShare[0] * 1.7; much = 1.; }
      c = mix(c, mix(c, table, uSeat.w), clamp((out_ - EDGE) / one + .5, 0., 1.));
    }
    float gone = max(smoothstep(uHaze.x, uHaze.y, depth / uFar), 1. - calm(vAt.x));
    c = mix(c, back, gone); much *= 1. - gone;
  }
  color = over(c, much);
}`
