import { config } from '../config'
/** Today, or a number of days from now, as YYYY-MM-DD in the organisation's time zone. */
export const day = (add = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: config.timeZone }).format(new Date(Date.now() + add * 86_400_000))
export const dayOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: config.timeZone }).format(new Date(iso))
export const expired = (expiresOn: string | null) => expiresOn !== null && expiresOn < day()
