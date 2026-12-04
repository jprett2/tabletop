import { ActionSource } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { CITY_IDS, type CityId } from '../data/coloradoMap.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState, Track } from '../model/gameState.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    hydrated,
    metadataOf,
    railroad,
    runAction,
    stateAt,
    undoRun,
    validActions,
    type StateRecipe
} from '../testing/fixtures.js'
import { HydratedStartRailroad } from './startRailroad.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const board = FIXTURE_BOARD
const DENVER = board.cityHexId('denver')
const PUEBLO = board.cityHexId('pueblo')

function choosing(recipe: StateRecipe = {}): HydratedColoradoMidlandGameState {
    return stateAt({
        railroads: [railroad('railroad.purple')],
        track: { [DENVER]: ['railroad.purple'] },
        ...recipe
    })
}

function startAction(groupId: RailroadId, cityId: CityId, playerId = 'dana') {
    return new HydratedStartRailroad({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.StartRailroad,
        playerId,
        groupId,
        cityId
    })
}

function start(
    state: HydratedColoradoMidlandGameState,
    groupId: RailroadId,
    cityId: CityId,
    playerId = 'dana'
) {
    return runAction(state, { type: ActionType.StartRailroad, playerId, groupId, cityId })
}

describe('starting a railroad (Start a Railroad; rules-interpretations: Start a railroad)', () => {
    it('is offered to the First Player on their turn', () => {
        expect(validActions(choosing(), 'dana')).toContain(ActionType.StartRailroad)
    })

    it('puts a cube of the unused group in the city and starts it as a railroad', () => {
        const after = hydrated(start(choosing(), 'railroad.blue', 'pueblo').after)
        expect(after.railroads).toEqual([railroad('railroad.purple'), railroad('railroad.blue')])
        expect(after.track[PUEBLO]).toEqual(['railroad.blue'])
    })

    it('starts a railroad in a city that already holds others, while it has room', () => {
        const after = hydrated(start(choosing(), 'railroad.blue', 'denver').after)
        expect(after.track[DENVER]).toEqual(['railroad.purple', 'railroad.blue'])
    })

    it('records the hex the cube went to', () => {
        const run = start(choosing(), 'railroad.blue', 'pueblo')
        expect(run.processed.map(metadataOf)).toEqual([{ round: 1, hexId: PUEBLO }])
    })

    it('is the whole action: it spends no points and the turn passes on', () => {
        const run = start(choosing(), 'railroad.blue', 'pueblo')
        expect(run.processed.map((action) => action.type)).toEqual([ActionType.StartRailroad])
        const after = hydrated(run.after)
        expect(after.building).toBeUndefined()
        expect(after.machineState).toBe(MachineState.ChoosingAction)
        expect(after.turnManager.currentTurn()?.playerId).toBe('rhys')
    })

    it('is refused to any player but the First Player', () => {
        const rhysTurn = choosing({ turnPlayerId: 'rhys' })
        expect(validActions(rhysTurn, 'rhys')).not.toContain(ActionType.StartRailroad)
        expect(startAction('railroad.blue', 'pueblo', 'rhys').verdict(rhysTurn)).toEqual({
            legal: false,
            reason: 'not-first-player'
        })
        expect(() => start(rhysTurn, 'railroad.blue', 'pueblo', 'rhys')).toThrow(/not valid/)
    })

    it('is refused for a group already started or taken over', () => {
        const state = choosing({ railroads: [railroad('railroad.purple', 'railroad.green')] })
        expect(startAction('railroad.purple', 'pueblo').verdict(state)).toEqual({
            legal: false,
            reason: 'group-not-unused'
        })
        expect(startAction('railroad.green', 'pueblo').verdict(state)).toEqual({
            legal: false,
            reason: 'group-not-unused'
        })
        expect(() => start(state, 'railroad.green', 'pueblo')).toThrow(/not valid/)
    })

    it('is refused for a city holding three railroads', () => {
        const inPueblo: RailroadId[] = ['railroad.purple', 'railroad.red', 'railroad.green']
        const state = choosing({
            railroads: inPueblo.map((id) => railroad(id)),
            track: { [PUEBLO]: inPueblo }
        })
        expect(startAction('railroad.blue', 'pueblo').verdict(state)).toEqual({
            legal: false,
            reason: 'city-full'
        })
        expect(startAction('railroad.blue', 'denver').verdict(state)).toEqual({ legal: true })
    })

    it('is unavailable once all six groups are in use', () => {
        const others = RAILROAD_IDS.filter(
            (id) => id !== 'railroad.purple' && id !== 'railroad.red'
        )
        const state = choosing({
            railroads: [
                railroad('railroad.purple', 'railroad.red'),
                ...others.map((id) => railroad(id))
            ],
            track: {
                [DENVER]: ['railroad.purple'],
                [PUEBLO]: others.slice(0, 3),
                [board.cityHexId('trinidad')]: others.slice(3)
            }
        })
        expect(validActions(state, 'dana')).not.toContain(ActionType.StartRailroad)
        expect(validActions(state, 'dana')).toContain(ActionType.Build)
    })

    it('is unavailable once every city holds three railroads', () => {
        const groups: RailroadId[] = ['railroad.purple', 'railroad.red', 'railroad.green']
        const track: Track = Object.fromEntries(
            CITY_IDS.map((cityId) => [board.cityHexId(cityId), groups])
        )
        const state = choosing({ railroads: groups.map((id) => railroad(id)), track })
        expect(validActions(state, 'dana')).not.toContain(ActionType.StartRailroad)
    })

    it('can be undone', () => {
        const run = start(choosing(), 'railroad.blue', 'pueblo')
        expect(undoRun(run)).toEqual(run.before)
    })
})
