import type { Lang, Text } from '../data/services'

/** The language to show a page in: the reader's own, or the only one it was written in. */
export const readIn = (title: Text, lang: Lang): Lang => (title[lang] ? lang : lang === 'en' ? 'id' : 'en')
