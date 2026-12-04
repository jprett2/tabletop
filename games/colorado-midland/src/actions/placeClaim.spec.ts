import { ActionSource, assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import type { ClaimId } from '../data/claims.js'
import { MINE_TRACK_LENGTH, PLAYER_COUNTS } from '../data/playerCounts.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import {
    freshState,
    hydrated,
    metadataOf,
    mine,
    runAction,
    seatIds,
    stateAt,
    undoRun,
    validActions
} from '../testing/fixtures.js'
import { HydratedPlaceClaim } from './placeClaim.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

function placeClaim(playerId: string, claimId: ClaimId) {
    return new HydratedPlaceClaim({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.PlaceClaim,
        playerId,
        claimId
    })
}

function run(state: HydratedColoradoMidlandGameState, playerId: string, claimId: ClaimId) {
    return runAction(state, { type: ActionType.PlaceClaim, playerId, claimId })
}

function filling(playerCount = 4): HydratedColoradoMidlandGameState {
    const state = freshState(playerCount)
    return hydrated(
        runAction(state, {
            type: ActionType.ChooseFirstRailroad,
            playerId: 'dana',
            railroadId: 'railroad.purple'
        }).after
    )
}

function turnPlayer(state: HydratedColoradoMidlandGameState): string {
    const playerId = state.turnManager.currentTurn()?.playerId
    assertExists(playerId, 'No turn is open')
    return playerId
}

function firstHolding(state: HydratedColoradoMidlandGameState, playerId: string): ClaimId {
    const claimId = state.getPlayerState(playerId).holdings[0]
    assertExists(claimId, `${playerId} holds no claim`)
    return claimId
}

describe('filling the Mine Track (Setup)', () => {
    it('lets the player whose turn it is place a claim, and no one else', () => {
        const state = filling()
        expect(validActions(state, 'dana')).toEqual([ActionType.PlaceClaim])
        expect(validActions(state, 'rhys')).toEqual([])
        expect(() => run(state, 'rhys', firstHolding(state, 'rhys'))).toThrow(
            /not an active player/
        )
    })

    it('moves the claim from the Holding to the top empty position, with its owner', () => {
        const state = filling()
        const claimId = firstHolding(state, 'dana')
        const after = hydrated(run(state, 'dana', claimId).after)
        expect(after.mineTrack[0]).toEqual(mine(claimId, 'dana'))
        expect(after.mineTrack.slice(1).every((position) => position === null)).toBe(true)
        expect(after.getPlayerState('dana').holdings).not.toContain(claimId)
        expect(after.getPlayerState('dana').holdings).toHaveLength(
            state.getPlayerState('dana').holdings.length - 1
        )
    })

    it('records the position the claim went to, counted from the top', () => {
        const state = filling()
        const first = run(state, 'dana', firstHolding(state, 'dana'))
        const next = hydrated(first.after)
        const second = run(next, 'rhys', firstHolding(next, 'rhys'))
        expect(first.processed.map(metadataOf)).toEqual([{ position: 0 }])
        expect(second.processed.map(metadataOf)).toEqual([{ position: 1 }])
    })

    it('refuses a claim not in the player’s Holdings', () => {
        const state = filling()
        const othersClaim = firstHolding(state, 'rhys')
        expect(placeClaim('dana', othersClaim).verdict(state)).toEqual({
            legal: false,
            reason: 'claim-not-in-holdings'
        })
        expect(() => run(state, 'dana', othersClaim)).toThrow(/not valid/)
        const setAside = state.setAside[0]
        expect(placeClaim('dana', setAside).verdict(state)).toEqual({
            legal: false,
            reason: 'claim-not-in-holdings'
        })
    })

    it('refuses a claim out of turn, or once the track is full', () => {
        const state = filling()
        expect(placeClaim('rhys', firstHolding(state, 'rhys')).verdict(state)).toEqual({
            legal: false,
            reason: 'not-your-turn'
        })
        const full = stateAt({ machineState: MachineState.FillingMineTrack })
        expect(placeClaim('dana', firstHolding(full, 'dana')).verdict(full)).toEqual({
            legal: false,
            reason: 'mine-track-full'
        })
    })

    it.each(PLAYER_COUNTS)(
        'fills all %i players’ positions one claim per pass, in seat order from the First Player, then opens the round',
        (playerCount) => {
            let state = filling(playerCount)
            const seats = seatIds(playerCount)
            const length = MINE_TRACK_LENGTH[playerCount]
            for (let placed = 0; placed < length; placed++) {
                const playerId = turnPlayer(state)
                expect(playerId).toBe(seats[placed % playerCount])
                expect(state.machineState).toBe(MachineState.FillingMineTrack)
                state = hydrated(run(state, playerId, firstHolding(state, playerId)).after)
            }
            expect(state.mineTrack.map((position) => position?.playerId)).toEqual(
                Array.from({ length }, (_, index) => seats[index % playerCount])
            )
            expect(state.machineState).toBe(MachineState.ChoosingAction)
            expect(turnPlayer(state)).toBe('dana')
        }
    )

    it('can be undone', () => {
        const state = filling()
        const placement = run(state, 'dana', firstHolding(state, 'dana'))
        expect(undoRun(placement)).toEqual(placement.before)
    })
})
