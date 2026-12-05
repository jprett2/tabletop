import { assertExists, createAction } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import { BERLIN } from '../data/germanyMap.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { Track } from '../model/gameState.js'
import { startCities, startHexDistance } from '../rules/startRailroad.js'
import {
    ELBE,
    GERMANY_FIXTURE_BERLIN_HEX,
    GERMANY_FIXTURE_MAP,
    HARZ,
    HARZ_HEX,
    IMPASSABLE_FROM_SAALE,
    INN,
    INN_HEX,
    ISAR,
    LAHN_HEX,
    MAIN,
    ODER_HEX,
    RUHR,
    RUHR_HEX,
    SAALE,
    SAALE_HEX,
    WESER,
    WESER_HEX
} from '../testing/fixtureMap.js'
import {
    buildState,
    canonicalOf,
    freshState,
    offeredTo,
    runAction,
    runActions,
    type StateRecipe
} from '../testing/fixtures.js'
import { cubeAccountingErrors } from '../testing/invariants.js'
import { StartRailroad } from './startRailroad.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

const germany = new BoardMap(GERMANY_FIXTURE_MAP)

function start(railroadId: RailroadId, cityId: string, playerId = 'dana') {
    return { type: ActionType.StartRailroad, playerId, railroadId, cityId }
}

// A Germany table some turns in: red started in Berlin; Dana, whose turn it is, holds two blue.
function redInBerlin(recipe: StateRecipe = {}) {
    return buildState({
        mapId: 'map.de',
        track: { [GERMANY_FIXTURE_BERLIN_HEX]: ['railroad.red'] },
        shares: { dana: { 'railroad.blue': 2 }, rhys: { 'railroad.green': 2 } },
        ...recipe
    })
}

describe('Start a Railroad (Germany)', () => {
    it('offers the Locomotive’s seat only Start a Railroad on the first turn, and refuses a sale', () => {
        const state = freshState(4, 'map.de')
        expect(offeredTo(state, 'dana')).toEqual([ActionType.StartRailroad])
        const held = RAILROAD_IDS.find(
            (railroadId) => state.getPlayerState('dana').sharesOf(railroadId) > 0
        )
        assertExists(held, 'Dana holds her opening draw')
        expect(() =>
            runAction(state, { type: ActionType.SellShare, playerId: 'dana', railroadId: held })
        ).toThrow()
    })

    it('puts the railroad’s first cube from its box in the city, scores the city and ends the turn', () => {
        const state = freshState(4, 'map.de')
        const boxBefore = state.boxes['railroad.green']
        const { after, processed } = runAction(state, start('railroad.green', BERLIN))
        expect(after.track).toEqual({ [GERMANY_FIXTURE_BERLIN_HEX]: ['railroad.green'] })
        expect(after.boxes['railroad.green']).toBe(boxBefore - 1)
        expect(after.points['railroad.green']).toBe(8)
        expect(processed).toMatchObject([
            {
                type: ActionType.StartRailroad,
                metadata: { turn: 1, pointsGained: 8 }
            }
        ])
        expect(after.machineState).toBe(MachineState.ChoosingAction)
        expect(after.turnManager.currentTurn()?.playerId).toBe('rhys')
        expect(after.activePlayerIds).toEqual(['rhys'])
        expect(cubeAccountingErrors(canonicalOf(after))).toEqual([])
    })

    it('scores the start city by its colour (rules-interpretations: A start scores its city)', () => {
        const scored = (cityId: string) =>
            runAction(freshState(4, 'map.de'), start('railroad.blue', cityId)).after.points[
                'railroad.blue'
            ]
        expect(scored(ISAR)).toBe(1)
        expect(scored(MAIN)).toBe(2)
        expect(scored(SAALE)).toBe(3)
        expect(scored(ELBE)).toBe(4)
        expect(scored(BERLIN)).toBe(8)
    })

    it('refuses a city 3 hexes from another railroad’s track and allows one 4 hexes away (rules-interpretations: Four hexes away)', () => {
        const state = redInBerlin()
        expect(startHexDistance(germany, GERMANY_FIXTURE_BERLIN_HEX, WESER_HEX)).toBe(3)
        expect(startHexDistance(germany, GERMANY_FIXTURE_BERLIN_HEX, HARZ_HEX)).toBe(4)
        expect(() => runAction(state, start('railroad.blue', WESER))).toThrow()
        const { after } = runAction(state, start('railroad.blue', HARZ))
        expect(after.track[HARZ_HEX]).toEqual(['railroad.blue'])
    })

    it('measures from every hex holding any railroad’s cube, not only cities', () => {
        // Inn is 7 from red in Berlin but 1 from 4-8, a rural hex holding green; Ruhr is 4 from it.
        const state = redInBerlin({
            track: {
                [GERMANY_FIXTURE_BERLIN_HEX]: ['railroad.red'],
                'hex.de.4-8': ['railroad.green']
            }
        })
        expect(startHexDistance(germany, GERMANY_FIXTURE_BERLIN_HEX, INN_HEX)).toBe(7)
        expect(startHexDistance(germany, 'hex.de.4-8', INN_HEX)).toBe(1)
        expect(startHexDistance(germany, 'hex.de.4-8', RUHR_HEX)).toBe(4)
        expect(startCities(germany, state.track)).not.toContain(INN)
        expect(startCities(germany, state.track)).toContain(RUHR)
        expect(() => runAction(state, start('railroad.blue', INN))).toThrow()
    })

    it('counts the hexes on the grid, a heavy black line making no difference (rules-interpretations: Four hexes away)', () => {
        // A heavy black line parts Saale from 5-5, yet they are 1 apart; Ruhr is an island, yet a
        // start may go there.
        const track: Track = { [IMPASSABLE_FROM_SAALE]: ['railroad.red'] }
        expect(startHexDistance(germany, IMPASSABLE_FROM_SAALE, SAALE_HEX)).toBe(1)
        expect(startCities(germany, track)).not.toContain(SAALE)
        expect(startCities(germany, track)).toContain(RUHR)
        const state = redInBerlin({ track })
        const { after } = runAction(state, start('railroad.blue', RUHR))
        expect(after.track[RUHR_HEX]).toEqual(['railroad.blue'])
    })

    it('refuses a railroad already on the map, and one with no cube in its box', () => {
        expect(() => runAction(redInBerlin(), start('railroad.red', HARZ))).toThrow()
        const noBlue = redInBerlin({ boxes: { 'railroad.blue': 0 } })
        expect(() => runAction(noBlue, start('railroad.blue', HARZ))).toThrow()
        expect(runAction(noBlue, start('railroad.green', HARZ)).after.track[HARZ_HEX]).toEqual([
            'railroad.green'
        ])
    })

    it('refuses a seat whose turn it is not, and anything but a city of the map', () => {
        expect(() => runAction(redInBerlin(), start('railroad.blue', HARZ, 'rhys'))).toThrow()
        expect(() => runAction(redInBerlin(), start('railroad.blue', 'city.de.nowhere'))).toThrow()
        expect(() => runAction(redInBerlin(), start('railroad.blue', 'city.fr.aube'))).toThrow()
    })

    it('offers Start beside Build and Sell and buy on every later turn (rules-interpretations: When a railroad may start)', () => {
        expect(offeredTo(redInBerlin(), 'dana')).toEqual([
            ActionType.ChooseBuild,
            ActionType.SellShare,
            ActionType.StartRailroad
        ])
        const runs = runActions(freshState(4, 'map.de'), [start('railroad.red', BERLIN)])
        const after = runs[0].after
        expect(offeredTo(after, 'rhys')).toContain(ActionType.StartRailroad)
        expect(offeredTo(after, 'rhys')).toContain(ActionType.SellShare)
        expect(offeredTo(after, 'rhys')).toContain(ActionType.ChooseBuild)
    })

    it('stops offering Start once all six railroads are on the map', () => {
        const fiveStarted: Track = {
            [GERMANY_FIXTURE_BERLIN_HEX]: ['railroad.red'],
            [ODER_HEX]: ['railroad.blue'],
            [HARZ_HEX]: ['railroad.green'],
            [LAHN_HEX]: ['railroad.yellow'],
            [INN_HEX]: ['railroad.purple']
        }
        const five = redInBerlin({ track: fiveStarted })
        expect(offeredTo(five, 'dana')).toContain(ActionType.StartRailroad)
        const { after } = runAction(five, start('railroad.black', RUHR))
        const six = redInBerlin({ track: after.track })
        expect(offeredTo(six, 'dana')).not.toContain(ActionType.StartRailroad)
        expect(() => runAction(six, start('railroad.black', ISAR))).toThrow()
    })

    it('stops offering Start when no unstarted railroad has a cube in its box', () => {
        const boxes = Object.fromEntries(
            RAILROAD_IDS.filter((railroadId) => railroadId !== 'railroad.red').map((railroadId) => [
                railroadId,
                0
            ])
        )
        const state = redInBerlin({ boxes, shares: { dana: { 'railroad.red': 2 } } })
        expect(offeredTo(state, 'dana')).not.toContain(ActionType.StartRailroad)
    })

    it('stops offering Start when no city lies 4 hexes from every railroad’s track', () => {
        // Cubes in 2-2, 6-2, 2-8 and 6-8 leave every city within 3 hexes of one.
        const track: Track = {
            'hex.de.2-2': ['railroad.red'],
            'hex.de.6-2': ['railroad.red'],
            'hex.de.2-8': ['railroad.red'],
            'hex.de.6-8': ['railroad.red']
        }
        expect(startCities(germany, track)).toEqual([])
        expect(offeredTo(redInBerlin({ track }), 'dana')).not.toContain(ActionType.StartRailroad)
    })

    it('lets an unstarted railroad’s shares be sold and bought, but never be built (rules-interpretations: An unstarted railroad cannot build)', () => {
        const state = redInBerlin()
        expect(() =>
            runAction(state, {
                type: ActionType.ChooseBuild,
                playerId: 'dana',
                railroadId: 'railroad.blue'
            })
        ).toThrow()
        const runs = runActions(state, [
            { type: ActionType.SellShare, playerId: 'dana', railroadId: 'railroad.blue' },
            { type: ActionType.BuyShares, playerId: 'dana', railroadId: 'railroad.green', count: 2 }
        ])
        const after = runs[1].after
        expect(after.getPlayerState('dana').shares).toEqual({
            'railroad.blue': 1,
            'railroad.green': 2
        })
        expect(Object.keys(after.track)).toEqual([GERMANY_FIXTURE_BERLIN_HEX])
    })

    it('builds from its schema with the platform’s action helper, as a client builds it', () => {
        const action = createAction(StartRailroad, {
            type: ActionType.StartRailroad,
            playerId: 'dana',
            railroadId: 'railroad.red',
            cityId: BERLIN
        })
        expect(action).toMatchObject({ railroadId: 'railroad.red', cityId: BERLIN })
    })

    it('is never offered on France, where every railroad starts in its suburb', () => {
        const state = freshState(4, 'map.fr')
        expect(offeredTo(state, 'dana')).not.toContain(ActionType.StartRailroad)
        expect(offeredTo(buildState({ track: {} }), 'dana')).not.toContain(ActionType.StartRailroad)
        expect(() => runAction(state, start('railroad.red', 'city.fr.aube'))).toThrow()
    })
})
