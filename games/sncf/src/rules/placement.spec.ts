import { describe, expect, it, vi } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import type { RailroadId } from '../data/railroads.js'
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
    IMPASSABLE_FROM_DOLE
} from '../testing/fixtureMap.js'
import { buildState, type StateRecipe } from '../testing/fixtures.js'
import {
    buildableRailroads,
    hasLegalPlacement,
    legalPlacements,
    placementTest,
    railroadsCutOffBy
} from './placement.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

const board = new BoardMap(FIXTURE_MAP)
const germany = new BoardMap(GERMANY_FIXTURE_MAP)

const SUBURB_1: HexId = 'hex.fr.2-2'
const SUBURB_2: HexId = 'hex.fr.3-3'
const RURAL_NEXT_TO_SUBURB_1: HexId = 'hex.fr.1-1'

function verdict(recipe: StateRecipe, railroadId: RailroadId, hexId: HexId) {
    return placementTest(board, buildState(recipe), railroadId, hexId)
}

function redFromSuburb1(track: Track = {}): StateRecipe {
    return { track: { [SUBURB_1]: ['railroad.red'], ...track } }
}

describe('the placement test (Build Railroad Track)', () => {
    it('places a cube next to the railroad’s own track', () => {
        expect(verdict(redFromSuburb1(), 'railroad.red', AUBE_HEX)).toEqual({ legal: true })
    })

    it('refuses a railroad with no cube in its box', () => {
        expect(
            verdict({ ...redFromSuburb1(), boxes: { 'railroad.red': 0 } }, 'railroad.red', AUBE_HEX)
        ).toEqual({ legal: false, reason: 'empty-box' })
    })

    it('refuses a hex next to none of the railroad’s own track (rules-interpretations: Connection)', () => {
        expect(verdict(redFromSuburb1(), 'railroad.red', 'hex.fr.4-8')).toEqual({
            legal: false,
            reason: 'not-adjacent'
        })
    })

    it('never connects through another railroad’s cubes (rules-interpretations: Connection)', () => {
        const recipe = redFromSuburb1({ 'hex.fr.3-1': ['railroad.blue'] })
        expect(verdict(recipe, 'railroad.red', 'hex.fr.4-0')).toEqual({
            legal: false,
            reason: 'not-adjacent'
        })
        expect(verdict(recipe, 'railroad.blue', 'hex.fr.4-0')).toEqual({ legal: true })
    })

    it('refuses a hex the railroad already holds', () => {
        const recipe = redFromSuburb1({ [AUBE_HEX]: ['railroad.red'] })
        expect(verdict(recipe, 'railroad.red', AUBE_HEX)).toEqual({
            legal: false,
            reason: 'railroad-in-hex'
        })
    })

    it('lets a second railroad share a rural hex', () => {
        const recipe = redFromSuburb1({ [RURAL_NEXT_TO_SUBURB_1]: ['railroad.blue'] })
        expect(verdict(recipe, 'railroad.red', RURAL_NEXT_TO_SUBURB_1)).toEqual({ legal: true })
    })

    it('refuses a third railroad in a rural hex', () => {
        const recipe = redFromSuburb1({
            [RURAL_NEXT_TO_SUBURB_1]: ['railroad.blue', 'railroad.green']
        })
        expect(verdict(recipe, 'railroad.red', RURAL_NEXT_TO_SUBURB_1)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
    })

    it('refuses a second railroad in a city', () => {
        const recipe = redFromSuburb1({ [AUBE_HEX]: ['railroad.blue'] })
        expect(verdict(recipe, 'railroad.red', AUBE_HEX)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
    })

    it('lets a second railroad into a suburb holding another’s start, and no third (rules-interpretations: Capacity)', () => {
        expect(
            verdict(redFromSuburb1({ [SUBURB_2]: ['railroad.blue'] }), 'railroad.red', SUBURB_2)
        ).toEqual({ legal: true })
        expect(
            verdict(
                redFromSuburb1({ [SUBURB_2]: ['railroad.blue', 'railroad.green'] }),
                'railroad.red',
                SUBURB_2
            )
        ).toEqual({ legal: false, reason: 'hex-full' })
    })

    it('refuses Paris, even next to the railroad’s track (rules-interpretations: Paris is closed)', () => {
        expect(verdict(redFromSuburb1(), 'railroad.red', FIXTURE_PARIS_HEX)).toEqual({
            legal: false,
            reason: 'paris'
        })
    })

    it('refuses a hex across a heavy black line from the railroad’s track (rules-interpretations: Heavy black lines)', () => {
        const acrossOnly: StateRecipe = { track: { [IMPASSABLE_FROM_DOLE]: ['railroad.red'] } }
        expect(verdict(acrossOnly, 'railroad.red', DOLE_HEX)).toEqual({
            legal: false,
            reason: 'impassable-side'
        })
        const alsoBeside: StateRecipe = {
            track: { [IMPASSABLE_FROM_DOLE]: ['railroad.red'], 'hex.fr.4-6': ['railroad.red'] }
        }
        expect(verdict(alsoBeside, 'railroad.red', DOLE_HEX)).toEqual({ legal: true })
    })

    it('reports the first clause that fails, in order', () => {
        const heldAndEmpty = {
            ...redFromSuburb1({ [AUBE_HEX]: ['railroad.red'] }),
            boxes: { 'railroad.red': 0 }
        }
        expect(verdict(heldAndEmpty, 'railroad.red', AUBE_HEX)).toEqual({
            legal: false,
            reason: 'empty-box'
        })
        const farFromParis: StateRecipe = { track: { 'hex.fr.0-0': ['railroad.red'] } }
        expect(verdict(farFromParis, 'railroad.red', FIXTURE_PARIS_HEX)).toEqual({
            legal: false,
            reason: 'not-adjacent'
        })
        const heldCity = redFromSuburb1({ [AUBE_HEX]: ['railroad.red'] })
        expect(verdict(heldCity, 'railroad.red', AUBE_HEX)).toEqual({
            legal: false,
            reason: 'railroad-in-hex'
        })
        const fullAcrossLine: StateRecipe = {
            track: {
                [IMPASSABLE_FROM_DOLE]: ['railroad.red'],
                [DOLE_HEX]: ['railroad.blue']
            }
        }
        expect(verdict(fullAcrossLine, 'railroad.red', DOLE_HEX)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
    })
})

describe('legal placements (Build Railroad Track)', () => {
    it('lists every hex the railroad may enter, in the map’s reading order', () => {
        expect(legalPlacements(board, buildState(redFromSuburb1()), 'railroad.red')).toEqual([
            AUBE_HEX,
            'hex.fr.1-1',
            'hex.fr.3-1',
            'hex.fr.1-3',
            SUBURB_2
        ])
    })

    it('lists none for a railroad with no track, or no cube in its box', () => {
        expect(legalPlacements(board, buildState(redFromSuburb1()), 'railroad.purple')).toEqual([])
        expect(
            legalPlacements(
                board,
                buildState({ ...redFromSuburb1(), boxes: { 'railroad.red': 0 } }),
                'railroad.red'
            )
        ).toEqual([])
    })

    it('knows whether any placement is legal, without listing them', () => {
        expect(hasLegalPlacement(board, buildState(redFromSuburb1()), 'railroad.red')).toBe(true)
        expect(hasLegalPlacement(board, buildState(redFromSuburb1()), 'railroad.purple')).toBe(
            false
        )
    })
})

describe('buildable railroads (Build Railroad Track, rules-interpretations: Picking a railroad)', () => {
    const boxedIn: Track = {
        [SUBURB_1]: ['railroad.red'],
        [AUBE_HEX]: ['railroad.blue'],
        'hex.fr.1-1': ['railroad.blue', 'railroad.green'],
        'hex.fr.3-1': ['railroad.blue', 'railroad.green'],
        'hex.fr.1-3': ['railroad.blue', 'railroad.green'],
        [SUBURB_2]: ['railroad.blue', 'railroad.green']
    }

    it('offers a railroad with a cube in its box and a hex it may enter', () => {
        expect(buildableRailroads(board, buildState(redFromSuburb1()))).toEqual(['railroad.red'])
    })

    it('does not offer a railroad with no cube in its box, though it has a hex to enter', () => {
        expect(
            buildableRailroads(
                board,
                buildState({ ...redFromSuburb1(), boxes: { 'railroad.red': 0 } })
            )
        ).toEqual([])
    })

    it('does not offer a railroad with cubes but no hex it may enter', () => {
        const buildable = buildableRailroads(board, buildState({ track: boxedIn }))
        expect(buildable).not.toContain('railroad.red')
        expect(buildable).toEqual(['railroad.blue', 'railroad.green'])
    })
})

describe('the suburb rule (Build Railroad Track, rules-interpretations: The suburb rule)', () => {
    // Every city but Brie holds red, so Brie is the one city with no railroad in it. Brie's three
    // neighbours are 4-0, 4-2 and 5-3.
    const redInEveryCityButBrie: Track = {
        [AUBE_HEX]: ['railroad.red'],
        [CAUX_HEX]: ['railroad.red'],
        [DOLE_HEX]: ['railroad.red'],
        [EURE_HEX]: ['railroad.red'],
        [FIXTURE_MARSEILLE_HEX]: ['railroad.red']
    }
    // Two of Brie's neighbours are full; purple, beside Brie, holds the third alone.
    const brieAlmostWalled: Track = {
        ...redInEveryCityButBrie,
        'hex.fr.4-0': ['railroad.red', 'railroad.purple'],
        'hex.fr.5-3': ['railroad.red', 'railroad.purple'],
        'hex.fr.4-2': ['railroad.purple']
    }

    it('refuses a placement that seals a railroad still in its suburb', () => {
        const track: Track = { ...brieAlmostWalled, [SUBURB_1]: ['railroad.blue'] }
        expect(railroadsCutOffBy(board, track, 'railroad.red', 'hex.fr.4-2')).toEqual([
            'railroad.blue'
        ])
        expect(verdict({ track }, 'railroad.red', 'hex.fr.4-2')).toEqual({
            legal: false,
            reason: 'cuts-off-a-railroad'
        })
        expect(verdict({ track: brieAlmostWalled }, 'railroad.red', 'hex.fr.4-2')).toEqual({
            legal: true
        })
    })

    it('refuses a placement that takes a grown network’s last open city', () => {
        const track: Track = {
            ...redInEveryCityButBrie,
            [SUBURB_1]: ['railroad.blue'],
            'hex.fr.3-1': ['railroad.blue'],
            'hex.fr.4-0': ['railroad.blue'],
            'hex.fr.4-2': ['railroad.red']
        }
        expect(railroadsCutOffBy(board, track, 'railroad.red', BRIE_HEX)).toEqual(['railroad.blue'])
        expect(verdict({ track }, 'railroad.red', BRIE_HEX)).toEqual({
            legal: false,
            reason: 'cuts-off-a-railroad'
        })
    })

    it('lets a railroad take its own last open city, but not one another railroad can reach', () => {
        const blueAlone: Track = {
            [AUBE_HEX]: ['railroad.blue'],
            [CAUX_HEX]: ['railroad.blue'],
            [DOLE_HEX]: ['railroad.blue'],
            [EURE_HEX]: ['railroad.blue'],
            [FIXTURE_MARSEILLE_HEX]: ['railroad.blue'],
            [SUBURB_1]: ['railroad.blue'],
            'hex.fr.3-1': ['railroad.blue'],
            'hex.fr.4-0': ['railroad.blue']
        }
        expect(verdict({ track: blueAlone }, 'railroad.blue', BRIE_HEX)).toEqual({ legal: true })
        const redBesideBrie: Track = { ...blueAlone, 'hex.fr.4-2': ['railroad.red'] }
        expect(railroadsCutOffBy(board, redBesideBrie, 'railroad.blue', BRIE_HEX)).toEqual([
            'railroad.red'
        ])
        expect(verdict({ track: redBesideBrie }, 'railroad.blue', BRIE_HEX)).toEqual({
            legal: false,
            reason: 'cuts-off-a-railroad'
        })
    })

    it('does not let a railroad already sealed make placements illegal', () => {
        // Brie's last neighbour is full too, so blue in its suburb reaches no open city.
        const track: Track = {
            ...brieAlmostWalled,
            'hex.fr.4-2': ['railroad.purple', 'railroad.green'],
            [SUBURB_1]: ['railroad.blue']
        }
        expect(railroadsCutOffBy(board, track, 'railroad.red', 'hex.fr.3-1')).toEqual([])
        expect(verdict({ track }, 'railroad.red', 'hex.fr.3-1')).toEqual({ legal: true })
        // With every city held, no railroad has a way out to lose, and nothing is refused for it.
        const everyCityHeld: Track = { ...track, [BRIE_HEX]: ['railroad.purple'] }
        expect(
            legalPlacements(board, buildState({ track: everyCityHeld }), 'railroad.red')
        ).toEqual([
            'hex.fr.1-1',
            'hex.fr.3-1',
            'hex.fr.0-2',
            SUBURB_1,
            'hex.fr.1-3',
            SUBURB_2,
            'hex.fr.1-5',
            'hex.fr.3-5',
            'hex.fr.5-5',
            'hex.fr.0-6',
            'hex.fr.2-6',
            'hex.fr.1-7',
            'hex.fr.3-7',
            'hex.fr.5-7',
            'hex.fr.4-8'
        ])
    })

    it('protects a railroad with no cube in its box: the search ignores cube counts', () => {
        const track: Track = { ...brieAlmostWalled, [SUBURB_1]: ['railroad.blue'] }
        expect(
            verdict({ track, boxes: { 'railroad.blue': 0 } }, 'railroad.red', 'hex.fr.4-2')
        ).toEqual({ legal: false, reason: 'cuts-off-a-railroad' })
    })

    it('does not apply on Germany, which has no Paris Suburbs (Germany)', () => {
        // Red in Berlin may leave only through 1-1, where blue is, and on to Elbe: the other hexes
        // around them are full.
        const track: Track = {
            [GERMANY_FIXTURE_BERLIN_HEX]: ['railroad.red'],
            'hex.de.1-1': ['railroad.blue'],
            'hex.de.0-2': ['railroad.green', 'railroad.yellow'],
            'hex.de.1-3': ['railroad.green', 'railroad.yellow'],
            'hex.de.2-2': ['railroad.purple', 'railroad.black']
        }
        expect(railroadsCutOffBy(germany, track, 'railroad.blue', ELBE_HEX)).toEqual([
            'railroad.red'
        ])
        const state = buildState({ mapId: 'map.de', track })
        expect(placementTest(germany, state, 'railroad.blue', ELBE_HEX)).toEqual({ legal: true })
    })
})
