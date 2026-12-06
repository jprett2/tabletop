import { describe, expect, it } from 'vitest'
import { HEX_KIND_RULES, HEX_KINDS, isUrbanKind, type HexKind } from './hexKinds.js'

// The hex kind table (rules-interpretations.md, Hex kinds): cube limit, income for the first and
// a later railway, and the surcharge per cube.
const KIND_TABLE: Record<
    HexKind,
    { capacity: number; income?: [number, number]; terrain: number }
> = {
    plain: { capacity: 2, terrain: 0 },
    hills: { capacity: 2, terrain: 1 },
    river: { capacity: 2, terrain: 1 },
    town: { capacity: 2, income: [2, 1], terrain: 0 },
    'minor-city': { capacity: 2, income: [3, 2], terrain: 0 },
    'major-city': { capacity: 2, income: [4, 3], terrain: 0 },
    lisbon: { capacity: 2, income: [5, 4], terrain: 0 },
    'outer-madrid': { capacity: 1, income: [6, 6], terrain: 0 },
    'inner-madrid': { capacity: 0, terrain: 0 }
}

describe('hex kinds (rules-interpretations.md, Hex kinds)', () => {
    it.each(HEX_KINDS)('gives %s its cube limit, incomes and surcharge', (kind) => {
        const rule = HEX_KIND_RULES[kind]
        const expected = KIND_TABLE[kind]
        expect(rule.capacity).toBe(expected.capacity)
        expect(rule.terrainSurcharge).toBe(expected.terrain)
        expect(rule.income && [rule.income.first, rule.income.second]).toEqual(expected.income)
    })

    it('counts every kind as urban but the rural hexes and inner Madrid', () => {
        expect(HEX_KINDS.filter(isUrbanKind)).toEqual([
            'town',
            'minor-city',
            'major-city',
            'lisbon',
            'outer-madrid'
        ])
    })

    it('lets a player hold a cube in only one outer Madrid hex, and limits no other kind so', () => {
        for (const kind of HEX_KINDS) {
            expect(HEX_KIND_RULES[kind].onePerPlayer).toBe(kind === 'outer-madrid')
        }
    })

    it('holds no cube in inner Madrid, one in each outer Madrid hex and two anywhere else', () => {
        expect(HEX_KINDS.filter((kind) => HEX_KIND_RULES[kind].capacity === 0)).toEqual([
            'inner-madrid'
        ])
        expect(HEX_KINDS.filter((kind) => HEX_KIND_RULES[kind].capacity === 1)).toEqual([
            'outer-madrid'
        ])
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
