import { HexOrientation } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import {
    AUBE,
    AUBE_HEX,
    BRIE_HEX,
    CAUX_HEX,
    DOLE_HEX,
    FIXTURE_MAP,
    FIXTURE_MARSEILLE,
    FIXTURE_MARSEILLE_HEX,
    FIXTURE_PARIS_HEX,
    FIXTURE_SUBURB_HEXES,
    IMPASSABLE_FROM_DOLE
} from '../testing/fixtureMap.js'
import { BoardMap, SUBURB_IDS, type Hex, type MapDefinition } from './boardMap.js'
import { BOARD_MAPS, boardMap } from './boardMaps.js'
import { BERLIN } from './germanyMap.js'
import { MARSEILLE } from './franceMap.js'
import type { HexId } from './hexes.js'

const board = new BoardMap(FIXTURE_MAP)

function withChanges(changes: Partial<MapDefinition>): MapDefinition {
    return { ...FIXTURE_MAP, ...changes }
}

function replacingHex(hexId: HexId, replacement: Hex): readonly Hex[] {
    return FIXTURE_MAP.hexes.map((hex) => (hex.id === hexId ? replacement : hex))
}

describe('BoardMap on the fixture map (Components, Build Railroad Track)', () => {
    it('lists the hexes in reading order: north to south, each line west to east', () => {
        expect(board.hexes.slice(0, 6).map((hex) => hex.id)).toEqual([
            'hex.fr.0-0',
            AUBE_HEX,
            'hex.fr.4-0',
            'hex.fr.1-1',
            'hex.fr.3-1',
            BRIE_HEX
        ])
        expect(board.hexes).toHaveLength(FIXTURE_MAP.hexes.length)
    })

    it('lists only the neighbours that are on the board', () => {
        expect([...board.adjacentHexIds('hex.fr.0-0')].sort()).toEqual(['hex.fr.0-2', 'hex.fr.1-1'])
    })

    it('makes hexes a heavy black line parts not adjacent, both ways (Build Railroad Track)', () => {
        expect(board.adjacentHexIds(DOLE_HEX)).not.toContain(IMPASSABLE_FROM_DOLE)
        expect(board.adjacentHexIds(IMPASSABLE_FROM_DOLE)).not.toContain(DOLE_HEX)
        expect([...board.adjacentHexIds(DOLE_HEX)].sort()).toEqual([
            'hex.fr.3-3',
            'hex.fr.3-5',
            'hex.fr.4-2',
            'hex.fr.4-6',
            'hex.fr.5-3'
        ])
    })

    it('reports the heavy black line between two hexes, for the placement test', () => {
        expect(board.isImpassableBetween(DOLE_HEX, IMPASSABLE_FROM_DOLE)).toBe(true)
        expect(board.isImpassableBetween(IMPASSABLE_FROM_DOLE, DOLE_HEX)).toBe(true)
        expect(board.isImpassableBetween(DOLE_HEX, 'hex.fr.4-6')).toBe(false)
    })

    it('holds two railroads in a rural hex, one in a city, none in Paris, two in a suburb (rules-interpretations: Capacity)', () => {
        expect(board.capacity('hex.fr.0-0')).toBe(2)
        expect(board.capacity(AUBE_HEX)).toBe(1)
        expect(board.capacity(FIXTURE_MARSEILLE_HEX)).toBe(1)
        expect(board.capacity(FIXTURE_PARIS_HEX)).toBe(0)
        for (const suburbHex of FIXTURE_SUBURB_HEXES) {
            expect(board.capacity(suburbHex)).toBe(2)
        }
    })

    it('names the city in a city hex with its points colour, and none elsewhere', () => {
        expect(board.cityIn(AUBE_HEX)).toEqual({
            id: AUBE,
            name: 'Aube',
            hexId: AUBE_HEX,
            colour: 'yellow'
        })
        expect(board.cityIn(CAUX_HEX)?.colour).toBe('red')
        expect(board.cityIn(BRIE_HEX)?.colour).toBe('purple')
        expect(board.cityIn(FIXTURE_MARSEILLE_HEX)?.colour).toBe('blue')
        expect(board.cityIn('hex.fr.0-0')).toBeUndefined()
        expect(board.cityIn(FIXTURE_PARIS_HEX)).toBeUndefined()
        expect(board.cityIn(FIXTURE_SUBURB_HEXES[0])).toBeUndefined()
    })

    it('finds a city’s hex by its id', () => {
        expect(board.cityHexId(FIXTURE_MARSEILLE)).toBe(FIXTURE_MARSEILLE_HEX)
        expect(() => board.cityHexId('city.fr.nowhere')).toThrow()
    })

    it('knows Paris and lists the six suburbs ringing it in suburb order (Setup)', () => {
        expect(board.parisHexId()).toBe(FIXTURE_PARIS_HEX)
        expect(board.isParis(FIXTURE_PARIS_HEX)).toBe(true)
        expect(board.isParis(DOLE_HEX)).toBe(false)
        expect(board.suburbHexIds()).toEqual(FIXTURE_SUBURB_HEXES)
        expect([...board.adjacentHexIds(FIXTURE_PARIS_HEX)].sort()).toEqual(
            [...FIXTURE_SUBURB_HEXES].sort()
        )
    })

    it('reads the kind of each hex', () => {
        expect(board.kind('hex.fr.0-0')).toBe('rural')
        expect(board.kind(DOLE_HEX)).toBe('city')
        expect(board.kind(FIXTURE_PARIS_HEX)).toBe('paris')
        expect(board.kind(FIXTURE_SUBURB_HEXES[0])).toBe('suburb')
    })

    it('knows its own hexes and cities only', () => {
        expect(board.hasHex('hex.fr.0-0')).toBe(true)
        expect(board.hasHex('hex.fr.9-9')).toBe(false)
        expect(board.hasHex('hex.de.0-0')).toBe(false)
        expect(board.hasCity(AUBE)).toBe(true)
        expect(board.hasCity('city.fr.nowhere')).toBe(false)
    })
})

describe('the map’s consistency check (Components)', () => {
    it('accepts a map with no Paris and no suburbs, as Germany is', () => {
        const hexes = FIXTURE_MAP.hexes.filter(
            (hex) => hex.kind !== 'paris' && hex.kind !== 'suburb'
        )
        expect(() => new BoardMap(withChanges({ hexes }))).not.toThrow()
    })

    it('refuses a heavy black line between two hexes that share no side', () => {
        expect(
            () => new BoardMap(withChanges({ impassable: [['hex.fr.0-0', 'hex.fr.4-8']] }))
        ).toThrow(/share no side/)
    })

    it('refuses a heavy black line with a hex off the map', () => {
        expect(
            () => new BoardMap(withChanges({ impassable: [['hex.fr.0-0', 'hex.fr.1-0']] }))
        ).toThrow(/not both on/)
    })

    it('refuses a city in two hexes', () => {
        const hexes = replacingHex('hex.fr.4-0', { id: 'hex.fr.4-0', kind: 'city', cityId: AUBE })
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/two hexes/)
    })

    it('refuses a city that is in no hex', () => {
        const hexes = replacingHex(AUBE_HEX, { id: AUBE_HEX, kind: 'rural' })
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/not in a city hex/)
    })

    it('refuses a city hex naming a city the map does not list', () => {
        const hexes = replacingHex('hex.fr.4-0', {
            id: 'hex.fr.4-0',
            kind: 'city',
            cityId: 'city.fr.nowhere'
        })
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/does not list/)
    })

    it('refuses a hex id repeated', () => {
        const hexes = [...FIXTURE_MAP.hexes, { id: 'hex.fr.0-0', kind: 'rural' } satisfies Hex]
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/twice/)
    })

    it('refuses a hex of another map', () => {
        const hexes = [...FIXTURE_MAP.hexes, { id: 'hex.de.9-9', kind: 'rural' } satisfies Hex]
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/not map.fr’s/)
    })

    it('refuses suburbs without Paris', () => {
        const hexes = replacingHex(FIXTURE_PARIS_HEX, { id: FIXTURE_PARIS_HEX, kind: 'rural' })
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/Paris/)
    })

    it('refuses Paris without its six suburbs ringing it', () => {
        const hexes = replacingHex(FIXTURE_SUBURB_HEXES[0], {
            id: FIXTURE_SUBURB_HEXES[0],
            kind: 'rural'
        })
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/six suburbs/)
    })

    it('refuses a suburb listed twice', () => {
        const hexes = replacingHex(FIXTURE_SUBURB_HEXES[1], {
            id: FIXTURE_SUBURB_HEXES[1],
            kind: 'suburb',
            suburbId: 'suburb-1'
        })
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/suburb-1/)
    })

    it('refuses a second Paris', () => {
        const hexes = replacingHex('hex.fr.0-0', { id: 'hex.fr.0-0', kind: 'paris' })
        expect(() => new BoardMap(withChanges({ hexes }))).toThrow(/one Paris/)
    })
})

describe('the map registry (Components)', () => {
    it('registers France and Germany, keyed fr and de', () => {
        expect(Object.keys(BOARD_MAPS)).toEqual(['map.fr', 'map.de'])
        expect(boardMap('map.fr').key).toBe('fr')
        expect(boardMap('map.de').key).toBe('de')
    })

    it('holds no hex of either board yet: the hex tables follow from the printed board', () => {
        expect(boardMap('map.fr').hexes).toEqual([])
        expect(boardMap('map.de').hexes).toEqual([])
    })

    it('names the places the rules need', () => {
        expect(MARSEILLE).toBe('city.fr.marseille')
        expect(BERLIN).toBe('city.de.berlin')
        expect(SUBURB_IDS).toEqual([
            'suburb-1',
            'suburb-2',
            'suburb-3',
            'suburb-4',
            'suburb-5',
            'suburb-6'
        ])
    })

    it('reads a pointy map too', () => {
        const pointy = new BoardMap({
            id: 'map.de',
            key: 'de',
            orientation: HexOrientation.Pointy,
            hexes: [
                { id: 'hex.de.0-0', kind: 'rural' },
                { id: 'hex.de.0-2', kind: 'rural' },
                { id: 'hex.de.1-1', kind: 'rural' }
            ],
            cities: [],
            impassable: []
        })
        expect([...pointy.adjacentHexIds('hex.de.0-0')].sort()).toEqual([
            'hex.de.0-2',
            'hex.de.1-1'
        ])
    })
})
