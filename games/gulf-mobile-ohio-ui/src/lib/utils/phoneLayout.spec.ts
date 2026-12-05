import { describe, expect, it } from 'vitest'
import { panesAt } from './phoneLayout.svelte.js'

describe('the table’s panes by width', () => {
    it('moves the railroad cards to the right pane from 1600 px, and keeps them under the map below', () => {
        expect(panesAt(1880).railroadsInPane).toBe(true)
        expect(panesAt(1600).railroadsInPane).toBe(true)
        for (const width of [1599, 1280, 744, 640]) {
            expect(panesAt(width).railroadsInPane, `${width} px`).toBe(false)
        }
    })

    it('reads its widths in rem, so a larger default font moves the breakpoint with it', () => {
        expect(panesAt(1880, 20).railroadsInPane).toBe(false)
        expect(panesAt(2000, 20).railroadsInPane).toBe(true)
    })
})
