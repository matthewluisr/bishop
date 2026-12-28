// Runs in the browser that `stills.ts` starts, and gives back each picture as WebP.
import { baked, stone } from '../src/table/pictures'
import { nowhere, stops } from '../src/table/squares'
import { Stage, type Scene } from '../src/table/stage'
import { views, type Look, type ViewName } from '../src/table/views'

const HIGH = 960
const out = (c: HTMLCanvasElement, quality: number) => new Promise<string>(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done((r.result as string).split(',')[1]); r.readAsDataURL(b!) }, 'image/webp', quality))
/** Draws one moment on a canvas of its own. */
async function draw(dark: boolean, W: number, H: number, scene: Scene) {
  const canvas = document.createElement('canvas'), stage = new Stage(canvas, name => ({ bake: baked[name]!, map: baked[`${name}-table`]! }), { stone: [stone.dark!, stone.light!], dark, still: true, calm: () => true, onLive: () => {}, byHand: true, trust: true })
  stage.size(W, H); stage.show(scene)
  await document.fonts.load('600 80px "Hanken Grotesk"')
  while (!stage.complete) { stage.move(0.02, false); await new Promise(r => setTimeout(r, 30)) }
  stage.move(0.02)
  const copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height; copy.getContext('2d')!.drawImage(canvas, 0, 0)
  stage.close()
  return copy
}
/** Cuts a part out of a picture and brings it to a size of its own. `on` is a color to put under it. */
function part(from: HTMLCanvasElement, x: number, y: number, w: number, h: number, to: [number, number], on?: string) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; [c.width, c.height] = to; g.imageSmoothingQuality = 'high'
  if (on) { g.fillStyle = on; g.fillRect(0, 0, ...to) }
  g.drawImage(from, x, y, w, h, 0, 0, ...to); return c
}
Object.assign(window, { still: async (name: string, dark: boolean) => {
  if (name === 'piece' || name === 'print') { // The bishop by itself, for small things, and the photo of it that the file tools work on.
    const W = 600, H = 1000, only = name === 'piece', c = await draw(dark, W, H, { at: stops[''], x: W / 2, foot: H * (only ? 0.96 : 0.86), tall: H * (only ? 0.92 : 0.68), rise: 0.16, alone: only ? 'piece' : undefined, rests: true }), k = c.width / W
    return only ? out(part(c, 40 * k, 0, 520 * k, H * k, [260, 500]), 0.9) : out(part(c, 0, 125 * k, W * k, 750 * k, [576, 720], '#dedbcd'), 0.86)
  }
  if (name === 'corner') { // An empty corner of the board, for a list with nothing in it. It lies on the page's paper, so there's no wall.
    const W = 1400, H = 640, c = await draw(dark, W, H, { at: nowhere, instead: 'nothing', x: 620, foot: 330, tall: 640, rise: 0.42, alone: 'board', rests: true }), g = c.getContext('2d')!, all = g.getImageData(0, 0, c.width, c.height)
    for (let i = 3, none = dark ? 44 : 14; i < all.data.length; i += 4) all.data[i] = (Math.max(0, all.data[i] - none) * 255) / (255 - none) // What's left of the wall is only its grain.
    g.putImageData(all, 0, 0)
    return out(part(c, 0, 0, c.width, c.height, [W, H]), 0.8)
  }
  const { still: { foot, tall, reach: [left, right] }, ...look }: Look = views[name as ViewName], H = HIGH, W = (left + right) * H, c = await draw(dark, W, H, { ...look, at: name === 'nowhere' ? nowhere : stops[''], x: left * H, foot: foot * H, tall: tall * H })
  return out(part(c, 0, 0, c.width, c.height, [Math.round(W), H], dark ? '#15110d' : '#dedbcd'), 0.82)
} })
