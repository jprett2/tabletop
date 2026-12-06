import { describe, expect, it } from 'vitest'
import { ALBUQUERQUE, Decision } from '@tabletop/texas-pacific'
import { buildTerms, decisionLabel, goWestLabel } from './prompts.js'

describe('the action box’s labels', () => {
    it('name a Decision by its marker’s place, or at End', () => {
        expect(
            decisionLabel({ decision: Decision.Track, marker: 2, end: 5, available: true })
        ).toBe('Track, 2 of 5')
        expect(
            decisionLabel({ decision: Decision.Stock, marker: 3, end: 3, available: false })
        ).toBe('Stock, at End')
    })

    it('count the builds left, any for the T&P, or name the last build once none is left', () => {
        expect(buildTerms({ buildsLeft: 3, built: [] })).toBe('3 builds left')
        expect(buildTerms({ buildsLeft: 1, built: ['c13r07', 'houston'] })).toBe('1 build left')
        expect(buildTerms({ buildsLeft: undefined, built: [] })).toBe('any builds')
        expect(buildTerms({ buildsLeft: 0, built: ['c01r02', 'c01r03', ALBUQUERQUE] })).toBe(
            'built Albuquerque'
        )
        expect(buildTerms({ buildsLeft: 0, built: ['c13r07'] })).toBe('no builds left')
    })

    it('give Go West its payout a share as a figure', () => {
        expect(goWestLabel(4)).toBe('Go West · $4 a share')
    })
})
