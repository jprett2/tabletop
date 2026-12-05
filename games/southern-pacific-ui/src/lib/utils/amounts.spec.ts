import { describe, expect, it } from 'vitest'
import { counterStart, stepAmount, withinRange } from './amounts.js'

describe('amount steppers', () => {
    const range = { lowest: 0, highest: 9 }

    it('steps within the range and stops at its ends', () => {
        expect(stepAmount(4, 1, range)).toBe(5)
        expect(stepAmount(9, 1, range)).toBe(9)
        expect(stepAmount(0, -1, range)).toBe(0)
    })

    it('takes only whole amounts inside the range', () => {
        expect(withinRange(0, range)).toBe(true)
        expect(withinRange(9, range)).toBe(true)
        expect(withinRange(10, range)).toBe(false)
        expect(withinRange(-1, range)).toBe(false)
        expect(withinRange(2.5, range)).toBe(false)
        expect(withinRange(Number.NaN, range)).toBe(false)
    })

    it('starts a counter a dollar above the price named, or a dollar below when that is the most', () => {
        expect(counterStart(4, range)).toBe(5)
        expect(counterStart(9, range)).toBe(8)
    })
})
