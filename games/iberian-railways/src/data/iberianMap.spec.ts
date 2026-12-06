import { describe, expect, it } from 'vitest'
import { IBERIAN_HEXES, IBERIAN_MAP } from './iberianMap.js'
import { isNamedHex } from './boardMap.js'
import { BUSINESS_INTERESTS } from './cards.js'
import { HEX_KINDS, type HexKind } from './hexKinds.js'
import type { HexId } from './hexes.js'

// The provisional board's count of each kind, for checking against the printed board once it
// replaces these hexes.
const KIND_COUNTS: Record<HexKind, number> = {
    plain: 68,
    hills: 30,
    river: 22,
    town: 33,
    'minor-city': 10,
    'major-city': 5,
    lisbon: 1,
    'outer-madrid': 6,
    'inner-madrid': 1
}

// Steps between two hexes through the board, or every hex's steps from one.
function stepsFrom(start: HexId): Map<HexId, number> {
    const steps = new Map([[start, 0]])
    const queue = [start]
    for (const hexId of queue) {
        for (const adjacent of IBERIAN_MAP.adjacentHexIds(hexId)) {
            if (!steps.has(adjacent)) {
                steps.set(adjacent, (steps.get(hexId) ?? 0) + 1)
                queue.push(adjacent)
            }
        }
    }
    return steps
}

function hexNamed(name: string): HexId {
    const hex = IBERIAN_MAP.hexes.find((each) => isNamedHex(each) && each.name === name)
    if (!hex) {
        throw new Error(`No hex named ${name}`)
    }
    return hex.id
}

describe('the board', () => {
    it.each(HEX_KINDS)('holds the recorded count of %s hexes', (kind) => {
        expect(IBERIAN_MAP.hexesOfKind(kind)).toHaveLength(KIND_COUNTS[kind])
    })

    it('repeats no position', () => {
        expect(new Set(IBERIAN_HEXES.map((hex) => hex.id)).size).toBe(IBERIAN_HEXES.length)
    })

    it('names 49 urban hexes and inner Madrid, each name once', () => {
        const named = IBERIAN_MAP.hexes.filter(isNamedHex)
        expect(named.filter((hex) => IBERIAN_MAP.isUrban(hex.id))).toHaveLength(49)
        expect(named.filter((hex) => hex.kind === 'inner-madrid').map((hex) => hex.name)).toEqual([
            'Madrid'
        ])
        expect(new Set(named.map((hex) => hex.name)).size).toBe(named.length)
    })

    it('rings inner Madrid with exactly its six outer hexes', () => {
        const [madrid] = IBERIAN_MAP.hexesOfKind('inner-madrid')
        expect(IBERIAN_MAP.adjacentHexIds(madrid).toSorted()).toEqual(
            IBERIAN_MAP.hexesOfKind('outer-madrid').toSorted()
        )
    })

    it('names Lisbon as its one Lisbon hex', () => {
        expect(IBERIAN_MAP.hexesOfKind('lisbon').map((hexId) => IBERIAN_MAP.nameOf(hexId))).toEqual(
            ['Lisbon']
        )
    })

    it('puts Toledo beside an outer Madrid hex', () => {
        const toledo = hexNamed('Toledo')
        expect(IBERIAN_MAP.kind(toledo)).toBe('town')
        expect(
            IBERIAN_MAP.adjacentHexIds(toledo).some(
                (hexId) => IBERIAN_MAP.kind(hexId) === 'outer-madrid'
            )
        ).toBe(true)
    })

    it('puts Lisbon, Évora and Badajoz a few hexes apart, Évora between', () => {
        const fromEvora = stepsFrom(hexNamed('Évora'))
        expect(fromEvora.get(hexNamed('Lisbon'))).toBeLessThanOrEqual(3)
        expect(fromEvora.get(hexNamed('Badajoz'))).toBeLessThanOrEqual(3)
    })

    it('reaches every hex from every other', () => {
        expect(stepsFrom(IBERIAN_HEXES[0].id).size).toBe(IBERIAN_HEXES.length)
    })
})

describe('the Business Interest cards', () => {
    it('are 16, each on a different urban hex of the board', () => {
        expect(BUSINESS_INTERESTS).toHaveLength(16)
        const hexIds = BUSINESS_INTERESTS.map((card) => card.hexId)
        expect(new Set(hexIds).size).toBe(16)
        expect(new Set(BUSINESS_INTERESTS.map((card) => card.id)).size).toBe(16)
        for (const hexId of hexIds) {
            expect(IBERIAN_MAP.hasHex(hexId) && IBERIAN_MAP.isUrban(hexId)).toBe(true)
        }
    })

    it('are ten $3 Minor Cities, five $4 Major Cities and one $5 Lisbon', () => {
        const byKind = (kind: HexKind) =>
            BUSINESS_INTERESTS.filter((card) => IBERIAN_MAP.kind(card.hexId) === kind)
        expect(byKind('minor-city').map((card) => card.value)).toEqual(Array(10).fill(3))
        expect(byKind('major-city').map((card) => card.value)).toEqual(Array(5).fill(4))
        expect(byKind('lisbon').map((card) => card.value)).toEqual([5])
    })
})
