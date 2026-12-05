import { describe, expect, it } from 'vitest'
import { HEX_KIND_RULES, HEX_KINDS, isUrbanKind, type HexKind } from './hexKinds.js'

// The hex kind table (rules-interpretations.md, Hex kinds): cube limit, income for the first and
// a later railway, and the surcharge per cube.
const KIND_TABLE: Record<
    HexKind,
    { capacity: number | 'unlimited'; income?: [number, number]; terrain: number }
> = {
    plain: { capacity: 2, terrain: 0 },
    hills: { capacity: 2, terrain: 1 },
    mountain: { capacity: 1, terrain: 2 },
    trieste: { capacity: 'unlimited', income: [1, 1], terrain: 0 },
    town: { capacity: 2, income: [2, 1], terrain: 0 },
    'minor-city': { capacity: 2, income: [3, 2], terrain: 0 },
    'major-city': { capacity: 2, income: [4, 3], terrain: 0 },
    'major-capital': { capacity: 2, income: [5, 5], terrain: 0 },
    'istanbul-approach': { capacity: 2, income: [7, 7], terrain: 0 },
    istanbul: { capacity: 0, terrain: 0 }
}

describe('hex kinds (rules-interpretations.md, Hex kinds)', () => {
    it.each(HEX_KINDS)('gives %s its cube limit, incomes and surcharge', (kind) => {
        const rule = HEX_KIND_RULES[kind]
        const expected = KIND_TABLE[kind]
        expect(rule.capacity).toBe(expected.capacity)
        expect(rule.terrainSurcharge).toBe(expected.terrain)
        expect(rule.income && [rule.income.first, rule.income.second]).toEqual(expected.income)
    })

    it('counts every kind as urban but the rural hexes and inner Istanbul', () => {
        expect(HEX_KINDS.filter(isUrbanKind)).toEqual([
            'trieste',
            'town',
            'minor-city',
            'major-city',
            'major-capital',
            'istanbul-approach'
        ])
    })

    it('charges $1 for an occupied hex everywhere but the Istanbul Approaches', () => {
        for (const kind of HEX_KINDS) {
            expect(HEX_KIND_RULES[kind].occupiedSurcharge).toBe(
                kind === 'istanbul-approach' ? 0 : 1
            )
        }
    })

    it('lets an Istanbul Approach cube in only by a one-cube Start, free, one per player', () => {
        const approach = HEX_KIND_RULES['istanbul-approach']
        expect(approach.entry).toBe('single-cube-start')
        expect(approach.freeCube).toBe(true)
        expect(approach.onePerPlayer).toBe(true)
        for (const kind of HEX_KINDS.filter((other) => other !== 'istanbul-approach')) {
            expect(HEX_KIND_RULES[kind].freeCube).toBe(false)
            expect(HEX_KIND_RULES[kind].onePerPlayer).toBe(false)
        }
    })

    it('never lets a cube into inner Istanbul, and lets one into every other kind by any build', () => {
        for (const kind of HEX_KINDS) {
            const expected =
                kind === 'istanbul'
                    ? 'never'
                    : kind === 'istanbul-approach'
                      ? 'single-cube-start'
                      : 'any-build'
            expect(HEX_KIND_RULES[kind].entry).toBe(expected)
        }
    })

    it('counts Towns, Minor Cities and Major Cities for their city awards and no other kind', () => {
        expect(
            Object.fromEntries(
                HEX_KINDS.flatMap((kind) => {
                    const award = HEX_KIND_RULES[kind].cityAward
                    return award ? [[kind, award]] : []
                })
            )
        ).toEqual({ town: 'towns', 'minor-city': 'minor-cities', 'major-city': 'major-cities' })
    })
})
