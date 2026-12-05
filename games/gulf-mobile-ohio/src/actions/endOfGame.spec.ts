import { ActionSource, GameResult, createAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import type { CityId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { Building, RailroadStates, Track } from '../model/gameState.js'
import { coloursOnTheMap } from '../rules/supply.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    afterAll,
    chartered,
    lastRun,
    metadataOf,
    runAction,
    runActions,
    stateAt,
    typesOf,
    validActions,
    winCharter,
    type StateRecipe
} from '../testing/fixtures.js'
import { EndGame, HydratedEndGame } from './endGame.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)

const pass = (playerId: string) => ({ type: ActionType.Pass, playerId })
const finishBuild = (playerId = 'dana') => ({ type: ActionType.FinishBuild, playerId })

// Five colours on the map, one railroad each, far from Charleston and Wilmington.
const FIVE_COLOURS: { railroads: RailroadStates; track: Track } = {
    railroads: {
        'south-gmo': chartered('green'),
        'south-noj': chartered('yellow'),
        'south-cen': chartered('red'),
        'south-np': chartered('blue'),
        'south-vc': chartered('black')
    },
    track: {
        [city('south-mobile')]: ['south-gmo'],
        [city('south-new-orleans')]: ['south-noj'],
        [city('south-savannah')]: ['south-cen'],
        [city('south-norfolk')]: ['south-np'],
        [city('south-richmond')]: ['south-vc']
    }
}

// South Carolina has just built from Charleston to Wilmington: with purple, the sixth colour is on
// the map.
const SC_TRACK: Track = {
    [city('south-charleston')]: ['south-sc'],
    [city('south-wilmington')]: ['south-sc']
}

// Dana's build of South Carolina, two cubes placed, waiting for her to finish it.
function scBuildFinishing(kind: Building['kind'], recipe: StateRecipe = {}): StateRecipe {
    const building: Building =
        kind === 'presidential'
            ? { kind, playerId: 'dana', railroadId: 'south-sc', cubesPlaced: 2 }
            : { kind, playerId: 'dana', railroadId: 'south-sc', treasury: 6, cubesPlaced: 2 }
    return {
        machineState: MachineState.Building,
        railroads: { ...FIVE_COLOURS.railroads, 'south-sc': chartered('purple') },
        shares: { 'south-sc': { charterHolderId: 'dana', charterFlipped: kind === 'common' } },
        track: { ...FIVE_COLOURS.track, ...SC_TRACK },
        building,
        ...recipe
    }
}

describe('the end when all six colours are on the map (rules-interpretations: Six colours on the map)', () => {
    it('ends the game at once after a completed charter puts the sixth colour on the map', () => {
        const run = runAction(stateAt(scBuildFinishing('charter')), finishBuild())
        expect(typesOf(run)).toEqual([ActionType.FinishBuild, ActionType.EndGame])
        const state = afterAll([run])
        expect(coloursOnTheMap(state)).toHaveLength(6)
        expect(state.machineState).toBe(MachineState.Ended)
        expect(state.result).toBeDefined()
        expect(metadataOf(run.processed[1])).toMatchObject({ cause: 'six-colours' })
    })

    it('is not judged after a Common share build or a presidential build that puts the sixth colour on the map', () => {
        for (const kind of ['common', 'presidential'] as const) {
            const run = runAction(stateAt(scBuildFinishing(kind)), finishBuild())
            expect(typesOf(run)).toEqual([ActionType.FinishBuild])
            const state = afterAll([run])
            expect(coloursOnTheMap(state)).toHaveLength(6)
            expect(state.machineState).toBe(MachineState.ChoosingAction)
            expect(state.result).toBeUndefined()
        }
    })

    it('counts only the cubes on the map, not the cube on a Charter share', () => {
        const recipe = scBuildFinishing('charter', {
            railroads: {
                ...FIVE_COLOURS.railroads,
                'south-sc': chartered('green'),
                'south-ww': chartered('purple')
            }
        })
        const state = afterAll([runAction(stateAt(recipe), finishBuild())])
        expect(coloursOnTheMap(state)).toHaveLength(5)
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.result).toBeUndefined()
    })

    it('is not judged after a cancelled charter, which counts as a Pass', () => {
        const runs = winCharter('south-mc', 8, {
            railroads: { ...FIVE_COLOURS.railroads, 'south-sc': chartered('purple') },
            track: { ...FIVE_COLOURS.track, ...SC_TRACK }
        })
        expect(typesOf(lastRun(runs)).at(-1)).toBe(ActionType.CancelCharter)
        const state = afterAll(runs)
        expect(coloursOnTheMap(state)).toHaveLength(6)
        expect(state.consecutivePasses).toBe(1)
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.result).toBeUndefined()
    })
})

describe('the end’s own judgement (rules-interpretations: Six colours on the map)', () => {
    const endGame = () =>
        new HydratedEndGame(createAction(EndGame, { source: ActionSource.System }))

    it('refuses to end on six colours on the map unless the turn ended with a completed charter', () => {
        const state = stateAt({
            machineState: MachineState.EndingGame,
            railroads: { ...FIVE_COLOURS.railroads, 'south-sc': chartered('purple') },
            track: { ...FIVE_COLOURS.track, ...SC_TRACK }
        })
        expect(coloursOnTheMap(state)).toHaveLength(6)
        expect(endGame().verdict(state)).toEqual({ legal: false, reason: 'game-goes-on' })
        for (const turnEnd of ['passed', 'completed'] as const) {
            state.turnEnd = turnEnd
            expect(endGame().verdict(state)).toEqual({ legal: false, reason: 'game-goes-on' })
        }
        state.turnEnd = 'charter-completed'
        expect(endGame().verdict(state)).toEqual({ legal: true })
    })
})

describe('the end when every player passes in a row (rules-interpretations: All pass)', () => {
    it('ends the game at once on the pass that makes as many in a row as there are players', () => {
        const runs = runActions(stateAt({ consecutivePasses: 1 }), [
            pass('dana'),
            pass('rhys'),
            pass('ann')
        ])
        expect(runs.map(typesOf)).toEqual([
            [ActionType.Pass],
            [ActionType.Pass],
            [ActionType.Pass, ActionType.EndGame]
        ])
        const state = afterAll(runs)
        expect(state.machineState).toBe(MachineState.Ended)
        expect(state.result).toBeDefined()
        expect(metadataOf(lastRun(runs).processed[1])).toMatchObject({ cause: 'all-passed' })
    })

    it('counts as many passes as there are players, three in a three-player game', () => {
        const state = afterAll(
            runActions(stateAt({ playerCount: 3, consecutivePasses: 1 }), [
                pass('dana'),
                pass('rhys')
            ])
        )
        expect(state.machineState).toBe(MachineState.Ended)
    })

    it('counts a cancelled charter among the passes that end the game (rules-interpretations: A cancelled charter is a Pass)', () => {
        const runs = winCharter('south-mc', 8, { consecutivePasses: 3 })
        expect(typesOf(lastRun(runs)).slice(-2)).toEqual([
            ActionType.CancelCharter,
            ActionType.EndGame
        ])
        expect(metadataOf(lastRun(runs).processed.at(-1))).toMatchObject({ cause: 'all-passed' })
        expect(afterAll(runs).machineState).toBe(MachineState.Ended)
    })
})

describe('the result (rules-interpretations: Most victory points wins; ties share the win)', () => {
    it('gives the win to the player with the most victory points', () => {
        const state = afterAll(
            runActions(stateAt({ consecutivePasses: 3, vp: { dana: 4, rhys: 11, ann: 7 } }), [
                pass('dana')
            ])
        )
        expect(state.winningPlayerIds).toEqual(['rhys'])
        expect(state.result).toBe(GameResult.Win)
    })

    it('shares the win among the players tied on the most victory points, with no tiebreak', () => {
        const state = afterAll(
            runActions(
                stateAt({ consecutivePasses: 3, vp: { dana: 4, rhys: 11, ann: 11, tovah: 2 } }),
                [pass('dana')]
            )
        )
        expect(state.winningPlayerIds).toEqual(['rhys', 'ann'])
        expect(state.result).toBe(GameResult.Draw)
    })

    it('records the cause, the last turn, each player’s final victory points and the winners', () => {
        const run = runAction(
            stateAt(scBuildFinishing('charter', { vp: { dana: 9, rhys: 3, ann: 9, tovah: 1 } })),
            finishBuild()
        )
        expect(metadataOf(run.processed[1])).toEqual({
            turn: 1,
            cause: 'six-colours',
            vp: [
                { playerId: 'dana', vp: 9 },
                { playerId: 'rhys', vp: 3 },
                { playerId: 'ann', vp: 9 },
                { playerId: 'tovah', vp: 1 }
            ],
            winningPlayerIds: ['dana', 'ann']
        })
    })

    it('offers nothing to anyone once the game is over', () => {
        const state = afterAll(runActions(stateAt({ consecutivePasses: 3 }), [pass('dana')]))
        expect(state.activePlayerIds).toEqual([])
        expect(state.turnManager.currentTurn()).toBeUndefined()
        for (const playerId of ['dana', 'rhys', 'ann', 'tovah']) {
            expect(validActions(state, playerId)).toEqual([])
        }
    })
})
