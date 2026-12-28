/**
 * When a session ends, the page stays and the person signs in again on top of it. Whatever was on its way to the server waits here meanwhile, and then goes on.
 * So nobody has to type, choose or start anything twice.
 */
let waiting: ((back: boolean) => void)[] = [], shut = false
/** From now on nothing is sent, except for signing in. */
export const hold = () => { shut = true }
export const onHold = () => shut
/** Asks for the person, and waits until they're signed in again. False: they aren't coming back. */
export const signedInAgain = (signal?: AbortSignal | null) => new Promise<boolean>(done => {
  if (signal?.aborted) return done(false)
  waiting.push(done); signal?.addEventListener('abort', () => done(false), { once: true })
  dispatchEvent(new Event('bishop-signed-out'))
})
/** Everything that waited goes on, or gives up. */
export const letGo = (back: boolean) => { const all = waiting; waiting = []; shut = false; all.forEach(done => done(back)) }
