import { describe, expect, it } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import type { RailroadId } from '../data/railroads.js'
import type { Track } from '../model/gameState.js'
import {
    AUBE_HEX,
    DOLE_HEX,
    FIXTURE_MAP,
    FIXTURE_PARIS_HEX,
    IMPASSABLE_FROM_DOLE
} from '../testing/fixtureMap.js'
import { buildState, type StateRecipe } from '../testing/fixtures.js'
import {
    buildableRailroads,
    hasLegalPlacement,
    legalPlacements,
    placementTest
} from './placement.js'

const board = new BoardMap(FIXTURE_MAP)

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
