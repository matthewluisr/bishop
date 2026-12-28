import { AWAY, clamp, COLS, LEFT, mix, ROWS, step, TALL, TOP, WIDE, type Relief } from './relief'

/*
 * The press. Everything it prints is one family of fine lines. A line goes over the relief under it: it's pushed down where a form rises, and it swells where that form lies in the shade. Around a piece the lines part, like water around a stone. There are no outlines and no filled shapes.
 * Every line is worked out exactly for every dot of the screen, so it stays sharp at any size. Where a dot lies on the outline of a piece, both sides are printed, and it takes its share of each. The same formula stands here twice: for the graphics card (`Press`), and for the processor (`printed`), which prints once and slowly, on a computer without WebGL.
 */

export type Three = [number, number, number]
/** Bare paper: the lines thin out towards it, over `soft` pixels, and inside there are none. A piece stands closer to it: `firm` says how softly it ends there. */
export interface Clear { x0: number; y0: number; x1: number; y1: number; soft: number; firm: number }
/** What's printed on one page, and where. Everything is in pixels of that page, except for what says it's in units. */
export interface Setting {
  /** Where the corner of the canvas lies on the page. */
  x: number; y: number
  /** Where the mark stands: its middle line, its top, and its unit in pixels. */
  mid: number; top: number; unit: number
  /** The relief under the paper. On its way from one picture to another, the first one sinks back into calm lines while the next one rises out of them. */
  from: Relief | null; to: Relief | null; part: number
  /** How far the lines on the left have parted, those on the right, and how far the piece has risen. */
  up: Three
  /** How gray it all is, from 0 to 1: nobody has asked for an answer yet. */
  gray: number
  /** An answer: its ink, how much of that there is, and how far from the middle it has come, in units. */
  answer: { ink: number[]; much: number; far: number }
  /** How far the lines have broken up into the dots of a printed photo, from the left to the right. */
  broken: number
  /** Around the mark the lines are calm. With this they swing there too, as they do everywhere else. */
  swing: number
  /** The paper where the piece would stand, and how much of that color there is. */
  between: { paper: number[]; much: number }
  /** How bare the paper is where the piece would stand. The lines end at its outline. */
  bare: number
  clear: Clear[]
}
/** The inks from left to right, the one of the piece, the one for what has no answer yet, the one that only shows under the lamp, and the paper. */
export interface Inks { left: number[]; middle: number[]; turn: number[]; right: number[]; deep: number[]; dull: number[]; secret: number[]; paper: number[] }
export interface View {
  /** The size of the canvas in pixels, and how many dots of the screen make one of them. */
  w: number; h: number; scale: number
  time: number; inks: Inks; night: boolean
  now: Setting
  /** Only a ring of lines that have closed, with another page inside it: where its middle lies on the canvas, and how large it is. */
  ring?: { x: number; y: number; size: number; next: Setting }
  /** Seen through a loupe that fills the canvas: how many times larger. */
  zoom?: number
}

/** From one line to the next, in pixels. */
export const pitchOf = (unit: number) => clamp(unit * 0.667, 4.6, 8)
/** The thinnest line and the thickest one, as a part of that. */
const THIN = 0.185, THICK = 0.77
/** No line is drawn finer than this, in dots of the screen. A finer one gets paler instead: that way it looks the same all along, wherever it runs between two rows of dots. */
export const HAIR = 1.45
/** The slow waves of all lines: how high they are, in units, and how much heavier light and shade make the lines there. */
const WAVE = 2.6, SILK = 0.44
/** Close to a piece the lines swell, as water is darker where it meets a stone: how much, and after how many units only a third of that is left. */
export const SWELL = 0.75, SHORE = 12
/** What only shows under the lamp: lines around a piece, like those around a mountain on a map. One every so many units, and after how many of them only a third is left. */
const CONTOUR = 6, FADES = 24
/** The first picture has sunk after this part of the way, and the next one starts to rise here. */
export const SUNK = 0.56, RISES = 0.36
/** How many bare places a page can have. */
export const MOST = 8
/** The ring: how wide it's closed on either side of its middle, and over how many pixels its lines swell in front and thin out behind. */
export const RING = { closed: 60, front: 400, back: 560 }

const vertex = `#version 300 es
in vec2 at; void main() { gl_Position = vec4(at, 0, 1); }`
const fragment = `#version 300 es
precision highp float; precision highp sampler2D;
out vec4 color;
uniform vec2 size; uniform float dots, time, night, zoom; uniform vec4 ring;
uniform vec2 corner[2], mark[2]; uniform float unit[2], pitch[2], part[2], gray[2], broken[2], swing[2], bare[2]; uniform vec3 up[2]; uniform vec4 say[2], space[2], clear[${MOST * 2}]; uniform vec2 far[2], soft[${MOST * 2}];
uniform vec3 left, middle, turn, right, deep, dull, secret, paper;
uniform sampler2D form0, form1, form2, form3, tone0, tone1, tone2, tone3, words;

/* This dot: on which of the two pages it lies, where on the page and where on its picture, how large it is in pixels, and how much closer it is seen. */
int k = 0; vec2 here, p, q; float dot_, close = 1.;
/* How much the lines have swollen in front of a ring, how much there is of the old picture and of the new one, how far the next piece is in each, and how fast that changes from dot to dot. */
float swell = 0.; vec2 level, shore, climb;

/* Where a place is in a map. */
vec2 cell(vec2 at) { return (at - vec2(${LEFT}., ${TOP}.)) / vec2(${WIDE}., ${TALL}.); }
vec4 form(int n, vec2 at) { at = cell(at); n += 2 * k; return n < 2 ? n < 1 ? textureLod(form0, at, 0.) : textureLod(form1, at, 0.) : n < 3 ? textureLod(form2, at, 0.) : textureLod(form3, at, 0.); }
vec4 tone(int n, vec2 at) { at = cell(at); n += 2 * k; return n < 2 ? n < 1 ? textureLod(tone0, at, 0.) : textureLod(tone1, at, 0.) : n < 3 ? textureLod(tone2, at, 0.) : textureLod(tone3, at, 0.); }
/* How much of a picture shows at a place: as much of a piece as has risen, and of what's around it as the lines have parted. */
float shows(int n, vec2 own, vec2 at) { return level[n] * (own[n] > .5 ? up[k].z : at.x < 0. ? up[k].x : up[k].y); }
/* How far a line is pushed down: inside a piece by its height, and outside to get around it. */
float push(vec2 own, vec2 at) {
  float sum = 0.;
  for (int n = 0; n < 2; n++) { float much = shows(n, own, at); if (much > 0.) { vec4 c = form(n, at); sum += much * (own[n] > .5 ? sqrt(max(c.g, 0.)) : c.b); } }
  return sum;
}
/* The slow waves of all lines, and how fast they change to the right and down. Around the mark it's calm. */
vec3 waves(vec2 q) {
  float a = q.x * .0345 + q.y * .0158 + time, b = q.x * .0623 - q.y * .0255 + 1.7 - time * .7, c = q.x * .113 + q.y * .0353 + 4.;
  return vec3(sin(a) + .5 * sin(b) + .25 * sin(c), .0345 * cos(a) + .0311 * cos(b) + .0283 * cos(c), .0158 * cos(a) - .0128 * cos(b) + .0088 * cos(c));
}
/* How the light falls on them, as on silk: in soft patches that never line up. */
float silk(vec2 q, vec3 w) { return dot(w.yz, vec2(8., -5.)) + .34 * sin(q.y * .058 + 1.7 * sin(q.x * .021 + 2.)); }
float restless(float u) { return .1 + .9 * smoothstep(20., 110., abs(u)); }
vec3 light(vec3 c) { return c * c; }
/* A line around a piece, one dot wide wherever it runs. */
float contour(float away, float climb) { return clamp(1.15 - abs(fract(away / ${CONTOUR}.) - .5) * ${CONTOUR}. / max(climb, 1e-4) * .9, 0., 1.) * exp(-away / ${FADES}.) * step(climb, 1.5); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/* What's printed here: its light, and how much of the paper it covers. 'own' says for both pictures whether this is inside a piece. */
vec4 print(vec2 own) {
  vec3 w = waves(q); float loose = mix(restless(q.x), 1., swing[k]), side = q.x < 0. ? up[k].x : up[k].y, e = dot_ / unit[k], step_ = pitch[k], lift = push(own, q);
  /* The number of the line that runs through here, with a fraction for what's between two lines, and how fast that changes. */
  float n = (p.y + unit[k] * (${WAVE} * loose * w.x - lift)) / step_;
  vec2 rise = vec2(push(own, q + vec2(e, 0)) - lift, push(own, q + vec2(0, e)) - lift) / e;
  float steep = max(length(vec2(${WAVE} * loose * w.y - rise.x, 1. + ${WAVE} * loose * w.z - rise.y)) / step_, 1e-4), away = abs(fract(n) - .5) / steep, gap = min(1. / steep, step_ * 1.6);
  /* How much of a piece is here, how heavy the lines are, by light and shade in it and by how close it is outside, and how coarse. */
  float inside = dot(own, level), piece = inside * up[k].z, heavy = 0., rough = 0.;
  for (int m = 0; m < 2; m++) { float much = shows(m, own, q); if (much > 0.) { vec4 t = tone(m, q); heavy += much * (own[m] > .5 ? (night > .5 ? t.g : t.r) : ${SWELL} * exp(-shore[m] / ${SHORE}.) + t.b); rough += much * (own[m] > .5 ? abs(t.a) : max(t.a, 0.)); } }
  heavy = clamp(heavy, -1., 1.);
  heavy = clamp(heavy + ${SILK} * loose * (1. - piece) * (1. - smoothstep(0., .4, abs(heavy))) * clamp(.32 + (night > .5 ? -1. : 1.) * silk(q, w), 0., 1.), -1., 1.);
  /* What's left bare for words. */
  float keep = 1.;
  for (int i = 0; i < ${MOST}; i++) { vec4 c = clear[k * ${MOST} + i]; vec2 d = max(max(c.xy - p, p - c.zw), 0.), s = soft[k * ${MOST} + i]; keep *= smoothstep(0., 1., length(d) / mix(s.x, s.y, inside * max(up[k].z, bare[k]))); }
  float field = keep; keep *= 1. - bare[k] * inside;
  float share = mix(heavy < 0. ? ${THIN} * (1. + heavy) : mix(${THIN}, ${THICK}, heavy * keep), 1.02, swell), fine = share * gap / dot_ / ${HAIR}, wide = max(fine, 1.) * ${HAIR} * dot_, c = clamp((wide * .5 - away) / dot_ + .5, 0., 1.) * min(fine, 1.);
  c = mix(share * smoothstep(.9, 2.2, gap / dot_), c, smoothstep(1.5, 3., gap / dot_)); /* Lines too close to tell apart show the tone they add up to, and a cliff stays bare. */
  /* A coarse screen: every third line swells, and the two between thin out until they've gone. */
  if (rough > 0.) { float third = abs(fract(n / 3.) - .5) * 3. / steep, more = fine * (1. + 2. * rough), much = fine * (1. - rough); c = max(clamp((max(more, 1.) * ${HAIR} * dot_ * .5 - third) / dot_ + .5, 0., 1.) * min(more, 1.), clamp((max(much, 1.) * ${HAIR} * dot_ * .5 - away) / dot_ + .5, 0., 1.) * min(much, 1.)); }
  /* Each line gets shorter around its dots, until only they're left. */
  float apart_ = broken[k] * smoothstep(-26., 6., q.x) * (1. - swell);
  if (apart_ > 0.) { float along = abs(fract(p.x / step_ + .5 * mod(floor(n), 2.)) - .5) * step_, r = mix(wide * .5, sqrt(share * step_ * gap * .32), apart_); c = mix(c, clamp((r - length(vec2(max(along - .5 * step_ * (1. - apart_), 0.), away))) / dot_ + .5, 0., 1.), min(1., apart_ * 6.)); }
  c = mix(c * keep, max(c, smoothstep(.75, 1., swell)), smoothstep(0., .3, swell));
  float x = mix(q.x / 140. + .5, here.x / size.x, smoothstep(.2, .8, swell)); vec3 ink = x < .5 ? mix(left, middle, smoothstep(0., .42, x)) : x < .68 ? mix(middle, turn, smoothstep(.5, .68, x)) : mix(turn, right, smoothstep(.68, .86, x));
  ink = mix(ink, deep, piece * mix(.62, .9, night) * (1. - swell)); ink = mix(ink, dull, gray[k] * (1. - swell));
  ink = mix(ink, say[k].rgb, say[k].a * smoothstep(0., 30., far[k].x - abs(q.x)) * (1. - swell));
  /* Some of the lines are words. Only the loupe shows them. */
  if (close > 1.6) { float line = floor(n); if (mod(line, 2.) < .5) { float row = mod(line * .5, 8.), tall = (fract(n) - .5) / .78 + .5, run = step_ * .78 * 32., g = tall > 0. && tall < 1. ? textureLod(words, vec2(fract(p.x / run + row * .37), (row + tall) / 8.), log2(max(1., float(textureSize(words, 0).y) / 8. * dot_ / (step_ * .78)))).r : 0.; c = smoothstep(.3, .7, g) * keep; ink = mix(ink, deep, .35); } }
  /* Paper of another color where the piece would stand. It comes and goes as lines that swell until they've closed. */
  float apart = inside * clamp((field * space[k].a * .7 * gap - away) / dot_ + .5, 0., 1.) * min(1., space[k].a * 6.); vec3 ground = mix(paper, space[k].rgb, apart);
  ink = mix(ink, ground, swell * .84); /* The same ink spreads over more paper, so it gets paler. */
  vec3 shown = mix(light(ground), light(ink), c * mix(1., mix(.3 + .7 * max(heavy, 0.), 1., swell), night)); float cover = max(c, max(apart, smoothstep(.75, 1., swell)));
  if (night > .5 && swell < 1.) {
    float quiet = keep * (1. - swell);
    shown += light(ink) * quiet * .22 * exp(-away * dots * close / 2.2) * max(heavy, 0.);
    /* What only shows under the lamp: lines around the piece, and fibers in the paper. Two photos that don't match have nothing hidden between them. */
    float curve = (contour(shore.x, climb.x) * (1. - own.x) * level.x + contour(shore.y, climb.y) * (1. - own.y) * level.y) * side * quiet * (1. - gray[k]) * (1. - bare[k]) * (1. - broken[k]) * .8;
    shown = mix(shown, light(secret), curve); cover = max(cover, curve);
    vec2 box = floor(p / 230.), o = p - (box + .25 + .5 * vec2(hash(box), hash(box + 7.))) * 230.; float spin = hash(box + 3.) * 6.28, long_ = 16. + 22. * hash(box + 5.); o = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * o; o.y -= (hash(box + 11.) - .5) * .03 * o.x * o.x;
    float fiber = clamp(1.2 - abs(o.y) / dot_, 0., 1.) * smoothstep(long_, long_ - 5., abs(o.x)) * step(.45, hash(box + 13.)) * quiet * (1. - gray[k]) * (1. - inside) * (1. - max(heavy, 0.)) * .8; vec3 dye = hash(box + 17.) < .5 ? secret : hash(box + 17.) < .75 ? left : turn;
    shown = mix(shown, light(dye), fiber); cover = max(cover, fiber);
  }
  return vec4(shown, cover);
}
void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y * dots - gl_FragCoord.y) / dots; here = at;
  if (ring.w > 0.) {
    float d = ring.z - distance(at, ring.xy), t = clamp((abs(d) - ${RING.closed}.) / (d < 0. ? ${RING.front}. : ${RING.back}.), 0., 1.);
    if (t >= 1.) { color = vec4(0); return; }
    k = d > 0. ? 1 : 0; swell = (1. - t) * (1. - t) * (1. + 2. * t);
  }
  /* The glass bends a little towards its rim. */
  if (zoom > 1.) { vec2 m = size * .5; float r = distance(at, m) / m.x; close = zoom * (1. - .16 * r * r); at = m + (at - m) / close; }
  p = at + corner[k]; q = (p - mark[k]) / unit[k]; dot_ = 1. / dots / close; level = vec2(1. - smoothstep(0., ${SUNK}, part[k]), smoothstep(${RISES}, 1., part[k]));
  vec4 a = level.x > 0. ? form(0, q) : vec4(9, 0, 0, ${AWAY}), b = level.y > 0. ? form(1, q) : vec4(9, 0, 0, ${AWAY});
  shore = vec2(a.a, b.a); vec2 dx = dFdx(shore), dy = dFdy(shore); climb = sqrt(dx * dx + dy * dy);
  /* How much of this dot lies inside an outline. */
  vec2 own = clamp(.5 - vec2(a.r, b.r) * unit[k] / dot_, 0., 1.), least = floor(own), most = ceil(own);
  vec4 c = vec4(0); float share = least.x != most.x ? own.x : least.y != most.y ? own.y : 1.;
  for (int i = 0; i < 2; i++) if (i < 1 || share < 1.) c += (i < 1 ? share : 1. - share) * print(i < 1 ? most : least);
  /* See-through where there's no ink. The colors are chosen so that on top of the paper they come out just as they were mixed here. */
  vec3 t = sqrt(c.rgb), over = t / max(paper, vec3(.02)); float alpha = clamp(max(c.a, 1. - min(over.r, min(over.g, over.b))), 0., 1.);
  color = vec4(clamp(t - paper * (1. - alpha), 0., 1.), alpha);
}`

/** Programs that only pretend to be a graphics card. Some browsers don't admit it, and the page would stop for a second or two to get one ready. */
const EMULATED = /swiftshader|llvmpipe|softpipe|basic render/i

/** The press on the graphics card. There's one for the whole site: it prints out of sight, and hands every print to the canvas it's for. So nothing goes black when the graphics card takes everything away. */
export class Press {
  private from = new OffscreenCanvas(1, 1); private gl: WebGL2RenderingContext; private at: Record<string, WebGLUniformLocation | null> = {}; private plates = new Map<Relief, WebGLTexture[]>(); private tiny?: WebGLTexture
  /** Set once the graphics card has taken everything away, for example after the computer has slept. */
  lost = false
  /** Done once the graphics card can print. Getting there can take it a moment, and the page goes on in between. */
  ready: Promise<void>
  constructor(onLost: () => void, private text: () => HTMLCanvasElement, /** Also where the processor would have to do the work. That's slower than `printed`, so it's only for looking at the movement on a computer without a graphics card. */ anyway = false) {
    const gl = this.from.getContext('webgl2', { antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !anyway })
    const name = gl?.getExtension('WEBGL_debug_renderer_info')
    if (!gl || (!anyway && name && EMULATED.test(gl.getParameter(name.UNMASKED_RENDERER_WEBGL)))) { gl?.getExtension('WEBGL_lose_context')?.loseContext(); throw new Error('There’s no graphics card to print with.') }
    this.gl = gl
    this.from.addEventListener('webglcontextlost', () => { this.lost = true; onLost() }, { once: true })
    const program = gl.createProgram()!, shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, code]) => { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); return s }), later = gl.getExtension('KHR_parallel_shader_compile')
    gl.linkProgram(program)
    this.ready = (async () => {
      while (later && !this.lost && !gl.getProgramParameter(program, later.COMPLETION_STATUS_KHR)) await new Promise(go => setTimeout(go, 25))
      if (this.lost || !gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(shaders.map(s => gl.getShaderInfoLog(s)).join('\n') || 'The shader didn’t link.')
      gl.useProgram(program)
      for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(program, i)!; this.at[name.replace('[0]', '')] = gl.getUniformLocation(program, name) }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const where = gl.getAttribLocation(program, 'at'); gl.enableVertexAttribArray(where); gl.vertexAttribPointer(where, 2, gl.FLOAT, false, 0, 0)
      for (const [i, name] of ['form0', 'form1', 'form2', 'form3', 'tone0', 'tone1', 'tone2', 'tone3', 'words'].entries()) gl.uniform1i(this.at[name], i)
    })()
  }
  private texture(min: number, wrap: number) {
    const { gl } = this, t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  /** Puts a relief on the graphics card, once, and lets go of the copy here: each of them takes ten megabytes. A flat one takes a single cell. */
  private lay(unit: number, r: Relief | null) {
    const { gl, plates } = this, of = r ?? FLAT, had = plates.get(of), on = (k: number) => gl.activeTexture(gl.TEXTURE0 + unit + 4 * k)
    if (had) { had.forEach((t, k) => { on(k); gl.bindTexture(gl.TEXTURE_2D, t) }); return }
    const w = r ? COLS : 1, h = r ? ROWS : 1, lay = (k: number, as: number, type: number, from: ArrayBufferView) => { on(k); const t = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, as, w, h, 0, gl.RGBA, type, from); return t }
    plates.set(of, [lay(0, gl.RGBA16F, gl.FLOAT, of.form), lay(1, gl.RGBA8_SNORM, gl.BYTE, of.tone)])
    if (r) { r.form = new Float32Array(0); r.tone = new Int8Array(0) }
  }
  /** Prints, and says whether that worked. */
  print(v: View, onto: HTMLCanvasElement) {
    const { gl, at, from } = this, w = Math.round(v.w * v.scale), h = Math.round(v.h * v.scale)
    if (this.lost || gl.isContextLost()) return false
    if (!w || !h) return true
    if (from.width !== w || from.height !== h) { from.width = w; from.height = h }
    gl.viewport(0, 0, w, h)
    const both = [v.now, v.ring?.next ?? v.now], rgb = (c: number[]) => c.map(x => x / 255)
    both.forEach((s, k) => { this.lay(k * 2, s.from); this.lay(k * 2 + 1, s.to) })
    gl.activeTexture(gl.TEXTURE8)
    if (v.zoom && !this.tiny) { this.tiny = this.texture(gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.text()); gl.generateMipmap(gl.TEXTURE_2D) }
    gl.bindTexture(gl.TEXTURE_2D, this.tiny ?? null)
    const one = (name: string, of: (s: Setting) => number) => gl.uniform1fv(at[name], both.map(of)), two = (name: string, of: (s: Setting) => number[]) => gl.uniform2fv(at[name], both.flatMap(of)), four = (name: string, of: (s: Setting) => number[]) => gl.uniform4fv(at[name], both.flatMap(of))
    gl.uniform2f(at.size, v.w, v.h); gl.uniform1f(at.dots, v.scale); gl.uniform1f(at.time, v.time); gl.uniform1f(at.night, v.night ? 1 : 0); gl.uniform1f(at.zoom, v.zoom ?? 1); gl.uniform4f(at.ring, v.ring?.x ?? 0, v.ring?.y ?? 0, v.ring?.size ?? 0, v.ring ? 1 : 0)
    two('corner', s => [s.x, s.y]); two('mark', s => [s.mid, s.top]); gl.uniform3fv(at.up, both.flatMap(s => s.up))
    one('unit', s => s.unit); one('pitch', s => pitchOf(s.unit)); one('part', s => s.part); one('gray', s => s.gray); one('broken', s => s.broken); one('swing', s => s.swing); one('bare', s => s.bare)
    four('say', s => [...rgb(s.answer.ink), s.answer.much]); two('far', s => [s.answer.far, 0]); four('space', s => [...rgb(s.between.paper), s.between.much])
    const boxes = both.flatMap(s => Array.from({ length: MOST }, (_, i) => s.clear[i] ?? NOWHERE))
    gl.uniform4fv(at.clear, boxes.flatMap(b => [b.x0, b.y0, b.x1, b.y1])); gl.uniform2fv(at.soft, boxes.flatMap(b => [Math.max(b.soft, 0.5), Math.max(b.firm, 0.5)]))
    for (const k of ['left', 'middle', 'turn', 'right', 'deep', 'dull', 'secret', 'paper'] as const) gl.uniform3fv(at[k], rgb(v.inks[k]))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (gl.isContextLost()) return false
    if (onto.width !== w || onto.height !== h) { onto.width = w; onto.height = h }
    onto.getContext('bitmaprenderer')!.transferFromImageBitmap(from.transferToImageBitmap())
    return true
  }
}
const FLAT: Relief = { form: new Float32Array([9, 0, 0, AWAY]), tone: new Int8Array(4) }, NOWHERE: Clear = { x0: 1e6, y0: 1e6, x1: 1e6, y1: 1e6, soft: 1, firm: 1 }

/** The ink at a place between the left and the right, before there's an answer. */
const inkAt = (u: number, i: Inks) => { const t = u / 140 + 0.5, [a, b, k] = t < 0.5 ? [i.left, i.middle, step(0, 0.42, t)] : t < 0.68 ? [i.middle, i.turn, step(0.5, 0.68, t)] : [i.turn, i.right, step(0.68, 0.86, t)]; return a.map((c, n) => mix(c, b[n], k)) }
/** The same print, worked out on the processor, for one that stands still: of the pictures, it only knows the one that's there in the end. It stops after every few rows, so the page can go on in between. */
export function* printed(v: Omit<View, 'ring' | 'zoom'>): Generator<void, ImageData> {
  const w = Math.max(1, Math.round(v.w * v.scale)), h = Math.max(1, Math.round(v.h * v.scale)), s = v.now, image = new ImageData(w, h), out = image.data
  const { scale, inks, night } = v, { unit, up, answer, broken, swing, between, bare, to } = s, pitch = pitchOf(unit), W = w + 2, risen = to ? up[2] : 0, solid = Math.max(risen, bare)
  // Everything that only depends on the column, or only on the row, is worked out once.
  const per = (n: number, from: number, middle: number) => Float32Array.from({ length: n + 2 }, (_, i) => ((i - 0.5) / scale + from - middle) / unit), us = per(w, s.x, s.mid), vs = per(h, s.y, s.top)
  const turns = [[0.0345, 0.0158, v.time, 1], [0.0623, -0.0255, 1.7 - v.time * 0.7, 0.5], [0.113, 0.0353, 4, 0.25]], [sc, cc] = [Math.sin, Math.cos].map(f => turns.map(([a, , t]) => Float32Array.from(us, q => f(q * a + t)))), [sr, cr] = [Math.sin, Math.cos].map(f => turns.map(([, b]) => Float32Array.from(vs, q => f(q * b))))
  const [sx, sy] = [Float32Array.from(us, u => 1.7 * Math.sin(u * 0.021 + 2)), Float32Array.from(vs, v => v * 0.058)].map(l => [l.map(Math.sin), l.map(Math.cos)])
  const loose = Float32Array.from(us, u => mix(0.1 + 0.9 * step(20, 110, Math.abs(u)), 1, swing)), split = Float32Array.from(us, u => broken * step(-26, 6, u)), square = (c: number[]) => c.map(x => (x / 255) ** 2), paper = square(inks.paper), space = square(between.paper), secret = square(inks.secret), hidden = night && to ? (1 - s.gray) * (1 - bare) * (1 - broken) * 0.8 : 0
  const say = (c: number[], u: number) => { const k = answer.much * step(0, 30, answer.far - Math.abs(u)); return square(c.map((x, i) => mix(mix(x, inks.dull[i], s.gray), answer.ink[i], k))) }, colors = [Array.from(us, u => say(inkAt(u, inks), u)), Array.from(us, u => say(inkAt(u, inks).map((c, i) => mix(c, inks.deep[i], risen * (night ? 0.9 : 0.62))), u))]
  // For three rows at a time, with one more dot at either end for how steep everything is there. How many dots away the closest outline is, how coarse the screen, how far the next piece, and for outside and inside the number of the line and how heavy it is.
  const three = () => [0, 1, 2].map(() => new Float32Array(W)), edge = three(), rough = three(), shore = three(), lines = [three(), three()], tones = [three(), three()]
  const row = (j: number, k: number) => {
    const y = (j - 0.5) / scale + s.y, b = clamp((vs[j] - TOP) * (ROWS / TALL) - 0.5, 0, ROWS - 1.001), t = b - (b | 0), above = (b | 0) * COLS * 4, below = above + COLS * 4
    for (let i = 0; i < W; i++) {
      const u = us[i], side = u < 0 ? up[0] : up[1]; let wave = 0, lit = 0.34 * (sy[0][j] * sx[1][i] + sy[1][j] * sx[0][i])
      for (let n = 0; n < 3; n++) { const [a, b, , much] = turns[n], S = sc[n][i], K = cc[n][i], P = sr[n][j], Q = cr[n][j]; wave += much * (S * Q + K * P); lit += much * (a * 8 - b * 5) * (K * Q - S * P) }
      const n = (y + unit * WAVE * loose[i] * wave) / pitch, shade = (tone: number, piece: number) => clamp(tone + SILK * loose[i] * (1 - piece) * (1 - step(0, 0.4, Math.abs(tone))) * clamp(0.32 + (night ? -lit : lit)), -1)
      if (!to) { edge[k][i] = 99; lines[0][k][i] = n; tones[0][k][i] = shade(0, 0); shore[k][i] = AWAY; continue }
      const a = clamp((u - LEFT) * (COLS / WIDE) - 0.5, 0, COLS - 1.001), p = a - (a | 0), q = above + (a | 0) * 4, r = below + (a | 0) * 4, A = (1 - p) * (1 - t), B = p * (1 - t), C = (1 - p) * t, D = p * t, at = (m: ArrayLike<number>, c: number) => m[q + c] * A + m[q + 4 + c] * B + m[r + c] * C + m[r + 4 + c] * D
      const d = (edge[k][i] = at(to.form, 0) * unit * scale)
      rough[k][i] = at(to.tone, 3) / 127
      if (d < 3) { lines[1][k][i] = n - (unit * risen * Math.sqrt(Math.max(0, at(to.form, 1)))) / pitch; tones[1][k][i] = shade((risen * at(to.tone, night ? 1 : 0)) / 127, risen) }
      if (d > -3) { const away = (shore[k][i] = at(to.form, 3)); lines[0][k][i] = n - (unit * side * at(to.form, 2)) / pitch; tones[0][k][i] = shade(side * (SWELL * Math.exp(-away / SHORE) + at(to.tone, 2) / 127), 0) }
    }
  }
  row(0, 0); row(1, 1)
  /** What's printed at a dot, inside a piece (1) or outside (0). */
  const print = (i: number, j: number, own: 0 | 1, fields: number[]) => {
    const [above, here, below] = [(j - 1) % 3, j % 3, (j + 1) % 3], L = lines[own], n = L[here][i], tone = tones[own][here][i], away_ = shore[here][i], x = (i - 0.5) / scale + s.x; let [r, g, b] = paper, field = fields[own]
    if (field > 0.004) {
      // In dots of the screen from here on.
      const keep = field * (1 - bare * own), steep = Math.max(Math.hypot(L[here][i + 1] - L[here][i - 1], L[below][i] - L[above][i]) / 2, 1e-4), share = tone < 0 ? THIN * (1 + tone) : THIN + (THICK - THIN) * tone * keep, gap = Math.min(1 / steep, pitch * scale * 1.6), away = Math.abs(n - Math.floor(n) - 0.5) / steep, ink = colors[own][i], fine = (share * gap) / HAIR, wide = Math.max(fine, 1) * HAIR, coarse = own ? Math.abs(rough[here][i]) : Math.max(0, rough[here][i]), parts = split[i]
      if (own && between.much) { const much = clamp(field * between.much * 0.7 * gap - away + 0.5); r = mix(r, space[0], much); g = mix(g, space[1], much); b = mix(b, space[2], much) }
      let c = mix(share * step(0.9, 2.2, gap), clamp(wide * 0.5 - away + 0.5) * Math.min(fine, 1), step(1.5, 3, gap))
      if (coarse) { const m = n / 3, more = fine * (1 + 2 * coarse), much = fine * (1 - coarse); c = Math.max(clamp(Math.max(more, 1) * HAIR * 0.5 - (Math.abs(m - Math.floor(m) - 0.5) * 3) / steep + 0.5) * Math.min(more, 1), clamp(Math.max(much, 1) * HAIR * 0.5 - away + 0.5) * Math.min(much, 1)) }
      if (parts) { const long = pitch * scale, seat = (x * scale) / long + 0.5 * (Math.floor(n) & 1), along = Math.abs(seat - Math.floor(seat) - 0.5) * long; c = mix(c, clamp(mix(wide * 0.5, Math.sqrt(share * long * gap * 0.32), parts) - Math.hypot(Math.max(along - 0.5 * long * (1 - parts), 0), away) + 0.5), Math.min(1, parts * 6)) }
      c *= keep
      const heavy = Math.max(tone, 0), k = night ? c * (0.3 + 0.7 * heavy) : c, glow = night ? keep * 0.22 * Math.exp(-away / 2.2) * heavy : 0
      r += (ink[0] - r) * k + ink[0] * glow; g += (ink[1] - g) * k + ink[1] * glow; b += (ink[2] - b) * k + ink[2] * glow
      if (hidden && !own && away_ < 80) {
        const climb = Math.hypot(shore[here][i + 1] - shore[here][i - 1], shore[below][i] - shore[above][i]) / 2, f = away_ / CONTOUR, curve = climb > 1.5 ? 0 : clamp(1.15 - ((Math.abs(f - Math.floor(f) - 0.5) * CONTOUR) / Math.max(climb, 1e-4)) * 0.9) * Math.exp(-away_ / FADES) * (us[i] < 0 ? up[0] : up[1]) * keep * hidden
        r += (secret[0] - r) * curve; g += (secret[1] - g) * curve; b += (secret[2] - b) * curve
      }
    }
    return [r, g, b]
  }
  for (let j = 1, o = 0; j <= h; j++) {
    row(j + 1, (j + 1) % 3)
    const y = (j - 0.5) / scale + s.y
    for (let i = 1; i <= w; i++, o += 4) {
      const x = (i - 0.5) / scale + s.x, own = clamp(0.5 - edge[j % 3][i]), fields = [1, 1]
      for (const b of s.clear) {
        const dx = Math.max(b.x0 - x, x - b.x1, 0), dy = Math.max(b.y0 - y, y - b.y1, 0), most = Math.max(b.soft, b.firm, 0.5)
        if (dx < most && dy < most) { const d = Math.sqrt(dx * dx + dy * dy); fields[0] *= step(0, Math.max(b.soft, 0.5), d); fields[1] *= step(0, Math.max(mix(b.soft, b.firm, solid), 0.5), d) }
      }
      // On an outline, both sides are printed.
      let c = print(i, j, own > 0 ? 1 : 0, fields)
      if (own > 0 && own < 1) { const past = print(i, j, 0, fields); c = c.map((x, n) => mix(past[n], x, own)) }
      out[o] = Math.sqrt(c[0]) * 255; out[o + 1] = Math.sqrt(c[1]) * 255; out[o + 2] = Math.sqrt(c[2]) * 255; out[o + 3] = 255
    }
    if (j % 24 === 0) yield
  }
  return image
}
