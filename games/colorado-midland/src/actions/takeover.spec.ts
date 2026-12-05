import { ActionSource, assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { DISTRICT_VP } from '../data/claims.js'
import { CUBES_PER_COLOUR_GROUP, RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { BUILD_POINTS } from '../data/terrain.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type {
    HydratedColoradoMidlandGameState,
    StartedRailroad,
    Track
} from '../model/gameState.js'
import { districtsReached } from '../rules/endOfGame.js'
import { mineScore } from '../rules/mines.js'
import { legalPlacements, hasRoomIn } from '../rules/placement.js'
import { cubesLeft, unusedColourGroups } from '../rules/supply.js'
import { trackWith } from '../rules/track.js'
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
import { HydratedBuildTrack } from './buildTrack.js'
import { HydratedDeclineTakeover } from './declineTakeover.js'
import { HydratedTakeOverGroup } from './takeOverGroup.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const board = FIXTURE_BOARD
const DENVER = board.cityHexId('denver')

// One cube of each railroad in the first hex with room, apart from the track already laid.
function startedElsewhere(track: Track, railroadIds: readonly RailroadId[]): Track {
    return railroadIds.reduce((laid, railroadId) => {
        const hex = board.hexes.find((candidate) => hasRoomIn(board, laid, candidate.id))
        assertExists(hex, `No room to start ${railroadId}`)
        return trackWith(laid, { hexId: hex.id, railroadId })
    }, track)
}

// Purple, started in Denver, with `cubes` of its cubes on the board, in a Build of five points.
function purpleWith(
    cubes: number,
    { groups = [], others = [] }: { groups?: RailroadId[]; others?: RailroadId[] } = {}
): HydratedColoradoMidlandGameState {
    const purple = railroad('railroad.purple', ...groups)
    const start = { railroads: [purple], track: { [DENVER]: ['railroad.purple' as const] } }
    const track = grownTrack(board, start, 'railroad.purple', cubes - 1)
    return stateAt({
        machineState: MachineState.Building,
        building: { pointsLeft: BUILD_POINTS },
        railroads: [purple, ...others.map((railroadId) => railroad(railroadId))],
        track: startedElsewhere(track, others)
    })
}

function placePurple(state: HydratedColoradoMidlandGameState, playerId = 'dana'): ActionRun {
    const pointsLeft = state.building?.pointsLeft ?? BUILD_POINTS
    const placement = legalPlacements(board, state, pointsLeft).find(
        (candidate) => candidate.railroadId === 'railroad.purple' && candidate.cost === 1
    )
    assertExists(placement, 'Purple has a placement costing 1')
    return runAction(state, { type: ActionType.BuildTrack, playerId, ...placement })
}

function takeOver(state: HydratedColoradoMidlandGameState, groupId: RailroadId): ActionRun {
    return runAction(state, { type: ActionType.TakeOverGroup, playerId: 'dana', groupId })
}

function decline(state: HydratedColoradoMidlandGameState): ActionRun {
    return runAction(state, { type: ActionType.DeclineTakeover, playerId: 'dana' })
}

function takeOverAction(groupId: RailroadId, playerId = 'dana') {
    return new HydratedTakeOverGroup({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.TakeOverGroup,
        playerId,
        groupId
    })
}

function declineAction(playerId = 'dana') {
    return new HydratedDeclineTakeover({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.DeclineTakeover,
        playerId
    })
}

function purpleOf(state: HydratedColoradoMidlandGameState): StartedRailroad {
    const purple = state.railroads.find((candidate) => candidate.id === 'railroad.purple')
    assertExists(purple, 'Purple is started')
    return purple
}

describe('a railroad’s last cube (Large railroads; rules-interpretations: Takeover at once and final)', () => {
    it('counts the starting cube among the 32', () => {
        const oneLeft = purpleWith(CUBES_PER_COLOUR_GROUP - 1)
        expect(cubesLeft(oneLeft.track, purpleOf(oneLeft))).toBe(1)
        const run = placePurple(oneLeft)
        const after = hydrated(run.after)
        expect(cubesLeft(after.track, purpleOf(after))).toBe(0)
        expect(metadataOf(run.processed[0])).toMatchObject({ takeoverOffered: true })
        expect(validActions(after, 'dana')).toEqual([
            ActionType.TakeOverGroup,
            ActionType.DeclineTakeover
        ])
    })

    it('offers nothing before the last cube', () => {
        const run = placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 2))
        expect(metadataOf(run.processed[0])).toMatchObject({ takeoverOffered: false })
        expect(validActions(hydrated(run.after), 'dana')).toEqual([ActionType.BuildTrack])
    })

    it('holds the Build until the placer chooses, even with points left', () => {
        const offered = hydrated(
            placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 1, { others: ['railroad.red'] })).after
        )
        expect(offered.building).toEqual({ pointsLeft: BUILD_POINTS - 1 })
        const red = legalPlacements(board, offered, BUILD_POINTS - 1).find(
            (candidate) => candidate.railroadId === 'railroad.red'
        )
        assertExists(red, 'Red has a placement')
        const placeRed = new HydratedBuildTrack({
            id: 'a',
            gameId: 'g',
            source: ActionSource.User,
            type: ActionType.BuildTrack,
            playerId: 'dana',
            railroadId: red.railroadId,
            hexId: red.hexId
        })
        expect(placeRed.verdict(offered)).toEqual({ legal: false, reason: 'takeover-pending' })
        expect(() =>
            runAction(offered, { type: ActionType.BuildTrack, playerId: 'dana', ...red })
        ).toThrow(/not valid/)
        expect(offered.machineState).toBe(MachineState.Building)
    })

    it('makes the offer before the Build finishes, when the last cube spends the last point', () => {
        const lastPoint = hydrated({
            ...purpleWith(CUBES_PER_COLOUR_GROUP - 1).dehydrate(),
            building: { pointsLeft: 1 }
        })
        const run = placePurple(lastPoint)
        expect(run.processed.map((action) => action.type)).toEqual([ActionType.BuildTrack])
        const taken = takeOver(hydrated(run.after), 'railroad.blue')
        expect(taken.processed.map((action) => action.type)).toEqual([
            ActionType.TakeOverGroup,
            ActionType.FinishBuild
        ])
        expect(metadataOf(taken.processed[1])).toEqual({ round: 1, pointsLeft: 0, triggersMet: [] })
    })

    it('adds the chosen group to the railroad, which builds on with its cubes', () => {
        const offered = hydrated(placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 1)).after)
        const run = takeOver(offered, 'railroad.blue')
        expect(metadataOf(run.processed[0])).toEqual({ round: 1, railroadId: 'railroad.purple' })
        const after = hydrated(run.after)
        expect(purpleOf(after).groups).toEqual(['railroad.purple', 'railroad.blue'])
        expect(cubesLeft(after.track, purpleOf(after))).toBe(CUBES_PER_COLOUR_GROUP)
        expect(validActions(after, 'dana')).toEqual([ActionType.BuildTrack])
        expect(after.building).toEqual({ pointsLeft: BUILD_POINTS - 1 })
    })

    it('leaves a taken group unused no more, so it can be neither started nor taken again', () => {
        const offered = hydrated(placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 1)).after)
        const after = hydrated(takeOver(offered, 'railroad.blue').after)
        expect(unusedColourGroups(after.railroads)).not.toContain('railroad.blue')
        expect(unusedColourGroups(after.railroads)).toHaveLength(RAILROAD_IDS.length - 2)
    })

    it('refuses a group that is started or taken over', () => {
        const offered = hydrated(
            placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 1, { others: ['railroad.red'] })).after
        )
        expect(takeOverAction('railroad.red').verdict(offered)).toEqual({
            legal: false,
            reason: 'group-not-unused'
        })
        expect(takeOverAction('railroad.purple').verdict(offered)).toEqual({
            legal: false,
            reason: 'group-not-unused'
        })
        expect(() => takeOver(offered, 'railroad.red')).toThrow(/not valid/)
    })

    it('refuses a choice when nothing is offered, or from anyone but the builder', () => {
        const noOffer = purpleWith(CUBES_PER_COLOUR_GROUP - 2)
        expect(takeOverAction('railroad.blue').verdict(noOffer)).toEqual({
            legal: false,
            reason: 'no-takeover-offered'
        })
        expect(declineAction().verdict(noOffer)).toEqual({
            legal: false,
            reason: 'no-takeover-offered'
        })
        const offered = hydrated(placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 1)).after)
        expect(takeOverAction('railroad.blue', 'rhys').verdict(offered)).toEqual({
            legal: false,
            reason: 'not-building-turn'
        })
        expect(declineAction('rhys').verdict(offered)).toEqual({
            legal: false,
            reason: 'not-building-turn'
        })
    })

    it('records a decline as final: the railroad builds no more and is never offered again', () => {
        const offered = hydrated(placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 1)).after)
        const run = decline(offered)
        expect(metadataOf(run.processed[0])).toEqual({ round: 1, railroadId: 'railroad.purple' })
        const after = hydrated(run.after)
        expect(after.declinedTakeover).toEqual(['railroad.purple'])
        expect(purpleOf(after).groups).toEqual(['railroad.purple'])
        expect(run.processed.map((action) => action.type)).toEqual([ActionType.DeclineTakeover])
        expect(validActions(after, 'dana')).toEqual([ActionType.FinishBuild])
        const finished = hydrated(
            runAction(after, { type: ActionType.FinishBuild, playerId: 'dana' }).after
        )
        expect(finished.machineState).toBe(MachineState.ChoosingAction)
        expect(finished.endTriggers).toEqual(['could-not-spend'])
    })

    it('keeps a finished railroad’s track on the board, still reaching and scoring its districts (rules-interpretations: A railroad out of cubes)', () => {
        const offered = hydrated(placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 1)).after)
        const reached = districtsReached(board, offered.track)
        expect(reached.length).toBeGreaterThan(0)
        const after = hydrated(decline(offered).after)
        expect(cubesLeft(after.track, purpleOf(after))).toBe(0)
        expect(after.track).toEqual(offered.track)
        expect(districtsReached(board, after.track)).toEqual(reached)
        for (const districtId of reached) {
            expect(mineScore(board, after.track, districtId)).toBe(DISTRICT_VP[districtId])
        }
    })

    it('never offers a fourth group', () => {
        const threeGroups = purpleWith(3 * CUBES_PER_COLOUR_GROUP - 1, {
            groups: ['railroad.blue', 'railroad.green']
        })
        const run = placePurple(threeGroups)
        expect(metadataOf(run.processed[0])).toMatchObject({ takeoverOffered: false })
        expect(run.processed.map((action) => action.type)).toEqual([ActionType.BuildTrack])
        expect(validActions(hydrated(run.after), 'dana')).toEqual([ActionType.FinishBuild])
    })

    it('lets a railroad simply stop when no group is unused', () => {
        const everyGroupInUse = purpleWith(CUBES_PER_COLOUR_GROUP - 1, {
            others: RAILROAD_IDS.filter((railroadId) => railroadId !== 'railroad.purple')
        })
        expect(unusedColourGroups(everyGroupInUse.railroads)).toEqual([])
        const run = placePurple(everyGroupInUse)
        expect(metadataOf(run.processed[0])).toMatchObject({ takeoverOffered: false })
        expect(validActions(hydrated(run.after), 'dana')).toEqual([ActionType.BuildTrack])
    })

    it('can be undone, the takeover or the decline', () => {
        const offered = hydrated(placePurple(purpleWith(CUBES_PER_COLOUR_GROUP - 1)).after)
        const taken = takeOver(offered, 'railroad.blue')
        expect(undoRun(taken)).toEqual(taken.before)
        const declined = decline(offered)
        expect(undoRun(declined)).toEqual(declined.before)
    })
})
