/** The little that's needed to draw with WebGL 2, and nothing more. */
export function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const p = gl.createProgram()!
  for (const [kind, code] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s) }
  gl.linkProgram(p)
  const at = new Map<string, WebGLUniformLocation | null>()
  return {
    p,
    /** Says what's wrong, if anything. Asking waits for the compiler, so it's only done once everything has been handed in. */
    check() { if (gl.getProgramParameter(p, gl.LINK_STATUS)) return; const why = [gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map(s => gl.getShaderInfoLog(s))].filter(Boolean).join('\n'); throw new Error(why || 'no program') },
    u(name: string) { if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name)); return at.get(name)! },
  }
}
export type Program = ReturnType<typeof program>

type M = Float32Array
export const times = (a: M, b: M) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o }
/** A lens. `shift` moves the picture without turning the camera, so upright things stay upright. */
export const lens = (tall: number, wide: number, near: number, far: number, shift: [number, number] = [0, 0]) => new Float32Array([1 / wide, 0, 0, 0, 0, 1 / tall, 0, 0, -shift[0], -shift[1], -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0])
export function looking(from: number[], to: number[]) {
  const z = [from[0] - to[0], from[1] - to[1], from[2] - to[2]], l = Math.hypot(...z); z.forEach((v, i) => { z[i] = v / l })
  const x = [z[2], 0, -z[0]], k = Math.hypot(...x); x.forEach((v, i) => { x[i] = v / k })
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], d = (v: number[]) => -(v[0] * from[0] + v[1] * from[1] + v[2] * from[2])
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1])
}
export function invert(m: M) {
  const o = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, p, q, r, s] = m
  const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, G = i * q - j * p, H = i * r - k * p, I = i * s - l * p, J = j * r - k * q, K = j * s - l * q, L = k * s - l * r
  const t = 1 / (A * L - B * K + C * J + D * I - E * H + F * G)
  o.set([(f * L - g * K + h * J) * t, (c * K - b * L - d * J) * t, (q * F - r * E + s * D) * t, (k * E - j * F - l * D) * t, (g * I - e * L - h * H) * t, (a * L - c * I + d * H) * t, (r * C - p * F - s * B) * t, (i * F - k * C + l * B) * t, (e * K - f * I + h * G) * t, (b * I - a * K - d * G) * t, (p * E - q * C + s * A) * t, (j * C - i * E - l * A) * t, (f * H - e * J - g * G) * t, (a * J - b * H + c * G) * t, (q * B - p * D - r * A) * t, (i * D - j * B + k * A) * t])
  return o
}
