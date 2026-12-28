import { unzip, zip } from 'fflate'
import { config } from '../config'

export const toBase64 = async (url: string) => {
  const blob = await (await fetch(url)).blob()
  return new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(r.error); r.readAsDataURL(blob) })
}
type Found = { media: 'image' | 'audio' | 'video'; type: string; extension: string }
/** Works out what a file is from its first bytes, since pasted text carries no file name. */
export function sniff(b: string): Found | null {
  const is = (media: Found['media'], sub: string, extension = sub): Found => ({ media, type: `${media}/${sub}`, extension })
  if (b.startsWith('\x89PNG')) return is('image', 'png')
  if (b.startsWith('\xff\xd8\xff')) return is('image', 'jpeg', 'jpg')
  if (b.startsWith('GIF8')) return is('image', 'gif')
  if (b.startsWith('RIFF')) return b.slice(8, 12) === 'WEBP' ? is('image', 'webp') : b.slice(8, 12) === 'WAVE' ? is('audio', 'wav') : null
  if (b.startsWith('ID3') || /^\xff[\xe2-\xfb]/.test(b)) return is('audio', 'mpeg', 'mp3')
  if (b.startsWith('OggS')) return is('audio', 'ogg')
  if (b.slice(4, 8) === 'ftyp') return is('video', 'mp4')
  if (b.startsWith('\x1aE\xdf\xa3')) return is('video', 'webm')
  return null
}
export function fromBase64(text: string): (Found & { url: string }) | null {
  const claimed = text.match(/^\s*data:((image|audio|video)\/[\w.+-]+)/), raw = text.replace(/^\s*data:[^,]*,/, '').replace(/\s/g, '')
  try {
    const bin = atob(raw), found = sniff(bin.slice(0, 16))
    if (!found) return null
    // The same container can hold sound or video. Trust the label if there is one.
    const media = found.extension === 'webm' && claimed?.[2] === 'audio' ? 'audio' : found.media
    return { ...found, media, url: URL.createObjectURL(new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: found.type })) }
  } catch { return null }
}
/** Sample rate written in a WAV header, or null for other formats. */
export async function wavRate(url: string): Promise<number | null> {
  const v = new DataView(await (await (await fetch(url)).blob()).slice(0, 44).arrayBuffer())
  return v.byteLength >= 28 && v.getUint32(0) === 0x52494646 && v.getUint32(12) === 0x666d7420 ? v.getUint32(24, true) : null
}

/** Opens a ZIP in the browser and returns the images in it, so no large archive has to be uploaded. `tooBig` names the ones that are over the limit, which stay packed. */
export function imagesInZip(file: File, most: number): Promise<{ images: File[]; tooBig: string[] }> {
  const max = config.limits.image.maxMb * 1048576, tooBig: string[] = []
  return file.arrayBuffer().then(buf => new Promise((ok, no) => {
    let taken = 0
    unzip(new Uint8Array(buf), { filter: f => /\.(jpe?g|png)$/i.test(f.name) && !/(^|\/)(__MACOSX\/|\.)/.test(f.name) && (f.originalSize <= max || !tooBig.push(f.name)) && taken++ < most }, (e, out) => {
      if (e) return no(e)
      // Folders often say who or what is in the photo, so they stay in the name unless every file shares the same one.
      const paths = Object.keys(out), top = paths[0]?.includes('/') ? paths[0].slice(0, paths[0].indexOf('/') + 1) : '', shared = top && paths.every(p => p.startsWith(top)) ? top.length : 0
      ok({ images: Object.entries(out).map(([n, d]) => new File([d as BlobPart], n.slice(shared), { type: /png$/i.test(n) ? 'image/png' : 'image/jpeg' })), tooBig })
    })
  }))
}
export async function zipFiles(files: { name: string; url: string }[]): Promise<string> {
  const used = new Set<string>(), entries: Record<string, Uint8Array> = {}
  for (const f of files) {
    let n = f.name
    for (let i = 2; used.has(n); i++) n = f.name.replace(/(\.\w+)?$/, ` ${i}$1`)
    used.add(n); entries[n] = new Uint8Array(await (await fetch(f.url)).arrayBuffer())
  }
  return new Promise((ok, no) => zip(entries, { level: 0 }, (e, d) => (e ? no(e) : ok(URL.createObjectURL(new Blob([d as BlobPart], { type: 'application/zip' }))))))
}

/** Recordings become plain WAV, which every engine accepts, at a known sample rate. */
export async function toWav(blob: Blob, rate = 16000): Promise<Blob> {
  const src = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer())
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(src.duration * rate)), rate), node = ctx.createBufferSource()
  node.buffer = src; node.connect(ctx.destination); node.start()
  const d = (await ctx.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2)), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, d.length * 2, true)
  d.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true))
  return new Blob([v], { type: 'audio/wav' })
}
