/** What could be an ID number, a phone number or an account: nine digits or more, in a row or in groups. The server leaves them out in the same way. */
const long = /\+?\d(?:[ .\-/]?\d){8,}/g, date = String.raw`(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4})`, dates = new RegExp(`^${date}(?:[ -]${date})*$`)
/** Takes long numbers out of what someone typed, before it goes anywhere. */
export const withoutNumbers = (text: string) => { const out = text.replace(long, n => (dates.test(n) ? n : '[…]')); return { text: out, cut: out !== text } }
