import { describe, expect, it } from 'vitest'
import { BALKAN_HEXES, BALKAN_MAP } from './balkanMap.js'
import { isNamedHex } from './boardMap.js'
import { BUSINESS_INTERESTS } from './cards.js'
import { HEX_KINDS, type HexKind } from './hexKinds.js'
import type { HexId } from './hexes.js'

// The provisional board's count of each kind, for checking against the printed board once it
// replaces these hexes.
const KIND_COUNTS: Record<HexKind, number> = {
    plain: 98,
    hills: 54,
    mountain: 29,
    trieste: 1,
    town: 23,
    'minor-city': 15,
    'major-city': 8,
    'major-capital': 3,
    'istanbul-approach': 3,
    istanbul: 1
}

function reachableFrom(start: HexId): Set<HexId> {
    const seen = new Set([start])
    const frontier = [start]
    for (let hexId = frontier.pop(); hexId !== undefined; hexId = frontier.pop()) {
        for (const adjacent of BALKAN_MAP.adjacentHexIds(hexId)) {
            if (!seen.has(adjacent)) {
                seen.add(adjacent)
                frontier.push(adjacent)
            }
        }
    }
    return seen
}

describe('the board', () => {
    it.each(HEX_KINDS)('holds the recorded count of %s hexes', (kind) => {
        expect(BALKAN_MAP.hexesOfKind(kind)).toHaveLength(KIND_COUNTS[kind])
    })

    it('repeats no position', () => {
        expect(new Set(BALKAN_HEXES.map((hex) => hex.id)).size).toBe(BALKAN_HEXES.length)
    })

    it('names 50 urban hexes and inner Istanbul, each name once', () => {
        const named = BALKAN_MAP.hexes.filter(isNamedHex)
        expect(named.filter((hex) => BALKAN_MAP.isUrban(hex.id))).toHaveLength(50)
        expect(named.filter((hex) => hex.kind === 'istanbul').map((hex) => hex.name)).toEqual([
            'Istanbul'
        ])
        expect(new Set(named.map((hex) => hex.name)).size).toBe(named.length)
    })

    it('places Trieste, and exactly three Istanbul Approaches around one inner Istanbul', () => {
        expect(BALKAN_MAP.hexesOfKind('trieste').map((hexId) => BALKAN_MAP.nameOf(hexId))).toEqual([
            'Trieste'
        ])
        const [istanbul] = BALKAN_MAP.hexesOfKind('istanbul')
        const approaches = BALKAN_MAP.hexesOfKind('istanbul-approach')
        expect(approaches.every((hexId) => BALKAN_MAP.areAdjacent(hexId, istanbul))).toBe(true)
    })

    it('reaches every hex from every other', () => {
        expect(reachableFrom(BALKAN_HEXES[0].id).size).toBe(BALKAN_HEXES.length)
    })
})

describe('the Business Interest cards', () => {
    it('are 19, each on a different urban hex of the board', () => {
        expect(BUSINESS_INTERESTS).toHaveLength(19)
        const hexIds = BUSINESS_INTERESTS.map((card) => card.hexId)
        expect(new Set(hexIds).size).toBe(19)
        expect(new Set(BUSINESS_INTERESTS.map((card) => card.id)).size).toBe(19)
        for (const hexId of hexIds) {
            expect(BALKAN_MAP.hasHex(hexId) && BALKAN_MAP.isUrban(hexId)).toBe(true)
        }
    })

    it('count twelve at $3, five at $4 and two at $5', () => {
        const values = BUSINESS_INTERESTS.map((card) => card.value)
        expect([3, 4, 5].map((value) => values.filter((each) => each === value).length)).toEqual([
            12, 5, 2
        ])
    })

    it('stand on no Istanbul Approach', () => {
        for (const card of BUSINESS_INTERESTS) {
            expect(BALKAN_MAP.kind(card.hexId)).not.toBe('istanbul-approach')
        }
    })
})
