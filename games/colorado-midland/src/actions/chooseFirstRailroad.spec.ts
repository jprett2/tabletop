import { ActionSource } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    freshState,
    hydrated,
    metadataOf,
    railroad,
    runAction,
    undoRun,
    validActions
} from '../testing/fixtures.js'
import { HydratedChooseFirstRailroad } from './chooseFirstRailroad.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const DENVER = FIXTURE_BOARD.cityHexId('denver')

function choose(playerId: string, railroadId: RailroadId) {
    return new HydratedChooseFirstRailroad({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.ChooseFirstRailroad,
        playerId,
        railroadId
    })
}

function run(state: HydratedColoradoMidlandGameState, playerId: string, railroadId: RailroadId) {
    return runAction(state, { type: ActionType.ChooseFirstRailroad, playerId, railroadId })
}

describe('choosing the first railroad (Setup)', () => {
    it('is offered to the First Player alone', () => {
        const state = freshState()
        expect(validActions(state, 'dana')).toEqual([ActionType.ChooseFirstRailroad])
        expect(validActions(state, 'rhys')).toEqual([])
    })

    it('starts the chosen colour group with its cube in Denver', () => {
        const after = hydrated(run(freshState(), 'dana', 'railroad.green').after)
        expect(after.railroads).toEqual([railroad('railroad.green')])
        expect(after.track).toEqual({ [DENVER]: ['railroad.green'] })
    })

    it.each(RAILROAD_IDS)(
        'lets the First Player choose any colour group, %s included (rules-interpretations: First railroad)',
        (railroadId) => {
            expect(choose('dana', railroadId).verdict(freshState())).toEqual({ legal: true })
            const after = hydrated(run(freshState(), 'dana', railroadId).after)
            expect(after.railroads).toEqual([railroad(railroadId)])
            expect(after.track).toEqual({ [DENVER]: [railroadId] })
        }
    )

    it('records the hex the cube went to', () => {
        const { processed } = run(freshState(), 'dana', 'railroad.green')
        expect(processed.map(metadataOf)).toEqual([{ round: 1, hexId: DENVER }])
    })

    it('moves on to filling the Mine Track, the First Player first', () => {
        const after = hydrated(run(freshState(), 'dana', 'railroad.green').after)
        expect(after.machineState).toBe(MachineState.FillingMineTrack)
        expect(after.activePlayerIds).toEqual(['dana'])
        expect(after.turnManager.currentTurn()?.playerId).toBe('dana')
    })

    it('refuses any player but the First Player', () => {
        expect(choose('rhys', 'railroad.green').verdict(freshState())).toEqual({
            legal: false,
            reason: 'not-first-player'
        })
        expect(() => run(freshState(), 'rhys', 'railroad.green')).toThrow(/not an active player/)
    })

    it('refuses a second choice', () => {
        const chosen = hydrated(run(freshState(), 'dana', 'railroad.green').after)
        expect(choose('dana', 'railroad.red').verdict(chosen)).toEqual({
            legal: false,
            reason: 'railroad-already-chosen'
        })
        expect(() => run(chosen, 'dana', 'railroad.red')).toThrow(/not valid/)
    })

    it('can be undone', () => {
        const choice = run(freshState(), 'dana', 'railroad.green')
        expect(undoRun(choice)).toEqual(choice.before)
    })
})
