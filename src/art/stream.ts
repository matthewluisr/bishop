/*
 * A stream that flows on and on, from left to right. It's one gray picture of ink, and for each point the graphics card works out where the ink there came from a few seconds ago. That's done twice, half a turn apart, and each copy fades out before it's stretched too far. So it never stops, and never starts again where anyone could see it.
 * It's as wide as the page, but it needs no more than one step for each picture, unlike the water behind the site.
 */

/** How many parts the stream has, and how many colors each can have. */
const PARTS = 4, RAMPS = 6
const CODE = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o; uniform sampler2D ink, ramps; uniform vec2 size; uniform float time, change, soft, edge; uniform int from[${PARTS}], to[${PARTS}];
const float TURN = 9.;
vec2 luck(vec2 p) { uvec2 q = uvec2(ivec2(p)) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; return vec2(float(n), float(n * 3812015801u)) / 2147483648. - 1.; }
float noise(vec2 p) {
  vec2 i = floor(p), g = fract(p), f = g * g * g * (g * (g * 6. - 15.) + 10.);
  return mix(mix(dot(luck(i), g), dot(luck(i + vec2(1, 0)), g - vec2(1, 0)), f.x), mix(dot(luck(i + vec2(0, 1)), g - vec2(0, 1)), dot(luck(i + vec2(1, 1)), g - vec2(1, 1)), f.x), f.y);
}
// Everything is in heights of the stream. The swirls come along with it, a little slower.
float swirl(vec2 x) { return noise(x * 2.3 + vec2(-time * .05, time * .03)) + .45 * noise(x * 5. + vec2(-time * .11, -time * .04)); }
// How fast it flows at a place: quickest in the middle, like in a river.
vec2 speed(vec2 x) { float e = .04; return vec2(.034 + .024 * smoothstep(.5, .1, abs(x.y - .5)), 0) + .013 * vec2(swirl(x + vec2(0, e)) - swirl(x - vec2(0, e)), swirl(x - vec2(e, 0)) - swirl(x + vec2(e, 0))) / (2. * e); }
// Where the ink at a point was so many seconds ago. In four steps, so it really turns around the swirls.
vec2 back(vec2 x, float s) { vec2 p = x; for (int i = 0; i < 4; i++) p -= speed(p) * s * .25; return p; }
float at(vec2 x, float l) { return textureLod(ink, vec2(x.x * size.y / size.x, x.y), l).x; }
vec4 ramp(int i, float v) { return texture(ramps, vec2((v * 255. + .5) / 256., (float(i) + .5) / ${RAMPS}.)); }
void main() {
  vec2 x = vec2(uv.x * size.x / size.y, 1. - uv.y); float turn = time / TURN + .5 + .2 * sin(x.x * 1.7 + 2. * sin(x.y * 3.1)); vec2 a = fract(vec2(turn, turn + .5)), w = smoothstep(vec2(.04), vec2(.5), a) * smoothstep(vec2(.96), vec2(.5), a); w *= w;
  vec2 p = back(x, a.x * TURN), q = back(x, a.y * TURN); float even = inversesqrt(dot(w, w) + 2. * w.x * w.y * exp(-dot(p - q, p - q) * 900.) + 1e-4);
  float c = at(mix(x, (p * w.x + q * w.y) / (w.x + w.y + 1e-4), .4), 5.); vec2 b = vec2(at(p, 5.), at(q, 5.)), much = min((c + .05) / (b + .05), vec2(2.5));
  vec2 near = min(vec2(uv.x, uv.y) * size, (1. - uv) * size) / vec2(edge, edge * .73); float v = clamp(c + dot((vec2(at(p, 0.), at(q, 0.)) - b) * much, w) * even, 0., 1.) * smoothstep(0., 1., near.x) * smoothstep(0., 1., near.y); // It dissolves before it gets to the edges.
  float wide = 1. / ${PARTS}., s = wide * soft * .5; o = ramp(to[0], v);
  for (int i = 0; i < ${PARTS}; i++) {
    float f = float(i); if (i > 0) o = mix(o, ramp(to[i], v), smoothstep(-s, s, uv.x - f * wide));
    if (change < 1. && from[i] != to[i]) o = mix(o, ramp(from[i], v), smoothstep(-s, s, uv.x - (f - .3 + 1.6 * change) * wide)); // The new color has only come this far.
  }
}`

export class Stream {
  private gl: WebGL2RenderingContext; private at: Record<string, WebGLUniformLocation | null> = {}
  /** `null` if this computer can't. */
  static on(canvas: HTMLCanvasElement) { const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); try { return gl && new Stream(gl) } catch (e) { if (import.meta.env.DEV) console.warn(e); return null } }
  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl; const p = gl.createProgram()
    for (const [type, code] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; out vec2 uv; void main() { uv = a * .5 + .5; gl_Position = vec4(a, 0, 1); }'], [gl.FRAGMENT_SHADER, CODE]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s) }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'stream')
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.useProgram(p); for (const n of ['ink', 'ramps', 'size', 'time', 'change', 'soft', 'edge', 'from', 'to']) this.at[n] = gl.getUniformLocation(p, n)
    for (const [i, n] of ['ink', 'ramps'].entries()) { gl.uniform1i(this.at[n], i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()) }
  }
  /** The picture it's made of, and the colors: one row of 256 for each answer. `edge`: over how many pixels it dissolves at both ends. */
  fill(picture: OffscreenCanvas, ramps: Uint32Array[], soft: number, edge: number) {
    const gl = this.gl, set = (t: number, less: number, wrap: number) => { gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, less); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(t, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE) }, { width: w, height: h } = picture
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D); set(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.MIRRORED_REPEAT)
    // Colors are mixed with how much of them there is, so nothing gets a gray edge.
    const all = new Uint8Array(256 * RAMPS * 4); ramps.forEach((r, i) => { const b = new Uint8Array(r.buffer); for (let v = 0; v < 256; v++) { const a = b[v * 4 + 3], k = (i * 256 + v) * 4; for (let c = 0; c < 3; c++) all[k + c] = Math.round((b[v * 4 + c] * a) / 255); all[k + 3] = a } })
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, RAMPS, 0, gl.RGBA, gl.UNSIGNED_BYTE, all); set(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE)
    const c = gl.canvas as HTMLCanvasElement; c.width = w; c.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(this.at.size, w, h); gl.uniform1f(this.at.soft, soft); gl.uniform1f(this.at.edge, edge)
  }
  /** `change`: how far the colors have come from the old ones to the new ones. */
  show(time: number, from: number[], to: number[], change: number) { const gl = this.gl; gl.uniform1f(this.at.time, time); gl.uniform1f(this.at.change, change); gl.uniform1iv(this.at.from, from); gl.uniform1iv(this.at.to, to); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  end() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
