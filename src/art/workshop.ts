import { recipe, type Scene } from './plates'
import type { Relief, Slowly } from './relief'

/** Lets the page go on for a moment. `idle` waits until it has nothing better to do. */
export const breathe = (idle = false) => new Promise<void>(go => { if (idle && 'requestIdleCallback' in window) requestIdleCallback(() => go(), { timeout: 400 }); else { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go() }; c.port2.postMessage(0) } })
/** Works through something that takes a while in pieces of a few milliseconds. `on` says whether it's still needed, and `idle` whether it can wait until the page has nothing better to do. */
export async function slowly<T>(work: Slowly<T>, on: () => boolean, idle = () => false): Promise<T | undefined> {
  for (;;) {
    const end = performance.now() + (idle() ? 5 : 9)
    let part
    do part = work.next(); while (!part.done && performance.now() < end)
    if (part.done) return part.value
    await breathe(idle())
    if (!on()) return
  }
}

/** Where the plates are engraved: one at a time, first the one that's needed now, and then the others while nobody is waiting. */
export class Workshop {
  private ready = new Map<Scene, Relief>(); private begun = new Map<Scene, Slowly<Relief>>(); private list: Scene[] = []; private urgent: Scene | null = null; private busy = false
  constructor(private done: (scene: Scene) => void) {}
  /** The plate, once it's ready. */
  get(scene: Scene) { return this.ready.get(scene) }
  want(scene: Scene) { this.urgent = scene; if (!this.ready.has(scene)) { this.list = [scene, ...this.list.filter(s => s !== scene)]; void this.run() } }
  later(scenes: Scene[]) { this.list.push(...scenes.filter(s => !this.ready.has(s) && !this.list.includes(s))); void this.run() }
  /** The graphics card had the only copy, and it's gone. */
  clear() { this.ready.clear(); this.begun.clear() }
  private async run() {
    if (this.busy) return
    this.busy = true
    while (this.list.length) {
      const scene = this.list[0], later = () => scene !== this.urgent, work = this.begun.get(scene) ?? recipe(scene)
      this.begun.set(scene, work)
      const plate = await slowly(work, () => this.list[0] === scene, later)
      if (!plate) continue // Another one is needed first. This one goes on from here.
      this.begun.delete(scene); this.ready.set(scene, plate); this.list = this.list.filter(s => s !== scene); this.done(scene)
      await breathe(later())
    }
    this.busy = false
  }
}
