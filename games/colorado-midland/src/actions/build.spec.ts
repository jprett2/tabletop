import { ActionSource, assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import type { RailroadId } from '../data/railroads.js'
import { BUILD_POINTS } from '../data/terrain.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { legalPlacements, type LegalPlacement } from '../rules/placement.js'
import { HydratedFinishBuild } from './finishBuild.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    grownTrack,
    hydrated,
    metadataOf,
    railroad,
    runAction,
    stateAt,
    undoRun,
    validActions,
    type ActionRun
} from '../testing/fixtures.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const board = FIXTURE_BOARD
const DENVER = board.cityHexId('denver')
const COLORADO_SPRINGS = board.cityHexId('colorado-springs')

function build(state: HydratedColoradoMidlandGameState, playerId = 'dana'): ActionRun {
    return runAction(state, { type: ActionType.Build, playerId })
}

function place(
    state: HydratedColoradoMidlandGameState,
    { railroadId, hexId }: Pick<LegalPlacement, 'railroadId' | 'hexId'>,
    playerId = 'dana'
): ActionRun {
    return runAction(state, { type: ActionType.BuildTrack, playerId, railroadId, hexId })
}

// The first legal placement costing exactly `cost`, in railroad then reading order.
function placementCosting(state: HydratedColoradoMidlandGameState, cost: number): LegalPlacement {
    const pointsLeft = state.building?.pointsLeft ?? BUILD_POINTS
    const placement = legalPlacements(board, state, pointsLeft).find(
        (candidate) => candidate.cost === cost
    )
    assertExists(placement, `No legal placement costs ${cost}`)
    return placement
}

function finishBuild(state: HydratedColoradoMidlandGameState, playerId = 'dana'): ActionRun {
    return runAction(state, { type: ActionType.FinishBuild, playerId })
}

function finishBuildBy(playerId: string) {
    return new HydratedFinishBuild({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.FinishBuild,
        playerId
    })
}

function startedAt(railroadId: RailroadId, hexId = DENVER) {
    return { railroads: [railroad(railroadId)], track: { [hexId]: [railroadId] } }
}

// Places each cost in turn, each at the first legal placement of that cost.
function buildCosting(
    state: HydratedColoradoMidlandGameState,
    costs: readonly number[],
    playerId = 'dana'
) {
    let current = hydrated(build(state, playerId).after)
    const runs: ActionRun[] = []
    for (const cost of costs) {
        const run = place(current, placementCosting(current, cost), playerId)
        runs.push(run)
        current = hydrated(run.after)
    }
    return { state: current, runs }
}

describe('choosing an action (A round: one action each)', () => {
    it('always offers Build to the player whose turn it is, and nothing to the others', () => {
        const state = stateAt(startedAt('railroad.purple'))
        expect(validActions(state, 'dana')).toContain(ActionType.Build)
        expect(validActions(state, 'rhys')).toEqual([])
        expect(state.activePlayerIds).toEqual(['dana'])
    })

    it('offers Build even when no placement is legal (rules-interpretations: Always one action)', () => {
        const outOfCubes = stateAt({
            railroads: [railroad('railroad.purple')],
            track: grownTrack(board, startedAt('railroad.purple'), 'railroad.purple', 31),
            declinedTakeover: ['railroad.purple']
        })
        expect(legalPlacements(board, outOfCubes, BUILD_POINTS)).toEqual([])
        expect(validActions(outOfCubes, 'dana')).toContain(ActionType.Build)
    })

    it('refuses Build from a player whose turn it is not', () => {
        expect(() => build(stateAt(startedAt('railroad.purple')), 'rhys')).toThrow(
            /not an active player/
        )
    })
})

describe('a Build (Build Railroad Track: five points)', () => {
    it('opens with five points to spend and the builder to place', () => {
        const after = hydrated(build(stateAt(startedAt('railroad.purple'))).after)
        expect(after.machineState).toBe(MachineState.Building)
        expect(after.building).toEqual({ pointsLeft: BUILD_POINTS })
        expect(after.activePlayerIds).toEqual(['dana'])
        expect(validActions(after, 'dana')).toEqual([ActionType.BuildTrack])
    })

    it('spends a pass and then a normal hex, 4 + 1, and the turn passes on', () => {
        const atThePass = stateAt({
            railroads: [railroad('railroad.purple')],
            track: grownTrack(board, startedAt('railroad.purple'), 'railroad.purple', 2)
        })
        const { state, runs } = buildCosting(atThePass, [4, 1])
        expect(runs.map((run) => run.processed.map((action) => action.type))).toEqual([
            [ActionType.BuildTrack],
            [ActionType.BuildTrack, ActionType.FinishBuild]
        ])
        expect(state.building).toBeUndefined()
        expect(state.endTriggers).toEqual([])
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.turnManager.currentTurn()?.playerId).toBe('rhys')
        expect(state.activePlayerIds).toEqual(['rhys'])
    })

    it('spends 1 + 1 + 1 + 2, each placement judged on the board as it then stands', () => {
        const { state, runs } = buildCosting(stateAt(startedAt('railroad.purple')), [1, 1, 1, 2])
        expect(runs.map((run) => hydrated(run.after).building?.pointsLeft)).toEqual([
            4,
            3,
            2,
            undefined
        ])
        expect(Object.values(state.track).flat()).toHaveLength(5)
        expect(state.endTriggers).toEqual([])
        expect(state.turnManager.currentTurn()?.playerId).toBe('rhys')
    })

    it('waits, when no placement fits the points left, for the builder to finish, then records that it could not spend', () => {
        const pocket = stateAt(startedAt('railroad.red', COLORADO_SPRINGS))
        const { state, runs } = buildCosting(pocket, [4])
        expect(runs[0].processed.map((action) => action.type)).toEqual([ActionType.BuildTrack])
        expect(state.building).toEqual({ pointsLeft: 1 })
        expect(validActions(state, 'dana')).toEqual([ActionType.FinishBuild])
        const finish = finishBuild(state)
        expect(finish.processed.map(metadataOf)).toEqual([
            { round: 1, pointsLeft: 1, triggersMet: ['could-not-spend'] }
        ])
        const after = hydrated(finish.after)
        expect(after.endTriggers).toEqual(['could-not-spend'])
        expect(after.building).toBeUndefined()
        expect(after.turnManager.currentTurn()?.playerId).toBe('rhys')
    })

    it('waits with all five points when no placement is legal, then records that it could not spend', () => {
        const outOfCubes = stateAt({
            railroads: [railroad('railroad.purple')],
            track: grownTrack(board, startedAt('railroad.purple'), 'railroad.purple', 31),
            declinedTakeover: ['railroad.purple']
        })
        const run = build(outOfCubes)
        expect(run.processed.map((action) => action.type)).toEqual([ActionType.Build])
        const opened = hydrated(run.after)
        expect(validActions(opened, 'dana')).toEqual([ActionType.FinishBuild])
        const finish = finishBuild(opened)
        expect(finish.processed.map(metadataOf)).toEqual([
            { round: 1, pointsLeft: BUILD_POINTS, triggersMet: ['could-not-spend'] }
        ])
        const after = hydrated(finish.after)
        expect(after.endTriggers).toEqual(['could-not-spend'])
        expect(after.machineState).toBe(MachineState.ChoosingAction)
        expect(after.turnManager.currentTurn()?.playerId).toBe('rhys')
    })

    it('refuses a finish while a placement still fits, from anyone but the builder, and outside a Build', () => {
        const state = hydrated(build(stateAt(startedAt('railroad.purple'))).after)
        expect(validActions(state, 'dana')).toEqual([ActionType.BuildTrack])
        expect(finishBuildBy('dana').verdict(state)).toEqual({
            legal: false,
            reason: 'placement-fits'
        })
        const pocket = buildCosting(stateAt(startedAt('railroad.red', COLORADO_SPRINGS)), [4]).state
        expect(finishBuildBy('rhys').verdict(pocket)).toEqual({
            legal: false,
            reason: 'not-building'
        })
        expect(finishBuildBy('dana').verdict(pocket)).toEqual({ legal: true })
        expect(finishBuildBy('dana').verdict(stateAt(startedAt('railroad.purple')))).toEqual({
            legal: false,
            reason: 'not-building'
        })
    })

    it('records nothing met when every point is spent', () => {
        const { runs } = buildCosting(stateAt(startedAt('railroad.purple')), [1, 1, 1, 1, 1])
        const finish = runs.at(-1)?.processed.at(-1)
        assertExists(finish, 'The last placement carries a finish')
        expect(metadataOf(finish)).toEqual({ round: 1, pointsLeft: 0, triggersMet: [] })
    })

    it('keeps one record of the trigger when two Builds in a round strand points', () => {
        const pocket = stateAt(startedAt('railroad.red', COLORADO_SPRINGS))
        const strandedEarlier = hydrated({
            ...pocket.dehydrate(),
            endTriggers: ['could-not-spend']
        })
        const { state } = buildCosting(strandedEarlier, [4])
        expect(state.endTriggers).toEqual(['could-not-spend'])
    })

    it('hands the round to its end after the last player’s Build', () => {
        const last = stateAt({ ...startedAt('railroad.purple'), turnPlayerId: 'tovah' })
        const { state, runs } = buildCosting(last, [1, 1, 1, 1, 1], 'tovah')
        expect(runs[4].processed.map((action) => action.type).slice(0, 3)).toEqual([
            ActionType.BuildTrack,
            ActionType.FinishBuild,
            ActionType.ScoreMines
        ])
        expect(state.machineState).toBe(MachineState.ReplacingMines)
    })

    it('can undo the builder’s finish, back to the Build with its points left', () => {
        const pocket = stateAt(startedAt('railroad.red', COLORADO_SPRINGS))
        const { state } = buildCosting(pocket, [4])
        const finish = finishBuild(state)
        expect(undoRun(finish)).toEqual(finish.before)
    })

    it('can be undone, the Build itself and a placement with the finish it carried', () => {
        const state = stateAt(startedAt('railroad.purple'))
        const opened = build(state)
        expect(undoRun(opened)).toEqual(opened.before)
        const { runs } = buildCosting(state, [1, 1, 1, 1, 1])
        const last = runs[4]
        expect(last.processed.map((action) => action.type)).toEqual([
            ActionType.BuildTrack,
            ActionType.FinishBuild
        ])
        expect(undoRun(last)).toEqual(last.before)
    })
})
