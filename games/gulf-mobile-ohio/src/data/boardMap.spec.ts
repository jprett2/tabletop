import { describe, expect, it } from 'vitest'
import { FIXTURE_BOARD, FIXTURE_MAP, fixtureHexId } from '../testing/fixtureMap.js'
import { BoardMap } from './boardMap.js'
import { BOARD_MAPS } from './boardMaps.js'
import { hexCoordinates, hexIdAtColumn } from './hexes.js'
import { MAP_IDS } from './maps.js'

describe('flat hexes in staggered columns', () => {
    it('puts an odd column half a hex below its even neighbours', () => {
        expect(hexCoordinates(hexIdAtColumn({ col: 0, row: 0 }))).toEqual({ q: 0, r: 0 })
        expect(hexCoordinates(hexIdAtColumn({ col: 1, row: 0 }))).toEqual({ q: 1, r: 0 })
        expect(hexCoordinates(hexIdAtColumn({ col: 2, row: 0 }))).toEqual({ q: 2, r: -1 })
        expect(hexCoordinates(hexIdAtColumn({ col: 3, row: 2 }))).toEqual({ q: 3, r: 1 })
    })

    it('touches, from an even column, the next columns’ hexes on its own row and the row above', () => {
        expect(new Set(FIXTURE_BOARD.adjacentHexIds(fixtureHexId(2, 3)))).toEqual(
            new Set([
                fixtureHexId(2, 2),
                fixtureHexId(2, 4),
                fixtureHexId(1, 2),
                fixtureHexId(1, 3),
                fixtureHexId(3, 2),
                fixtureHexId(3, 3)
            ])
        )
    })

    it('touches, from an odd column, the next columns’ hexes on its own row and the row below', () => {
        expect(new Set(FIXTURE_BOARD.adjacentHexIds(fixtureHexId(1, 3)))).toEqual(
            new Set([
                fixtureHexId(1, 2),
                fixtureHexId(1, 4),
                fixtureHexId(0, 3),
                fixtureHexId(0, 4),
                fixtureHexId(2, 3),
                fixtureHexId(2, 4)
            ])
        )
    })

    it('leaves off the cells beyond the edge of the map', () => {
        expect(new Set(FIXTURE_BOARD.adjacentHexIds(fixtureHexId(0, 0)))).toEqual(
            new Set([fixtureHexId(0, 1), fixtureHexId(1, 0)])
        )
    })
})

describe('adjacency', () => {
    const boards: [string, BoardMap][] = [
        ['the test fixture', FIXTURE_BOARD],
        ...MAP_IDS.map((mapId): [string, BoardMap] => [mapId, BOARD_MAPS[mapId]])
    ]

    it.each(boards)('is symmetric on %s: every neighbour pair holds both ways', (_name, board) => {
        for (const hex of board.hexes) {
            for (const neighbour of board.adjacentHexIds(hex.id)) {
                expect(board.adjacentHexIds(neighbour)).toContain(hex.id)
            }
        }
    })

    it.each(boards)('never makes a hex its own neighbour on %s', (_name, board) => {
        for (const hex of board.hexes) {
            expect(board.adjacentHexIds(hex.id)).not.toContain(hex.id)
        }
    })
})

describe('the test fixture', () => {
    it('puts every named city of the Southern US, the eight starting homes among them, on a hex', () => {
        for (const city of FIXTURE_BOARD.cities) {
            expect(FIXTURE_BOARD.cityIn(FIXTURE_BOARD.cityHexId(city.id))).toBe(city.id)
        }
        expect(FIXTURE_BOARD.cities).toHaveLength(14)
        expect(FIXTURE_BOARD.railroads.filter((railroad) => railroad.starting)).toHaveLength(8)
    })
})

describe('the board model', () => {
    it('knows each hex’s kind: city, rural or mountain', () => {
        expect(FIXTURE_BOARD.kind(FIXTURE_BOARD.cityHexId('south-atlanta'))).toBe('city')
        expect(FIXTURE_BOARD.kind(fixtureHexId(1, 3))).toBe('rural')
        expect(FIXTURE_BOARD.kind(fixtureHexId(1, 1))).toBe('mountain')
    })

    it('finds a city by its hex and a hex by its city', () => {
        const atlanta = FIXTURE_BOARD.cityHexId('south-atlanta')
        expect(atlanta).toBe(fixtureHexId(2, 1))
        expect(FIXTURE_BOARD.cityIn(atlanta)).toBe('south-atlanta')
        expect(FIXTURE_BOARD.cityIn(fixtureHexId(1, 3))).toBeUndefined()
    })

    it('scores 2 for the 2 VP city and 1 for any other (rules-interpretations: City victory points)', () => {
        expect(FIXTURE_BOARD.cityVp('south-atlanta')).toBe(2)
        expect(FIXTURE_BOARD.cityVp('south-macon')).toBe(1)
    })

    it('lists a railroad’s start cities and the railroads that may start in a city', () => {
        expect(FIXTURE_BOARD.railroad('south-wp').startCityIds).toEqual([
            'south-atlanta',
            'south-montgomery'
        ])
        expect(FIXTURE_BOARD.railroadsStartingIn('south-atlanta')).toEqual(['south-mw', 'south-wp'])
    })

    it('refuses a map that lists a hex twice', () => {
        const hex = FIXTURE_MAP.hexes[0]
        expect(() => new BoardMap({ ...FIXTURE_MAP, hexes: [...FIXTURE_MAP.hexes, hex] })).toThrow(
            /twice/
        )
    })

    it('refuses a map that puts a city in two hexes', () => {
        expect(
            () =>
                new BoardMap({
                    ...FIXTURE_MAP,
                    hexes: [
                        ...FIXTURE_MAP.hexes,
                        { id: fixtureHexId(9, 9), kind: 'city', cityId: 'south-atlanta' }
                    ]
                })
        ).toThrow(/two hexes/)
    })

    it('refuses a city hex for a city the map does not list', () => {
        expect(
            () =>
                new BoardMap({
                    ...FIXTURE_MAP,
                    hexes: [
                        ...FIXTURE_MAP.hexes,
                        { id: fixtureHexId(9, 9), kind: 'city', cityId: 'france-paris' }
                    ]
                })
        ).toThrow(/france-paris/)
    })
})
