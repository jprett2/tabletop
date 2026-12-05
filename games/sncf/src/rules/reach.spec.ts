import { describe, expect, it } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import type { Track } from '../model/gameState.js'
import {
    AUBE_HEX,
    BRIE_HEX,
    CAUX_HEX,
    DOLE_HEX,
    ELBE_HEX,
    EURE_HEX,
    FIXTURE_MAP,
    FIXTURE_MARSEILLE_HEX,
    FIXTURE_PARIS_HEX,
    GERMANY_FIXTURE_BERLIN_HEX,
    GERMANY_FIXTURE_MAP,
    IMPASSABLE_FROM_DOLE,
    RUHR_HEX
} from '../testing/fixtureMap.js'
import { canReachOpenCity, reachableHexIds, reachesAny } from './reach.js'

const board = new BoardMap(FIXTURE_MAP)
const germany = new BoardMap(GERMANY_FIXTURE_MAP)

const SUBURB_1: HexId = 'hex.fr.2-2'
const SUBURB_2: HexId = 'hex.fr.3-3'
const SUBURB_6: HexId = 'hex.fr.1-3'

// Every city but Brie holds red, so Brie is the one city with no railroad in it.
const RED_IN_EVERY_CITY_BUT_BRIE: Track = {
    [AUBE_HEX]: ['railroad.red'],
    [CAUX_HEX]: ['railroad.red'],
    [DOLE_HEX]: ['railroad.red'],
    [EURE_HEX]: ['railroad.red'],
    [FIXTURE_MARSEILLE_HEX]: ['railroad.red']
}

describe('the reach search (Build Railroad Track)', () => {
    it('reaches every hex it could enter one by one, never Paris and not its own hexes', () => {
        const reached = reachableHexIds(board, { [SUBURB_1]: ['railroad.blue'] }, 'railroad.blue')
        expect(reached).not.toContain(FIXTURE_PARIS_HEX)
        expect(reached).not.toContain(SUBURB_1)
        expect(reached).toHaveLength(board.hexes.length - 2)
    })

    it('does not enter a full hex or go on through it', () => {
        const track: Track = {
            [DOLE_HEX]: ['railroad.blue'],
            'hex.fr.5-3': ['railroad.red', 'railroad.green'],
            [EURE_HEX]: ['railroad.red'],
            'hex.fr.4-2': ['railroad.red', 'railroad.green'],
            [SUBURB_2]: ['railroad.red', 'railroad.green'],
            'hex.fr.3-5': ['railroad.red', 'railroad.green']
        }
        expect(reachableHexIds(board, track, 'railroad.blue')).toEqual([])
    })

    it('does not cross a heavy black line', () => {
        const track: Track = {
            [DOLE_HEX]: ['railroad.blue'],
            'hex.fr.5-3': ['railroad.red', 'railroad.green'],
            [EURE_HEX]: ['railroad.red']
        }
        const reached = reachableHexIds(board, track, 'railroad.blue')
        expect(reached).toContain('hex.fr.4-2')
        expect(reached).toContain('hex.fr.5-7')
        const fromDoleAlone = reachableHexIds(
            board,
            {
                ...track,
                'hex.fr.4-2': ['railroad.red', 'railroad.green'],
                [SUBURB_2]: ['railroad.red', 'railroad.green'],
                'hex.fr.3-5': ['railroad.red', 'railroad.green']
            },
            'railroad.blue'
        )
        expect(fromDoleAlone).not.toContain(IMPASSABLE_FROM_DOLE)
    })

    it('enters a city with no railroad and builds on beyond it, but not into a city another holds', () => {
        const track: Track = {
            [SUBURB_1]: ['railroad.blue'],
            [AUBE_HEX]: ['railroad.red'],
            [DOLE_HEX]: ['railroad.red'],
            'hex.fr.1-1': ['railroad.red', 'railroad.green'],
            [SUBURB_6]: ['railroad.red', 'railroad.green'],
            [SUBURB_2]: ['railroad.red', 'railroad.green'],
            'hex.fr.4-2': ['railroad.red', 'railroad.green'],
            'hex.fr.5-5': ['railroad.red', 'railroad.green']
        }
        // 5-3 lies past Brie: every other way to it is full.
        expect(reachableHexIds(board, track, 'railroad.blue')).toEqual([
            'hex.fr.4-0',
            'hex.fr.3-1',
            BRIE_HEX,
            'hex.fr.5-3'
        ])
    })

    it('searches from the railroad’s whole network, not only its suburb', () => {
        // Blue's suburb is walled in on every side but its own track; that track reaches Brie.
        const track: Track = {
            ...RED_IN_EVERY_CITY_BUT_BRIE,
            [SUBURB_1]: ['railroad.blue'],
            'hex.fr.3-1': ['railroad.blue', 'railroad.purple'],
            'hex.fr.4-0': ['railroad.blue'],
            'hex.fr.1-1': ['railroad.red', 'railroad.purple'],
            [SUBURB_6]: ['railroad.red', 'railroad.purple'],
            [SUBURB_2]: ['railroad.red', 'railroad.purple']
        }
        expect(canReachOpenCity(board, track, 'railroad.blue')).toBe(true)
        expect(reachesAny(board, track, 'railroad.blue', isBrie, [SUBURB_1])).toBe(false)
    })

    it('finds no open city once every city holds a railroad', () => {
        const track: Track = {
            ...RED_IN_EVERY_CITY_BUT_BRIE,
            [BRIE_HEX]: ['railroad.red'],
            [SUBURB_1]: ['railroad.blue']
        }
        expect(canReachOpenCity(board, track, 'railroad.blue')).toBe(false)
        expect(canReachOpenCity(board, RED_IN_EVERY_CITY_BUT_BRIE, 'railroad.red')).toBe(true)
    })

    it('finds nothing for a railroad with no track', () => {
        expect(reachableHexIds(board, RED_IN_EVERY_CITY_BUT_BRIE, 'railroad.blue')).toEqual([])
        expect(canReachOpenCity(board, RED_IN_EVERY_CITY_BUT_BRIE, 'railroad.blue')).toBe(false)
    })

    it('searches the Germany map too, from a railroad’s track or from one hex', () => {
        const track: Track = { [GERMANY_FIXTURE_BERLIN_HEX]: ['railroad.red'] }
        const allBut = (...hexIds: HexId[]) =>
            germany.hexes.map((hex) => hex.id).filter((hexId) => !hexIds.includes(hexId))
        // Heavy black lines part Ruhr from both its neighbours, so nothing reaches it.
        expect(reachableHexIds(germany, track, 'railroad.red')).toEqual(
            allBut(GERMANY_FIXTURE_BERLIN_HEX, RUHR_HEX)
        )
        expect(reachableHexIds(germany, {}, 'railroad.blue', [ELBE_HEX])).toEqual(
            allBut(ELBE_HEX, RUHR_HEX)
        )
        expect(canReachOpenCity(germany, track, 'railroad.red')).toBe(true)
    })
})

function isBrie(hexId: HexId): boolean {
    return hexId === BRIE_HEX
}
