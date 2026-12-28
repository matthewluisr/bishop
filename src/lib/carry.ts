import type { Sample } from '../api'
import { config } from '../config'
import type { Service, ServiceId } from '../data/services'
import { draw } from './images'

/** A picture on its way from one service to another. It's only ever in this page's memory, and gone after a reload. */
let held: { to: ServiceId; sample: Sample } | null = null
export const hand = (to: ServiceId, sample: Sample) => { held = { to, sample } }
export const received = (at: ServiceId) => (held?.to === at ? held.sample : undefined)
export const forget = () => { held = null }

/** What was done to a picture before it's passed on. It goes in the file name. */
export type Change = 'crop' | 'enhanced' | 'face' | 'signature' | 'decoded'
/** These judge the photo as it was taken. A crop or a sharper copy can look like tampering to them. */
export const needsOriginal: ServiceId[] = ['spoof-detection', 'face-liveness', 'deepfake-detection']
const forSignatures: ServiceId[] = ['image-cropper', 'image-enhancer', 'image-quality-check', 'encoding-converter']
export const takesPicture = (s: Service, from: ServiceId, change?: Change) => s.connected && s.id !== from && (s.accepts.includes('photo') || s.id === 'encoding-converter') && (change !== 'signature' || forSignatures.includes(s.id))

/** Turns a result into a file every service takes: a JPG or PNG that isn't too large. */
export async function asPhoto(url: string, name: string): Promise<Pick<Sample, 'name' | 'url' | 'size' | 'type'>> {
  const { types, maxMb } = config.limits.image, blobOf = (c: HTMLCanvasElement, type: string) => new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('no picture'))), type, 0.92))
  let blob = await (await fetch(url)).blob()
  if (!types.includes(blob.type)) blob = await blobOf((await draw(url)).c, 'image/png')
  if (blob.size > maxMb * 1048576) {
    const { c, g } = await draw(url)
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height) // A JPG can't be see-through.
    blob = await blobOf(c, 'image/jpeg')
  }
  return { name: name.replace(/(\.\w+)?$/, blob.type === 'image/png' ? '.png' : '.jpg'), url: URL.createObjectURL(blob), size: blob.size, type: blob.type }
}
