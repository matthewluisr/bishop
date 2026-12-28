import { THICK } from './inks'
import { BOX, isSame, WIDE, type Ink, type Inks, type Kind } from './maps'
import { CROWN, FIELD, FORM, MIDDLE, fieldOf, type Shape } from './shapes'

/*
 * The water. It's a real flow, worked out on the graphics card: a grid of speeds that carry themselves along, pushed by slow swirls and by whoever stirs it, turned aside by the edge of a form, and kept free of springs and drains by a pressure that's solved anew in every step.
 * The flow doesn't carry the ink itself, because fine threads would be a blur after a few seconds. It carries where to look: for each point of a half, how far its ink has come from its place in the picture. The picture is a photo of real ink, so its threads stay as sharp as they are, however long the water moves.
 * That memory is kept twice, half a turn apart. Each copy starts from the picture itself, is carried off, and fades out before it's stretched too far, while the other one is at its clearest. So the ink flows outwards for as long as anyone looks, never the same way twice, and always keeps its form.
 * The edge of a form is drawn from the form, so it's sharp on any screen. Everything is in pixels of the canvas, from its top left corner, with a margin around it.
 */

/** Where the two halves stand: the left one's origin, the right one's (it looks the other way), their top, and how many pixels a unit has. */
export interface Place { l: number; r: number; y: number; u: number }
/** What one step has to know. */
export interface Step {
  place: Place; /** Where they stood a step ago. */ before: Place
  /** How far the change from one form to the next has come, now and a step ago. */ k: number; was: number
  /** The ink can't get into the form. Thin lines don't hold it back: they're windows, and it flows behind them. */ walls: boolean
  /** Where the pointer is, and how fast it goes. */ pointer: [x: number, y: number, vx: number, vy: number]
  /** The photos that are being checked (middle and half their size), and how fast the ink turns around them. */ photos: number[]; whirl: number
  /** How lively the water is on its own, and how fast the ink drifts off, in pixels and in units per second. */ stir: number; seep: number
  /** How soon the ink is back in its place, from 0 to 1. */ haste: number
}
/** Points around a front: how far it has come in that direction. */
export const ROUND = 96
/** How many parts of a page can ask for clear water behind their words. */
export const QUIET = 4
export interface View {
  place: Place; k: number
  /** How far each ink has come in, from `0`, clear water, to `1`. */ ink: [number, number]
  /** How far the picture that goes and the one that comes are away from their place, in units towards the middle. */ slide: [number, number]
  /** `1` is the ink as it is. Less makes it a calm veil, more tears it into threads. */ grain: number
  /** No ink gets past these lines: left, top, right and bottom. `fades`: over how long a way it dissolves before them. */ rim: [number, number, number, number]; fades: number
  /** Words with only thin ink behind them (middle and half the size of each). */ quiet: Float32Array
  /** Colors: what the inks say now and what they say next, in the mode that shows now and in the one that's coming. 72 numbers, as `colors()` gives them. */ inks: Float32Array; papers: number[]; night: [number, number]
  /** How far what they say next has spread from the middle, in pixels. */ told: number
  /** A front that runs over the page. `kind`: 1 is ink that comes and goes and takes the old picture along, 2 brings the other mode. */ front: { kind: 0 | 1 | 2; x: number; y: number; wide: number; round: Float32Array }
  /** A ring where someone pressed. */ ring: [x: number, y: number, r: number, much: number]
}
/** How finely the flow is worked out: its longer side, and the rounds for the pressure. */
export interface Grid { flow: number; rounds: number }
/** How many seconds a copy lasts. */
const TURN = 11
/** Points of the memory for each half. */
const CELLS = { w: 256, h: 152 }
/** The point each kind of ink drifts away from, and how much its height counts. */
const SOURCE: Record<Kind, [x: number, y: number, tall: number]> = { wing: [92, 58, 0.5], cloud: [92, 50, 0.5], plume: [-430, 55, 0.5], frame: [60, 53, 1] }

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; uniform vec2 view; uniform float dt, time;
`, f = (v: number) => v.toFixed(3)
const SIDES = `
uniform sampler2D from, to; uniform float k, turn; uniform vec2 parts; uniform vec4 place;
const vec4 BOX = vec4(${f(BOX.x)}, ${f(BOX.y)}, ${f(BOX.w)}, ${f(BOX.h)}), FORM = vec4(${f(FORM.x)}, ${f(FORM.y)}, ${f(FORM.w)}, ${f(FORM.h)}); const vec2 CELLS = vec2(${CELLS.w}, ${CELLS.h});
// Every half has a space of its own, in units, and looks to the right in it. A form is one thing for both, as it stands on the page.
vec4 unit(vec2 p, vec4 at) { return vec4(p.x - at.x, p.y - at.y, at.z - p.x, p.y - at.y) / at.w; }
vec2 whole(vec2 x, int s) { return vec2(s == 0 ? x.x : ${f(2 * MIDDLE)} - x.x, x.y); }
float pick(sampler2D f, vec2 x, int s) { return textureLod(f, (whole(x, s) - FORM.xy) / FORM.zw, 0.).x; }
// Where a half ends in the middle, if it does. Above the ball both run on, and into each other, half and half in the middle.
float ends(vec2 x, float part) { return part > .5 && x.y > ${f(CROWN)} ? ${f(MIDDLE)} - x.x : 40.; }
float blend(vec2 x, float part) { float a = max((${f(CROWN)} - x.y) * 1.3, 1e-3); return part > .5 && x.y <= ${f(CROWN)} ? smoothstep(a, -a, x.x - ${f(MIDDLE)}) : 1.; }
// How far the change has come at a place. It runs through the picture unevenly, like something that melts.
float melted(vec2 x, float k) { return smoothstep(0., 1., k * 1.6 - .3 - .3 * sin(x.x * .061 + 1.7 * sin(x.y * .043 + .8)) * cos(x.y * .057 - 1.1 * sin(x.x * .037))); }
// How far a point is outside of a form, in units. Between two forms only what's near an edge counts.
float mixed(float a, float b, float m) { return mix(5. * tanh(a * .2), 5. * tanh(b * .2), m); }
float inside(vec2 x, int s, float k) { float b = min(pick(to, x, s), ends(x, parts.y)); return k >= 1. ? b : mixed(min(pick(from, x, s), ends(x, parts.x)), b, melted(whole(x, s), k)); }
// How old the two copies are, in turns. It differs a little from place to place, so the picture never breathes as a whole.
vec2 age(vec2 x, int s, float turn) { float a = turn + .27 * sin(x.x * .047 + 2.3 * float(s) + 1.4 * sin(x.y * .035)) * cos(x.y * .05 - 1.7 * float(s)); return vec2(a, a + .5); }
`
const NOISE = `
vec2 luck(vec2 p) { uvec2 q = uvec2(ivec2(p)) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; return vec2(float(n), float(n * 3812015801u)) / 2147483648. - 1.; }
float noise(vec2 p) {
  vec2 i = floor(p), g = fract(p), f = g * g * g * (g * (g * 6. - 15.) + 10.);
  return mix(mix(dot(luck(i), g), dot(luck(i + vec2(1, 0)), g - vec2(1, 0)), f.x), mix(dot(luck(i + vec2(0, 1)), g - vec2(0, 1)), dot(luck(i + vec2(1, 1)), g - vec2(1, 1)), f.x), f.y);
}
`
const PASSES = {
  /** A slow swirl everywhere. It changes so slowly from place to place that a few points are enough. */
  drift: `${NOISE}uniform float stir; out vec4 o;
  float swirl(vec2 x) { float T = time * .05; return noise(x + vec2(T, -T * .7)) + .42 * noise(x * 2.1 + vec2(-T, T) * 1.6) + .5 * noise(x * .45 + vec2(-T, T)); }
  void main() { vec2 s = uv * view / (view.y * .42); float e = .1; o = vec4(stir * vec2(swirl(s + vec2(0, e)) - swirl(s - vec2(0, e)), swirl(s - vec2(e, 0)) - swirl(s + vec2(e, 0))) / (2. * e), 0, 1); }`,
  /** What the flow has to know about the form: how far its edge is, which way the ink lies, and how fast the edge moves. */
  shore: `${SIDES}uniform float was, walls; out vec4 o;
  float at(vec2 p, float k) { vec4 h = unit(p, place); float a = inside(h.xy, 0, k), b = inside(h.zw, 1, k), c = max(3. - abs(a - b), 0.) / 3.; return (max(a, b) + c * c * .75) * place.w; }
  void main() {
    if (walls < .5) { o = vec4(1e3, 0, 0, 0); return; }
    vec2 p = uv * view; float e = view.y / 90., d = at(p, k); vec2 n = vec2(at(p + vec2(e, 0), k) - at(p - vec2(e, 0), k), at(p + vec2(0, e), k) - at(p - vec2(0, e), k));
    o = vec4(d, n / max(length(n), 1e-4), clamp((d - at(p, was)) / dt, -500., 500.) * .4); // A part of the ink dissolves where a form opens up. If all of it had to move out of the way, the picture would take long to find itself again.
  }`,
  push: `uniform sampler2D vel, shore, drift; uniform vec4 pointer, photos[2]; uniform float whirl; out vec4 o;
  void main() {
    vec2 p = uv * view, v = texture(vel, uv - dt * texture(vel, uv).xy / view).xy, r = p - pointer.xy; vec4 g = texture(shore, uv);
    v += (texture(drift, uv).xy - v) * (1. - exp(-dt * .9)) + pointer.zw * exp(-dot(r, r) / 8100.) * dt * 7.;
    if (whirl > 0.) for (int i = 0; i < 2; i++) {
      vec4 f = photos[i]; if (f.z <= 0.) continue;
      vec2 a = p - f.xy, b = abs(a) - f.zw; float away = length(max(b, 0.)) + min(max(b.x, b.y), 0.), way = i == 0 ? 1. : -1.;
      v += (whirl * way * normalize(vec2(-a.y * f.z / f.w, a.x * f.w / f.z) + 1e-4) - v) * (1. - exp(-dt * 4. * smoothstep(f.z * .8, 0., away)));
    }
    vec2 wall = -g.w * g.yz; v += g.yz * max(0., dot(wall - v, g.yz)) * smoothstep(view.y / 110., 0., g.x);
    if (g.x < 0.) v = wall * smoothstep(-view.y * .06, 0., g.x);
    o = vec4(v, 0, 1);
  }`,
  springs: `uniform sampler2D vel; out vec4 o;
  void main() {
    ivec2 i = ivec2(gl_FragCoord.xy), z = textureSize(vel, 0) - 1; vec2 h = view / vec2(z + 1);
    #define V(d) texelFetch(vel, clamp(i + d, ivec2(0), z), 0).xy
    o = vec4(.5 * ((V(ivec2(1, 0)).x - V(ivec2(-1, 0)).x) * h.x + (V(ivec2(0, 1)).y - V(ivec2(0, -1)).y) * h.y), 0, 0, 1);
  }`,
  press: `uniform sampler2D prs, springs, shore; out vec4 o;
  void main() {
    ivec2 i = ivec2(gl_FragCoord.xy), z = textureSize(prs, 0) - 1; float c = texelFetch(prs, i, 0).x, s = 0.;
    if (texelFetch(shore, i, 0).x < 0.) { o = vec4(0); return; } // Nothing gets out of a form, so what an edge pushes in there while it moves would add up without end. Once it's too much for the card, it would tear all the ink away.
    #define N(d) { ivec2 j = i + d; if (!(any(lessThan(j, ivec2(0))) || any(greaterThan(j, z)))) s += texelFetch(shore, j, 0).x < 0. ? c : texelFetch(prs, j, 0).x; }
    N(ivec2(1, 0)) N(ivec2(-1, 0)) N(ivec2(0, 1)) N(ivec2(0, -1))
    s = (s - texelFetch(springs, i, 0).x) * .25; o = vec4(abs(s) < 3e4 ? s : 0., 0, 0, 1); // The same goes for a drop that's closed in on all sides.
  }`,
  free: `uniform sampler2D vel, prs, shore; out vec4 o;
  void main() {
    ivec2 i = ivec2(gl_FragCoord.xy), z = textureSize(prs, 0) - 1; float c = texelFetch(prs, i, 0).x; vec4 g = texelFetch(shore, i, 0);
    #define Q(d) (any(lessThan(i + d, ivec2(0))) || any(greaterThan(i + d, z)) ? 0. : texelFetch(shore, i + d, 0).x < 0. ? c : texelFetch(prs, i + d, 0).x)
    vec2 v = texelFetch(vel, i, 0).xy - .5 * vec2(Q(ivec2(1, 0)) - Q(ivec2(-1, 0)), Q(ivec2(0, 1)) - Q(ivec2(0, -1))) / (view / vec2(z + 1));
    if (g.x < 0.) v = -g.w * g.yz * smoothstep(-view.y * .06, 0., g.x);
    o = vec4(clamp(v, -1500., 1500.), 0, 1);
  }`,
  /** The memory of one picture: how far the ink at each point has come, in units, for both copies. The left half of the texture is the left half of the picture. The photos have ink inside of the forms too, so there's always some right up to an edge. */
  carry: `${SIDES}uniform sampler2D vel, carried; uniform vec3 source; uniform vec4 before; uniform float turned, seep, wild; out vec4 o;
  vec4 was(vec2 x, int s) { vec2 q = clamp((x - BOX.xy) / BOX.zw, .5 / CELLS, 1. - .5 / CELLS); return textureLod(carried, vec2((q.x + float(s)) * .5, q.y), 0.); }
  vec2 onPage(vec2 x, int s, vec4 at) { return s == 0 ? at.xy + x * at.w : vec2(at.z - x.x * at.w, at.y + x.y * at.w); }
  void main() {
    int s = uv.x < .5 ? 0 : 1; vec2 x = BOX.xy + vec2(fract(uv.x * 2.), uv.y) * BOX.zw, look = s == 0 ? vec2(1) : vec2(-1, 1), p = onPage(x, s, place), v = look * texture(vel, p / view).xy / place.w; float away = smoothstep(0., 26., inside(x, s, k));
    v -= .2 * clamp(look * (p - onPage(x, s, before)) / (place.w * dt), -90., 90.) * away; // A half that moves leaves its ink behind a little.
    v += seep * away * normalize((x - source.xy) * vec2(1, source.z * smoothstep(0., 45., min(x.y - BOX.y, BOX.y + BOX.w - x.y))) + 1e-3); // Near the words and the top bar it only goes sideways.
    v *= wild; o = was(x - v * dt, s) + vec4(v, v) * dt; if (!(dot(o, o) < 1e5)) o = vec4(0); // Whatever happens, it finds its way back.
    vec2 a = floor(age(x, s, turn)) - floor(age(x, s, turned)); if (a.x > 0.) o.xy = vec2(0); if (a.y > 0.) o.zw = vec2(0);
  }`,
  show: `${SIDES}uniform sampler2D carried, gone, oldL, oldR, inkL, inkR, veil; uniform vec2 scr, night, ink, slide, blur, veils; uniform float margin, fades, told, lod, px, same, grain, grows, round[${ROUND}]; uniform vec3 inks[24], papers[2], rings[2]; uniform vec4 front, ring, rim, quiet[${QUIET}], both[4]; out vec4 o;
  // The memory without corners between its points (a cubic B-spline, in four reads).
  vec4 far(sampler2D m, vec2 x, int s) {
    vec2 q = clamp((x - BOX.xy) / BOX.zw * CELLS, vec2(1.5), CELLS - 1.5), c = floor(q - .5) + .5, f = q - c, g = 1. - f, a = g * g * g / 6., b = (4. - 6. * f * f + 3. * f * f * f) / 6., e = f * f * f / 6., d = 1. - a - b - e, m0 = a + b, m1 = d + e, i = c - 1. + b / m0, j = c + 1. + e / m1;
    #define R(A, B) textureLod(m, vec2(((A) / CELLS.x + float(s)) * .5, (B) / CELLS.y), 0.)
    return m1.y * (m0.x * R(i.x, j.y) + m1.x * R(j.x, j.y)) + m0.y * (m0.x * R(i.x, i.y) + m1.x * R(j.x, i.y));
  }
  // The threads are carried along, and the cloud they belong to lags behind. So a thread that's carried off thins out like the ink around it, and the ink can flow away from the form for hours without ever leaving it.
  // Two copies on top of each other look duller than one, so what's lost is given back.
  float lay(sampler2D t, vec2 x, vec4 far, vec2 w) {
    vec4 at = (vec4(x, x) - far - BOX.xyxy) / BOX.zwzw; vec2 e = far.xy - far.zw, mean = (far.xy * w.x + far.zw * w.y) / (w.x + w.y + 1e-4), own = (x - mix(.6, .8, grows) * mean - BOX.xy) / BOX.zw;
    float even = inversesqrt(dot(w, w) + 2. * w.x * w.y * exp(-dot(e, e) * .35) + 1e-4), g = grain - 1., soft = lod + 5.5, c = textureLod(t, own, soft).x * smoothstep(0., .03, own.x);
    vec2 a = vec2(textureLod(t, at.xy, lod).x, textureLod(t, at.zw, lod).x), b = vec2(textureLod(t, at.xy, soft).x, textureLod(t, at.zw, soft).x), much = min((c + .05) / (b + .05), vec2(2.5));
    return clamp(c * (1. - .75 * max(g, 0.)) + dot((a - b) * much, w) * even * (1. + (g > 0. ? 1.1 : .8) * g), 0., 1.);
  }
  // How thick the ink of one half lies, at a point in its own space.
  float much(vec2 x, int s, float m, float in_) {
    vec2 b = max(BOX.xy - x, x - BOX.xy - BOX.zw); float past = max(b.x, b.y); if (in_ <= 0. || past > 24.) return 0.; // Ink that drifts out of its photo thins out behind it.
    vec2 a = fract(age(x, s, turn)), w = smoothstep(vec2(.04), vec2(.5), a) * smoothstep(vec2(.96), vec2(.5), a); w *= w; vec4 come = far(carried, x, s), near = come + slide.y * vec4(1, 0, 1, 0); float v = s == 0 ? lay(inkL, x, near, w) : lay(inkR, x, near, w);
    if (k < 1.) { vec4 old = (same > .5 ? come : far(gone, x, s)) + slide.x * vec4(1, 0, 1, 0); v = mix(s == 0 ? lay(oldL, x, old, w) : lay(oldR, x, old, w), v, m); }
    // It comes in from outside, dense threads ahead of thin ones. Around a photo it comes out from behind it.
    if (in_ < 1.) { float r = mix(-26., grows > .5 ? 150. : BOX.z + 60., in_), at = grows > .5 ? length(x - vec2(60, 53)) : x.x - BOX.x; v *= 1. - smoothstep(r - 34., r, at - 40. * (v - .4) + 6. * sin(x.y * .09 + float(s) * 2.)); }
    return v * v * smoothstep(24., 0., past) * ${THICK};
  }
  // The same edge again, further and further out.
  float folds(float d, vec3 a) { if (a.x <= 0. || d < 0.) return d; float n = floor(d / a.x), e = d - n * a.x; return n >= a.z ? d - a.z * a.x : min(e, a.x - a.y * (1. - .14 * n) - e); }
  float drawn(vec2 x, int s, float m) { float b = min(folds(pick(to, x, s), rings[1]), ends(x, parts.y)); return k >= 1. ? b : mixed(min(folds(pick(from, x, s), rings[0]), ends(x, parts.x)), b, m); }
  vec3 tint(vec2 c, int mode, int says) {
    float D = c.x + c.y, r = c.y / max(D, 1e-4), a = smoothstep(0., 1., r * 2.), b = smoothstep(0., 1., r * 2. - 1.), blue = r < .5 ? 8. * r * (1. - 2. * r) : 0.; int i = mode * 12 + says * 6; blue *= min(1., 9. * distance(inks[i], inks[i + 1])); D = 4.6 * tanh(D / 4.6) * (1. - 1.5 * r * (1. - r));
    vec3 S = r < .5 ? mix(inks[i], inks[i + 2], a) : mix(inks[i + 2], inks[i + 1], b), L = r < .5 ? mix(inks[i + 3], inks[i + 5], a) : mix(inks[i + 5], inks[i + 4], b);
    if (night[mode] < .5) return papers[mode] * exp(-(mix(L, S, smoothstep(0., 2.4, D)) + vec3(0, 0, .16 * blue)) * D);
    float q = 1. - exp(-D); return 1. - (1. - papers[mode]) * (1. - (S * q * .95 + (L - S) * max(q - .72, 0.) * 2.4) * vec3(1, 1, 1. - .12 * blue));
  }
  // Inside of both ovals.
  float lens(vec2 X, vec4 a, vec4 b) { if (a.z <= 0.) return 0.; float r = max(length((X - a.xy) / a.zw), length((X - b.xy) / b.zw)); return smoothstep(1.02, .98, r); }
  float reach(vec2 v) { float a = fract(atan(v.y, v.x) / 6.2831853) * ${ROUND}., i = floor(a + .5), f = a - i + .5; int j = int(i); return .5 * (1. - f) * (1. - f) * round[(j + ${ROUND - 1}) % ${ROUND}] + (.5 + f * (1. - f)) * round[j % ${ROUND}] + .5 * f * f * round[(j + 1) % ${ROUND}]; }
  void main() {
    vec2 at = vec2(uv.x, 1. - uv.y) * scr, p = at + margin, c = vec2(0); vec4 h = unit(p, place); vec2 X = whole(h.xy, 0);
    if (ink.x + ink.y > 0. && h.y > BOX.y - 24. && h.y < BOX.y + BOX.w + 24.) {
      float m = k < 1. ? melted(X, k) : 1.; vec2 d = vec2(drawn(h.xy, 0, m), drawn(h.zw, 1, m)), edge = clamp(d * place.w * px + .5, 0., 1.); float soft = mix(blur.x, blur.y, m);
      if (soft > .02) edge.x = smoothstep(-soft, soft, d.x);
      edge *= vec2(mix(blend(h.xy, parts.x), blend(h.xy, parts.y), m), mix(blend(h.zw, parts.x), blend(h.zw, parts.y), m));
      if (edge.x > 0.) c.x = much(h.xy, 0, m, ink.x) * edge.x;
      if (edge.y > 0.) c.y = much(h.zw, 1, m, ink.y) * edge.y;
      c = mix(c, vec2(.5 * (c.x + c.y)), mix(lens(X, both[0], both[1]), lens(X, both[2], both[3]), m));
      // The veil is a plume of its own. It comes in from the right and ends in the middle of what's clear.
      float over = mix(veils.x, veils.y, m) * (1. - edge.y);
      if (over > 0. && k > 0.) { vec4 far = far(carried, h.zw, 1); vec2 q = (vec2((h.z - 21.) * 2.5 - 96., (h.w - 46.) * 1.9 + 54.) - BOX.xy - far.xy) / BOX.zw; float v = textureLod(veil, q, lod + 1.1).x; c.y += over * v * v * 2.6 * ink.y; }
    }
    float D = c.x + c.y;
    if (D > 0.) {
      // Nothing is ever cut off by an edge: the ink has dissolved before it gets there, thin threads first.
      float ragged = 26. * (min(D, 1.4) - 1.4); vec4 e = smoothstep(rim - fades * vec4(0, 0, 1, 1), rim + fades * vec4(1, 1, 0, 0), at.xyxy + ragged * vec4(1, 1, -1, -1)); c *= e.x * e.y * (1. - e.z) * (1. - e.w); D = c.x + c.y;
      float hush = 0.; for (int i = 0; i < ${QUIET}; i++) { vec4 q = quiet[i]; if (q.z > 0.) { vec2 b = abs(at - q.xy) - q.zw; hush = max(hush, smoothstep(46., 6., length(max(b, 0.)))); } }
      if (hush > 0. && D > 0.) c *= mix(1., .3 * (1. - exp(-D / .3)) / D, hush);
    }
    int mode = 0;
    if (front.w > 0.) {
      vec2 v = at - front.xy; float r = length(v), R = reach(v), x = (R - r) / front.z, side = smoothstep(.3, .7, at.x / scr.x);
      if (front.w > 1.5) { if (x > 0.) mode = 1; } else c *= 1. - smoothstep(-.8, .8, x); // Between two pages it takes along what was there.
      // The front is thickest at its outer edge, and thins out behind it.
      float back = .5 + .5 * x, much = front.w > 1.5 ? 1.5 * exp(-x * x * 6.) : .8 * smoothstep(0., .07, back) * pow(max(1. - back, 0.), 1.7);
      c += much * vec2(1. - side, side);
    }
    vec3 col = tint(c, mode, 0);
    if (told > 0.) { float far = abs(p.x - .5 * (place.x + place.z)) + 26. * sin(p.y * .012 + 1.) + 14. * sin(p.y * .031); col = mix(col, tint(c, mode, 1), smoothstep(told, told - 150., far)); }
    if (ring.w > 0.) { float r = abs(length(at - ring.xy) - ring.z); col = mix(col, tint(vec2(1.4, 0), mode, 0), ring.w * smoothstep(1.6, .2, r)); }
    o = vec4(col + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1);
  }`,
}
type Pass = keyof typeof PASSES
interface Plane { t: WebGLTexture; b: WebGLFramebuffer; w: number; h: number }
type Value = number | number[] | Float32Array | { t: WebGLTexture }
/** A picture: its form, and the ink around it. */
export interface Look { shape: Shape; kind: Kind; inks: Inks }

/** Some browsers say nothing about a missing graphics card, but the name of what draws gives it away. Remote desktops are often like that. */
function drawnBySoftware(gl: WebGL2RenderingContext) {
  const plain = String(gl.getParameter(gl.RENDERER)), more = /^webkit/i.test(plain) && gl.getExtension('WEBGL_debug_renderer_info')
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(more ? String(gl.getParameter(more.UNMASKED_RENDERER_WEBGL)) : plain)
}

export class Water {
  private gl: WebGL2RenderingContext
  private programs = {} as Record<Pass, { p: WebGLProgram; at: Map<string, [WebGLUniformLocation, number]> }>
  private fields = new Map<Float32Array, WebGLTexture>(); private maps = new Map<string, WebGLTexture>()
  private look!: Record<'from' | 'to' | 'oldL' | 'oldR' | 'inkL' | 'inkR', { t: WebGLTexture }>
  /** What the two pictures are like, the old one first. */ private traits!: Record<'parts' | 'blur' | 'veils' | 'rings' | 'both', number[]> & { same: number; grows: number; sources: [number[], number[]] }
  private vel!: [Plane, Plane]; private prs!: [Plane, Plane]; private carried: [Plane, Plane]; /** The memory of the picture that's leaving. */ private gone: [Plane, Plane]; private springs!: Plane; private shore!: Plane; private drift!: Plane
  private W = 0; private H = 0; private w = 0; private h = 0; private px = 1; private time = 0; /** How often the copies have started again. */ private turn = 0.5
  readonly margin = 72

  /** Without a graphics card, the browser would work all this out on the processor. Then there's a still picture instead, unless `force` is set. */
  static async on(canvas: HTMLCanvasElement, force = false) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !force })
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) || (!force && drawnBySoftware(gl))) return null
    try { const water = new Water(gl); await water.translated(); return water } catch (e) { if (import.meta.env.DEV) console.warn(e); return null }
  }
  private parts: (readonly [Pass, WebGLProgram, WebGLShader])[]
  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const shader = (type: number, code: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); return s }
    const vertex = shader(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; out vec2 uv; void main() { uv = a * .5 + .5; gl_Position = vec4(a, 0, 1); }')
    // All of them are handed over first, so the browser can translate them side by side.
    this.parts = Object.entries(PASSES).map(([name, code]) => { const p = gl.createProgram(), s = shader(gl.FRAGMENT_SHADER, HEAD + code); gl.attachShader(p, vertex); gl.attachShader(p, s); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return [name as Pass, p, s] as const })
    const memory = (): [Plane, Plane] => [this.plane(CELLS.w * 2, CELLS.h, 4), this.plane(CELLS.w * 2, CELLS.h, 4)]; this.carried = memory(); this.gone = memory()
  }
  /** Asking for a program that isn't translated yet would hold up the page until it is, so it's only asked for when it's ready. */
  private async translated() {
    const gl = this.gl, ext = gl.getExtension('KHR_parallel_shader_compile')
    for (const [name, p, s] of this.parts) {
      while (ext && !gl.isContextLost() && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 16))
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(`${name}: ${gl.getShaderInfoLog(s) ?? ''}${gl.getProgramInfoLog(p) ?? ''}`)
      const at = new Map<string, [WebGLUniformLocation, number]>()
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name, type } = gl.getActiveUniform(p, i)!; at.set(name.replace('[0]', ''), [gl.getUniformLocation(p, name)!, type]) }
      this.programs[name] = { p, at }
    }
  }
  /** How many milliseconds it takes until everything asked for is drawn. The page can go on in the meantime. After `most`, it's not worth waiting for. */
  async took(most: number) {
    const gl = this.gl, from = performance.now(), end = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!end) return most
    while (performance.now() - from < most && gl.getSyncParameter(end, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise(r => setTimeout(r, 4))
    gl.deleteSync(end); return performance.now() - from
  }

  private texture(less: number) {
    const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, less); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, less === gl.NEAREST ? less : gl.LINEAR)
    for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE)
    return t
  }
  private plane(w: number, h: number, parts: 1 | 2 | 4, linear = true): Plane {
    const gl = this.gl, t = this.texture(linear ? gl.LINEAR : gl.NEAREST), b = gl.createFramebuffer()!, [inner, kind] = parts === 1 ? [gl.R16F, gl.RED] : parts === 2 ? [gl.RG16F, gl.RG] : [gl.RGBA16F, gl.RGBA]
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, kind, gl.HALF_FLOAT, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    return { t, b, w, h }
  }

  /** Fits the water to the screen. The memory belongs to the picture, so it stays as it is. */
  fit(w: number, h: number, px: number, { flow }: Grid) {
    const gl = this.gl, c = gl.canvas as HTMLCanvasElement
    this.w = w; this.h = h; this.px = px; this.W = w + 2 * this.margin; this.H = h + 2 * this.margin; c.width = Math.round(w * px); c.height = Math.round(h * px)
    const size = (n: number) => { const s = Math.min(1, n / Math.max(this.W, this.H)); return [Math.max(8, Math.round(this.W * s)), Math.max(8, Math.round(this.H * s))] as const }, [a, b] = size(flow)
    for (const p of [...(this.vel ?? []), ...(this.prs ?? []), this.springs, this.shore, this.drift]) if (p) { gl.deleteTexture(p.t); gl.deleteFramebuffer(p.b) }
    this.vel = [this.plane(a, b, 2), this.plane(a, b, 2)]; this.prs = [this.plane(a, b, 1, false), this.plane(a, b, 1, false)]; this.springs = this.plane(a, b, 1, false); this.shore = this.plane(a, b, 4); this.drift = this.plane(...size(120), 2)
  }

  private draw(name: Pass, to: Plane | null, values: Record<string, Value>) {
    const gl = this.gl, { p, at } = this.programs[name]; gl.useProgram(p); let n = 0
    for (const [key, v] of Object.entries(values)) {
      const u = at.get(key); if (!u) continue
      if (typeof v === 'number') gl.uniform1f(u[0], v)
      else if ('t' in v) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.uniform1i(u[0], n++) }
      else if (u[1] === gl.FLOAT) gl.uniform1fv(u[0], v)
      else if (u[1] === gl.FLOAT_VEC2) gl.uniform2fv(u[0], v)
      else if (u[1] === gl.FLOAT_VEC3) gl.uniform3fv(u[0], v)
      else gl.uniform4fv(u[0], v)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.b ?? null); gl.viewport(0, 0, to?.w ?? gl.drawingBufferWidth, to?.h ?? gl.drawingBufferHeight); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** The distances to the edge of a form, as a texture. */
  private field(s: Shape) {
    const all = fieldOf(s), known = this.fields.get(all); if (known) return known
    const gl = this.gl, t = this.texture(gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, FIELD.w, FIELD.h, 0, gl.RED, gl.FLOAT, all)
    this.fields.set(all, t); return t
  }
  /** A photo of ink. Several pictures can share one. */
  private map({ name, picture }: Ink) {
    const known = this.maps.get(name); if (known) return known
    const gl = this.gl, t = this.texture(gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT) /* There's always more ink to come. */; gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D)
    this.maps.set(name, t); return t
  }
  /** From here on, one picture turns into the other. If it's other ink, the old one takes its memory along and drifts off with it, and the new one starts with a calm one. */
  change(from: Look, to: Look) {
    const gl = this.gl, [oldL, oldR] = from.inks.map(i => ({ t: this.map(i) })), [inkL, inkR] = to.inks.map(i => ({ t: this.map(i) })), same = isSame(from.kind, to.kind)
    if (!same) { const known = this.gone; this.gone = this.carried; this.carried = known; gl.bindFramebuffer(gl.FRAMEBUFFER, known[0].b); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
    this.look = { from: { t: this.field(from.shape) }, to: { t: this.field(to.shape) }, oldL, oldR, inkL, inkR }
    const both = (f: (s: Shape) => number) => [from, to].map(l => f(l.shape))
    this.traits = { same: +same, grows: +(to.kind === 'frame'), parts: both(s => +!!s.parts), blur: both(s => s.blur ?? 0), veils: both(s => +!!s.veil), rings: [from, to].flatMap(l => l.shape.rings ?? [0, 0, 0]), both: [from, to].flatMap(l => l.shape.both ?? Array<number>(8).fill(0)), sources: [SOURCE[from.kind], SOURCE[to.kind]] }
  }
  private veil: { t: WebGLTexture } | null = null
  /** The loose ink that's drawn over a form. */
  over(i: Ink) { this.veil = { t: this.map(i) } }
  /** Gets a picture ready ahead of time, in a quiet moment. */
  ready({ shape, inks }: Look) { this.field(shape); inks.forEach(i => this.map(i)) }

  private at({ l, r, y, u }: Place) { return [l + this.margin, y + this.margin, r + this.margin, u] }
  step(dt: number, s: Step, rounds: number) {
    // Ink that whirls or makes room for a new form gets far in little time, so its copies start again sooner.
    const turned = this.turn, { sources: [old, now], ...traits } = this.traits; this.time += dt; this.turn += dt / (TURN - Math.max((TURN - 2.8) * Math.min(1, s.whirl / (24 * s.place.u)), (TURN - 3.8) * s.haste))
    const all = {
      ...this.look, ...traits, view: [this.W, this.H], dt, time: this.time, k: s.k, was: s.was, place: this.at(s.place), before: this.at(s.before), walls: +s.walls, stir: s.stir, seep: s.seep, turn: this.turn, turned,
      pointer: [s.pointer[0] + this.margin, s.pointer[1] + this.margin, s.pointer[2], s.pointer[3]], photos: Array.from({ length: 8 }, (_, i) => (s.photos[i] ?? 0) + (i % 4 < 2 ? this.margin : 0)), whirl: s.whirl, shore: this.shore, drift: this.drift, springs: this.springs,
    }
    const pass = (name: Pass, to: Plane | [Plane, Plane], more?: Record<string, Value>) => { const pair = Array.isArray(to); this.draw(name, pair ? to[1] : to, { ...all, vel: this.vel[0], prs: this.prs[0], ...more }); if (pair) to.reverse() }
    pass('drift', this.drift); pass('shore', this.shore); pass('push', this.vel); pass('springs', this.springs)
    for (let i = 0; i < rounds; i++) pass('press', this.prs)
    pass('free', this.vel); pass('carry', this.carried, { carried: this.carried[0], source: now, wild: 1 })
    if (s.k < 1 && !this.traits.same) pass('carry', this.gone, { carried: this.gone[0], source: old, wild: 2 })
  }
  show(v: View) {
    const { front, ring } = v, { sources: _, ...traits } = this.traits, width = BOX.w * v.place.u * this.px
    this.draw('show', null, { ...this.look, ...traits, view: [this.W, this.H], k: v.k, turn: this.turn, place: this.at(v.place), carried: this.carried[0], gone: this.gone[0], ...(this.veil && { veil: this.veil }), ink: v.ink, slide: v.slide, grain: v.grain, lod: Math.max(0, Math.log2(WIDE / width) - 0.8), px: this.px, scr: [this.w, this.h], margin: this.margin, rim: v.rim, fades: v.fades, quiet: v.quiet, inks: v.inks, papers: v.papers, night: v.night, told: v.told, front: [front.x, front.y, front.wide, front.kind], round: front.round, ring })
  }
  /** Waits until everything asked for is drawn. */
  done() { this.gl.finish() }
  end() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
