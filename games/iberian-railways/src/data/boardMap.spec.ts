import { describe, expect, it } from 'vitest'
import { FIXTURE_MAP, FX } from '../testing/fixtureMap.js'
import { BoardMap } from './boardMap.js'
import { HEX_KINDS } from './hexKinds.js'
import { hexCoordinates, hexIdAt, neighbourCellIds } from './hexes.js'

describe('hex ids', () => {
    it('name a hex by its printed row and doubled column', () => {
        expect(hexIdAt({ row: 2, dcol: 6 })).toBe('hex.2-6')
        expect(hexCoordinates('hex.11-29')).toEqual({ row: 11, dcol: 29 })
    })

    it('find the six cells sharing a side with a hex: (r, d±2) and (r±1, d±1)', () => {
        expect(neighbourCellIds('hex.3-5').toSorted()).toEqual(
            ['hex.3-3', 'hex.3-7', 'hex.2-4', 'hex.2-6', 'hex.4-4', 'hex.4-6'].toSorted()
        )
    })
})

describe('the board map', () => {
    it('lists its hexes in reading order', () => {
        const ids = FIXTURE_MAP.hexes.map((hex) => hex.id)
        expect(ids.slice(0, 3)).toEqual([FX.lisbon, FX.plainNorthWest, FX.alba])
        expect(ids.at(-1)).toBe(FX.outerSouthEast)
    })

    it('makes two hexes adjacent only when they share a side on the board', () => {
        expect(FIXTURE_MAP.adjacentHexIds(FX.alba).toSorted()).toEqual(
            [FX.plainNorthWest, FX.plainAlbaBrena, FX.river, FX.plainAlbaFara].toSorted()
        )
        expect(FIXTURE_MAP.areAdjacent(FX.dravo, FX.fara)).toBe(true)
        expect(FIXTURE_MAP.areAdjacent(FX.alba, FX.brena)).toBe(false)
    })

    it('reads each hex kind, its rule and its name', () => {
        expect(FIXTURE_MAP.kind(FX.brena)).toBe('minor-city')
        expect(FIXTURE_MAP.rule(FX.hillsBrenaCorvo).terrainSurcharge).toBe(1)
        expect(FIXTURE_MAP.rule(FX.river).terrainSurcharge).toBe(1)
        expect(FIXTURE_MAP.nameOf(FX.corvo)).toBe('Corvo')
        expect(FIXTURE_MAP.nameOf(FX.madrid)).toBe('Madrid')
        expect(FIXTURE_MAP.nameOf(FX.outerNorthWest)).toBeUndefined()
        expect(FIXTURE_MAP.isUrban(FX.outerWest)).toBe(true)
        expect(FIXTURE_MAP.isUrban(FX.lisbon)).toBe(true)
        expect(FIXTURE_MAP.isUrban(FX.madrid)).toBe(false)
    })

    it('refuses a definition that repeats a hex', () => {
        expect(
            () =>
                new BoardMap({
                    hexes: [
                        { id: 'hex.0-0', kind: 'plain' },
                        { id: 'hex.0-0', kind: 'hills' }
                    ]
                })
        ).toThrow('repeats a hex id')
    })

    it('has a fixture holding every kind, with six outer hexes around inner Madrid', () => {
        expect(new Set(FIXTURE_MAP.hexes.map((hex) => hex.kind))).toEqual(new Set(HEX_KINDS))
        expect(FIXTURE_MAP.adjacentHexIds(FX.madrid).toSorted()).toEqual(
            FIXTURE_MAP.hexesOfKind('outer-madrid').toSorted()
        )
        expect(FIXTURE_MAP.hexesOfKind('outer-madrid')).toHaveLength(6)
    })
})
