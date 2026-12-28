import { keywords } from '../data/keywords'
import { purposes } from '../data/purposes'
import { categories, type Lang, type Place } from '../data/services'

/** Small words people type in a question, which say nothing about the service. */
const small = new Set('a an and any are as at be can check checking could did do does for from have how i if in is it its me my need of on or please should some something test that the their them there these they this to too want was were what where which with would you your ada adalah agar akan apa apakah atau bagaimana bahwa bisa cara cek dan dapat dari dengan di harus ingin ini itu jika kalau ke mana mau memeriksa mencari menggunakan mengecek periksa pada perlu saya sebuah seorang suatu sudah tes tolong untuk yang'.split(' '))
/** A word with its ending taken off, so "sharper" finds "sharpen" and "fotonya" finds "foto". */
export const stem = (w: string) => (w.length < 5 ? w : w.replace(/(nya|ing|ers?|ed|es|s)$/, '')).replace(/e$/, x => (w.length > 5 ? '' : x))
export const has = (text: string, w: string) => text.startsWith(w) || text.includes(` ${w}`)
export const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Services that fit what someone typed, a word or a whole question. The ones that fit most of its words come first, and a word in the name counts most. */
export function rank<T extends Place>(q: string, all: T[], lang: Lang) {
  const typed = plain(q).split(' ').filter(Boolean), telling = typed.filter(w => !small.has(w)), words = (telling.length ? telling : typed).map(stem)
  if (!words.length) return []
  const list = all.map(s => {
    const p = purposes[s.id], name = plain(`${s.name.en} ${s.name.id}`), near = plain(`${s.description[lang]} ${keywords[s.id]} ${categories.find(c => c.id === s.category)!.name[lang]}`), far = plain([p.why, ...p.when].map(x => x[lang]).join(' '))
    const each = words.map(w => (has(name, w) ? 0 : has(near, w) ? 1 : has(far, w) ? 3 : -1)), hits = each.filter(n => n >= 0)
    return { s, hits: hits.length, n: hits.reduce<number>((a, b) => a + b, 0), of: words.length }
  }), most = Math.max(...list.map(x => x.hits))
  return most ? list.filter(x => x.hits === most).sort((a, b) => a.n - b.n) : []
}
