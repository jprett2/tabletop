import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nameLegible } from './hexLayout.js'
import { NAME_SETTLE_MS, SettledScale } from './settledScale.svelte.js'

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
})

describe('the scale the map’s names follow', () => {
    it('takes the first scale at once', () => {
        const scale = new SettledScale()
        scale.see(0.7)
        expect(scale.current).toBe(0.7)
    })

    it('follows a zoom only once it holds still, so a name near its threshold never flickers', () => {
        const name = 'Georgetown'
        // A zoom that passes back and forth across the name's threshold, a frame at a time.
        const threshold = [0.5, 2].reduce((low, high) => {
            for (let step = 0; step < 40; step++) {
                const middle = (low + high) / 2
                if (nameLegible(name, middle)) high = middle
                else low = middle
            }
            return (low + high) / 2
        })
        const frames = [0.98, 1.01, 0.99, 1.02, 0.995, 1.03].map((share) => share * threshold)
        const scale = new SettledScale()
        scale.see(frames[0] ?? 1)
        const shown: boolean[] = []
        for (const frame of frames.slice(1)) {
            scale.see(frame)
            vi.advanceTimersByTime(16)
            shown.push(nameLegible(name, scale.current ?? 0))
        }
        // While the view moved the name kept the state it started in.
        expect(shown.every((legible) => !legible)).toBe(true)
        vi.advanceTimersByTime(NAME_SETTLE_MS)
        expect(scale.current).toBe(frames.at(-1))
        expect(nameLegible(name, scale.current ?? 0)).toBe(true)
    })

    it('drops a pending scale when the view returns to the one shown', () => {
        const scale = new SettledScale()
        scale.see(1)
        scale.see(1.4)
        scale.see(1)
        vi.advanceTimersByTime(NAME_SETTLE_MS * 2)
        expect(scale.current).toBe(1)
    })
})
