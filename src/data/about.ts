import type { Text } from './services'
export interface About { team: { name: string; role: Text }[]; contact: string }
/** Real names and contact details for the About page. Anything left empty isn't shown. The demo uses sample names instead. */
export const about: About = {
  team: [],
  contact: '',
}
