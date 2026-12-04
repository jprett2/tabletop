import { assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import type { HexId } from '../data/hexes.js'
import type { RailroadId } from '../data/railroads.js'
import { BUILD_POINTS } from '../data/terrain.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState, MineOnTrack } from '../model/gameState.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    claimsOf,
    fillerMineTrack,
    hydrated,
    metadataOf,
    mine,
    railroad,
    runAction,
    seatIds,
    stateAt,
    undoRun
} from '../testing/fixtures.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const board = FIXTURE_BOARD
const LEADVILLE = board.districtHexId('leadville')
const PUEBLO = board.cityHexId('pueblo')
const [L1, L2, L3] = claimsOf('leadville')
const [A1] = claimsOf('aspen')

function nextTo(hexId: HexId): HexId {
    const adjacent = board.adjacentHexIds(hexId).find((other) => board.terrain(other) === 'normal')
    assertExists(adjacent, `No normal hex next to ${hexId}`)
    return adjacent
}

function mineTrackTopped(top: readonly MineOnTrack[]): MineOnTrack[] {
    return [...top, ...fillerMineTrack(seatIds(4)).slice(top.length)]
}

// Dana holds two Leadville mines, Rhys one, Ann an Aspen mine; Tovah none.
const LEADVILLE_MINES = mineTrackTopped([
    mine(L1, 'dana'),
    mine(A1, 'ann'),
    mine(L2, 'dana'),
    mine(L3, 'rhys')
])

function building(
    railroadIds: readonly RailroadId[],
    at: HexId,
    turnPlayerId = 'dana'
): HydratedColoradoMidlandGameState {
    return stateAt({
        machineState: MachineState.Building,
        building: { pointsLeft: BUILD_POINTS },
        turnPlayerId,
        railroads: railroadIds.map((railroadId) => railroad(railroadId)),
        track: { [nextTo(at)]: [...railroadIds] },
        mineTrack: LEADVILLE_MINES
    })
}

function place(
    state: HydratedColoradoMidlandGameState,
    railroadId: RailroadId,
    hexId: HexId,
    playerId = 'dana'
) {
    return runAction(state, { type: ActionType.BuildTrack, playerId, railroadId, hexId })
}

function vpOf(state: HydratedColoradoMidlandGameState): Record<string, number> {
    return Object.fromEntries(state.players.map((player) => [player.playerId, player.vp]))
}

describe('the Big Bonus (Build Railroad Track; rules-interpretations: Big Bonus)', () => {
    it('pays 1 VP to each player with a mine of the district on the track, the builder included, once however many mines', () => {
        const after = hydrated(
            place(building(['railroad.purple'], LEADVILLE), 'railroad.purple', LEADVILLE).after
        )
        expect(vpOf(after)).toEqual({ dana: 1, rhys: 1, ann: 0, tovah: 0 })
    })

    it('pays whoever builds, mine or not', () => {
        const state = building(['railroad.purple'], LEADVILLE, 'tovah')
        const after = hydrated(place(state, 'railroad.purple', LEADVILLE, 'tovah').after)
        expect(vpOf(after)).toEqual({ dana: 1, rhys: 1, ann: 0, tovah: 0 })
    })

    it('lists the payees in the placement’s record, in Mine Track order', () => {
        const run = place(building(['railroad.purple'], LEADVILLE), 'railroad.purple', LEADVILLE)
        expect(run.processed.map(metadataOf)[0]).toEqual({
            cost: 1,
            pointsLeft: BUILD_POINTS - 1,
            bigBonusPayees: ['dana', 'rhys'],
            takeoverOffered: false
        })
    })

    it('pays again when a second railroad enters the same district, in the same Build', () => {
        const state = building(['railroad.purple', 'railroad.red'], LEADVILLE)
        const first = hydrated(place(state, 'railroad.purple', LEADVILLE).after)
        const second = place(first, 'railroad.red', LEADVILLE)
        expect(metadataOf(second.processed[0])).toMatchObject({ bigBonusPayees: ['dana', 'rhys'] })
        expect(vpOf(hydrated(second.after))).toEqual({ dana: 2, rhys: 2, ann: 0, tovah: 0 })
    })

    it('pays nothing for a city or a plain hex', () => {
        const state = building(['railroad.purple'], PUEBLO)
        const city = place(state, 'railroad.purple', PUEBLO)
        expect(metadataOf(city.processed[0])).toMatchObject({ bigBonusPayees: [] })
        expect(vpOf(hydrated(city.after))).toEqual({ dana: 0, rhys: 0, ann: 0, tovah: 0 })
        const plain = board
            .adjacentHexIds(nextTo(PUEBLO))
            .find((hexId) => board.terrain(hexId) === 'normal' && !state.track[hexId])
        assertExists(plain, 'A plain hex lies next to the track')
        const normal = place(state, 'railroad.purple', plain)
        expect(metadataOf(normal.processed[0])).toMatchObject({ bigBonusPayees: [] })
    })

    it('pays nothing for a district no one has a mine of', () => {
        const silverton = board.districtHexId('silverton')
        const run = place(building(['railroad.purple'], silverton), 'railroad.purple', silverton)
        expect(metadataOf(run.processed[0])).toMatchObject({ bigBonusPayees: [] })
    })

    it('is taken back with the placement on Undo', () => {
        const run = place(building(['railroad.purple'], LEADVILLE), 'railroad.purple', LEADVILLE)
        expect(undoRun(run)).toEqual(run.before)
    })
})
