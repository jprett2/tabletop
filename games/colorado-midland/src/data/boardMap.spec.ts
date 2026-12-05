import { HexOrientation } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { FIXTURE_MAP } from '../testing/fixtureMap.js'
import { BoardMap, type MapDefinition } from './boardMap.js'
import { hexCoordinates, hexIdAt } from './hexes.js'

const board = new BoardMap(FIXTURE_MAP)

const withoutImpassable: MapDefinition = { ...FIXTURE_MAP, impassable: [] }

describe('hex ids', () => {
    it('name a hex by its axial coordinates, negative ones included', () => {
        expect(hexIdAt({ q: -1, r: 2 })).toBe('hex.-1.2')
        expect(hexCoordinates('hex.-1.2')).toEqual({ q: -1, r: 2 })
        expect(() => hexCoordinates('hex.1.2.5')).toThrow(/hex\.1\.2\.5/)
    })
})

describe('BoardMap on the fixture map', () => {
    it('looks hexes up by id and knows which ids it has', () => {
        expect(board.hasHex('hex.1.1')).toBe(true)
        expect(board.hasHex('hex.-1.1')).toBe(false)
        expect(board.hex('hex.3.0')).toEqual({ id: 'hex.3.0', terrain: 'pass', name: 'North Pass' })
        expect(() => board.hex('hex.9.9')).toThrow(/hex\.9\.9/)
    })

    it('lists its hexes in reading order, row by row, west to east', () => {
        expect(board.hexes.map((hex) => hex.id)).toEqual(FIXTURE_MAP.hexes.map((hex) => hex.id))
        const reversed = new BoardMap({ ...FIXTURE_MAP, hexes: [...FIXTURE_MAP.hexes].reverse() })
        expect(reversed.hexes.map((hex) => hex.id)).toEqual(board.hexes.map((hex) => hex.id))
    })

    it('gives each terrain kind its build cost: normal 1, difficult 2, pass 4, city 1, district 1', () => {
        expect(board.cost('hex.1.0')).toBe(1)
        expect(board.cost('hex.2.0')).toBe(2)
        expect(board.cost('hex.3.0')).toBe(4)
        expect(board.cost('hex.0.0')).toBe(1)
        expect(board.cost('hex.4.0')).toBe(1)
    })

    it('gives each terrain kind its capacity in railroads: normal 2, difficult 2, pass 1, city 3, district 3', () => {
        expect(board.capacity('hex.1.0')).toBe(2)
        expect(board.capacity('hex.2.0')).toBe(2)
        expect(board.capacity('hex.3.0')).toBe(1)
        expect(board.capacity('hex.0.0')).toBe(3)
        expect(board.capacity('hex.4.0')).toBe(3)
    })

    it('names the city or district of a hex, and the hex of a city or district', () => {
        expect(board.terrain('hex.-1.2')).toBe('city')
        expect(board.cityIn('hex.-1.2')).toBe('pueblo')
        expect(board.cityIn('hex.0.2')).toBeUndefined()
        expect(board.districtIn('hex.4.1')).toBe('aspen')
        expect(board.districtIn('hex.0.0')).toBeUndefined()
        expect(board.cityHexId('denver')).toBe('hex.0.0')
        expect(board.districtHexId('leadville')).toBe('hex.4.0')
        expect(board.cityHexId('trinidad')).toBe('hex.2.3')
        const withoutTrinidad = new BoardMap({
            ...FIXTURE_MAP,
            hexes: FIXTURE_MAP.hexes.filter((hex) => hex.id !== 'hex.2.3')
        })
        expect(() => withoutTrinidad.cityHexId('trinidad')).toThrow(/trinidad/)
        expect(board.districtHexId('ouray')).toBe('hex.4.5')
        const withoutOuray = new BoardMap({
            ...FIXTURE_MAP,
            hexes: FIXTURE_MAP.hexes.filter((hex) => hex.id !== 'hex.4.5')
        })
        expect(() => withoutOuray.districtHexId('ouray')).toThrow(/ouray/)
    })

    it('makes the six hexes around an inner hex adjacent, and fewer at the edge', () => {
        expect([...board.adjacentHexIds('hex.2.1')].sort()).toEqual(
            ['hex.2.0', 'hex.3.0', 'hex.1.1', 'hex.3.1', 'hex.1.2', 'hex.2.2'].sort()
        )
        expect([...board.adjacentHexIds('hex.0.0')].sort()).toEqual(['hex.0.1', 'hex.1.0'])
    })

    it('makes adjacency symmetric', () => {
        for (const hex of board.hexes) {
            for (const other of board.adjacentHexIds(hex.id)) {
                expect(board.adjacentHexIds(other)).toContain(hex.id)
            }
        }
    })
})

describe('an impassable side (the board: a red side parts two hexes)', () => {
    it('removes exactly that one adjacency, both ways', () => {
        const open = new BoardMap(withoutImpassable)
        expect(open.adjacentHexIds('hex.1.0')).toContain('hex.1.1')
        expect(open.adjacentHexIds('hex.1.1')).toContain('hex.1.0')

        expect(board.adjacentHexIds('hex.1.0')).not.toContain('hex.1.1')
        expect(board.adjacentHexIds('hex.1.1')).not.toContain('hex.1.0')

        for (const hex of open.hexes) {
            const lost = open
                .adjacentHexIds(hex.id)
                .filter((other) => !board.adjacentHexIds(hex.id).includes(other))
            const expected =
                hex.id === 'hex.1.0' ? ['hex.1.1'] : hex.id === 'hex.1.1' ? ['hex.1.0'] : []
            expect(lost).toEqual(expected)
        }
    })

    it('is kept as listed, for the board to draw', () => {
        expect(board.impassable).toEqual([['hex.1.0', 'hex.1.1']])
    })
})

describe('a map definition', () => {
    it('refuses a hex listed twice', () => {
        expect(
            () =>
                new BoardMap({
                    ...FIXTURE_MAP,
                    hexes: [...FIXTURE_MAP.hexes, { id: 'hex.1.0', terrain: 'difficult' }]
                })
        ).toThrow(/hex\.1\.0 twice/)
    })

    it('refuses a city or district placed in two hexes', () => {
        expect(
            () =>
                new BoardMap({
                    ...FIXTURE_MAP,
                    hexes: [
                        ...FIXTURE_MAP.hexes,
                        { id: 'hex.-1.3', terrain: 'city', cityId: 'denver' }
                    ]
                })
        ).toThrow(/denver in two hexes/)
        expect(
            () =>
                new BoardMap({
                    ...FIXTURE_MAP,
                    hexes: [
                        ...FIXTURE_MAP.hexes,
                        { id: 'hex.-1.3', terrain: 'district', districtId: 'aspen' }
                    ]
                })
        ).toThrow(/aspen in two hexes/)
    })

    it('refuses an impassable side between hexes that share no side, or off the map', () => {
        expect(
            () => new BoardMap({ ...FIXTURE_MAP, impassable: [['hex.0.0', 'hex.2.0']] })
        ).toThrow(/hex\.0\.0 and hex\.2\.0 share no side/)
        expect(
            () => new BoardMap({ ...FIXTURE_MAP, impassable: [['hex.0.0', 'hex.-1.0']] })
        ).toThrow(/not both on the map/)
    })
})

describe('a flat map', () => {
    it('finds the neighbours of a flat hex, and reads north to south in zigzag columns', () => {
        const flat = new BoardMap({
            orientation: HexOrientation.Flat,
            hexes: [
                { id: 'hex.1.0', terrain: 'normal' },
                { id: 'hex.1.-1', terrain: 'normal' },
                { id: 'hex.2.-1', terrain: 'normal' },
                { id: 'hex.2.0', terrain: 'normal' },
                { id: 'hex.1.1', terrain: 'normal' },
                { id: 'hex.0.1', terrain: 'normal' }
            ],
            impassable: []
        })
        expect([...flat.adjacentHexIds('hex.1.0')].sort()).toEqual(
            ['hex.1.-1', 'hex.2.-1', 'hex.2.0', 'hex.1.1', 'hex.0.1'].sort()
        )
        expect([...flat.adjacentHexIds('hex.1.-1')].sort()).toEqual(['hex.1.0', 'hex.2.-1'])
        expect(flat.hexes.map((hex) => hex.id)).toEqual([
            'hex.1.-1',
            'hex.2.-1',
            'hex.1.0',
            'hex.0.1',
            'hex.2.0',
            'hex.1.1'
        ])
    })
})
