import { describe, expect, it, vi } from 'vitest'
import { RAILROAD_IDS } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { Track } from '../model/gameState.js'
import { emptyBoxCount } from '../rules/supply.js'
import {
    ELBE_HEX,
    GERMANY_FIXTURE_BERLIN_HEX,
    HARZ_HEX,
    ISAR_HEX,
    MAIN_HEX,
    MOSEL_HEX,
    ODER_HEX,
    RUHR,
    RUHR_HEX
} from '../testing/fixtureMap.js'
import { buildState, runAction, runActions, type StateRecipe } from '../testing/fixtures.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

// A Germany table some turns in, Dana to play; she holds yellow to sell.
function table(recipe: StateRecipe = {}) {
    return buildState({
        mapId: 'map.de',
        shares: {
            dana: { 'railroad.yellow': 2 },
            rhys: { 'railroad.green': 3 },
            ann: { 'railroad.red': 2 },
            tovah: { 'railroad.blue': 2 }
        },
        ...recipe
    })
}

const sellYellowBuyRed = [
    { type: ActionType.SellShare, playerId: 'dana', railroadId: 'railroad.yellow' },
    { type: ActionType.BuyShares, playerId: 'dana', railroadId: 'railroad.red', count: 1 }
]

// Every railroad on the map, none next to Ruhr, which lines part from its neighbours.
const SIX_STARTED: Track = {
    [GERMANY_FIXTURE_BERLIN_HEX]: ['railroad.red'],
    [ELBE_HEX]: ['railroad.blue'],
    [ODER_HEX]: ['railroad.green'],
    [MOSEL_HEX]: ['railroad.yellow'],
    [ISAR_HEX]: ['railroad.purple'],
    [HARZ_HEX]: ['railroad.black']
}

describe('the end check, after every turn (End of the Game, Germany)', () => {
    it('ends the game once a turn leaves every purple city holding a cube, checked when the turn is over (rules-interpretations: Germany’s end)', () => {
        const state = table({
            track: {
                [RUHR_HEX]: ['railroad.red'],
                [HARZ_HEX]: ['railroad.green'],
                'hex.de.4-4': ['railroad.yellow']
            }
        })
        const [, built, ended] = runActions(state, [
            { type: ActionType.ChooseBuild, playerId: 'dana', railroadId: 'railroad.yellow' },
            { type: ActionType.BuildTrack, playerId: 'dana', hexId: MAIN_HEX },
            { type: ActionType.EndBuild, playerId: 'dana' }
        ])
        expect(built.after.machineState).toBe(MachineState.Building)
        expect(ended.processed.map((action) => action.type)).toEqual([
            ActionType.EndBuild,
            ActionType.EndGame
        ])
        expect(ended.processed.at(-1)).toMatchObject({
            metadata: { triggers: ['purple-filled'] }
        })
        expect(ended.after.machineState).toBe(MachineState.EndOfGame)
    })

    it('ends the game once a start fills the last purple city', () => {
        const state = table({
            track: { [MAIN_HEX]: ['railroad.red'], [HARZ_HEX]: ['railroad.green'] }
        })
        const { processed } = runAction(state, {
            type: ActionType.StartRailroad,
            playerId: 'dana',
            railroadId: 'railroad.blue',
            cityId: RUHR
        })
        expect(processed.map((action) => action.type)).toEqual([
            ActionType.StartRailroad,
            ActionType.EndGame
        ])
        expect(processed.at(-1)).toMatchObject({ metadata: { triggers: ['purple-filled'] } })
    })

    it('ends the game once an empty purple city can be reached by no railroad and started in by none (rules-interpretations: Germany’s end)', () => {
        // Red in 4-8 is 4 hexes from Ruhr; a track in 5-9 brings it within 3, so no railroad can
        // start there, and no railroad can build across the lines around it.
        const state = table({ track: { 'hex.de.4-8': ['railroad.red'] } })
        const runs = runActions(state, [
            { type: ActionType.ChooseBuild, playerId: 'dana', railroadId: 'railroad.red' },
            { type: ActionType.BuildTrack, playerId: 'dana', hexId: 'hex.de.5-9' },
            { type: ActionType.EndBuild, playerId: 'dana' }
        ])
        expect(runs[2].processed.at(-1)).toMatchObject({
            type: ActionType.EndGame,
            metadata: { triggers: ['purple-unreachable'] }
        })
    })

    it('goes on while an unstarted railroad could still start in the empty purple city', () => {
        // A track in 3-9 leaves Ruhr 4 or more hexes from every railroad's track.
        const state = table({ track: { 'hex.de.4-8': ['railroad.red'] } })
        const runs = runActions(state, [
            { type: ActionType.ChooseBuild, playerId: 'dana', railroadId: 'railroad.red' },
            { type: ActionType.BuildTrack, playerId: 'dana', hexId: 'hex.de.3-9' },
            { type: ActionType.EndBuild, playerId: 'dana' }
        ])
        expect(runs[2].processed.map((action) => action.type)).toEqual([ActionType.EndBuild])
        expect(runs[2].after.machineState).toBe(MachineState.ChoosingAction)
        expect(runs[2].after.activePlayerIds).toEqual(['rhys'])
    })

    it('ends the game once every railroad is on the map and none can reach an empty purple city, which five on the map do not', () => {
        const six = runActions(table({ track: SIX_STARTED }), sellYellowBuyRed)
        expect(six[1].processed.at(-1)).toMatchObject({
            type: ActionType.EndGame,
            metadata: { triggers: ['purple-unreachable'] }
        })
        const { [HARZ_HEX]: _black, ...fiveTrack } = SIX_STARTED
        const five = runActions(table({ track: fiveTrack }), sellYellowBuyRed)
        expect(five[1].processed.map((action) => action.type)).toEqual([ActionType.BuyShares])
        expect(five[1].after.machineState).toBe(MachineState.ChoosingAction)
    })

    it('goes on while a started railroad can reach the empty purple city, its box empty or not: the search ignores cube counts', () => {
        // Red in 4-4, next to Main, so no railroad can start there, and in Harz; blue holds Ruhr,
        // which it cannot leave. Red is the only railroad that can reach Main.
        for (const redBox of [0, 5]) {
            const state = table({
                track: {
                    'hex.de.4-4': ['railroad.red'],
                    [HARZ_HEX]: ['railroad.red'],
                    [RUHR_HEX]: ['railroad.blue']
                },
                boxes: { 'railroad.red': redBox }
            })
            const runs = runActions(state, [
                sellYellowBuyRed[0],
                {
                    type: ActionType.BuyShares,
                    playerId: 'dana',
                    railroadId: 'railroad.blue',
                    count: 1
                }
            ])
            expect(runs[1].processed.map((action) => action.type)).toEqual([ActionType.BuyShares])
            expect(runs[1].after.machineState).toBe(MachineState.ChoosingAction)
        }
    })

    it('does not end on five empty boxes, which end only France', () => {
        const boxes = Object.fromEntries(
            RAILROAD_IDS.filter((railroadId) => railroadId !== 'railroad.red').map((railroadId) => [
                railroadId,
                railroadId === 'railroad.black' ? 1 : 0
            ])
        )
        const state = table({
            track: { [GERMANY_FIXTURE_BERLIN_HEX]: ['railroad.red'] },
            shares: { dana: { 'railroad.red': 2 } },
            boxes
        })
        const runs = runActions(state, [
            { type: ActionType.SellShare, playerId: 'dana', railroadId: 'railroad.red' },
            { type: ActionType.BuyShares, playerId: 'dana', railroadId: 'railroad.black', count: 1 }
        ])
        expect(emptyBoxCount(runs[1].after)).toBe(5)
        expect(runs[1].processed.map((action) => action.type)).toEqual([ActionType.BuyShares])
        expect(runs[1].after.machineState).toBe(MachineState.ChoosingAction)
        expect(runs[1].after.activePlayerIds).toEqual(['rhys'])
    })
})
