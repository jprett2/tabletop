import { untrack } from 'svelte'

/** How long the view's scale must hold still before the map's names follow it, in ms. */
export const NAME_SETTLE_MS = 150

/**
 * The scale the map's view settles at. A zoom, by hand or animated, passes through every scale on
 * its way, and a name drawn only from a legible size (`nameLegible`) would come and go with each
 * frame near its threshold; the names follow this instead, which takes the first scale at once and
 * every later one only once the view has held it for `wait` ms.
 */
export class SettledScale {
    current: number | undefined = $state(undefined)
    private pending: number | undefined
    private timer: ReturnType<typeof setTimeout> | undefined

    constructor(private readonly wait = NAME_SETTLE_MS) {}

    see(scale: number) {
        untrack(() => {
            if (this.current === undefined) {
                this.current = scale
                return
            }
            if (scale === this.pending) return
            clearTimeout(this.timer)
            this.timer = undefined
            this.pending = undefined
            if (scale === this.current) return
            this.pending = scale
            this.timer = setTimeout(() => {
                this.timer = undefined
                this.pending = undefined
                this.current = scale
            }, this.wait)
        })
    }

    dispose() {
        clearTimeout(this.timer)
        this.timer = undefined
    }
}
