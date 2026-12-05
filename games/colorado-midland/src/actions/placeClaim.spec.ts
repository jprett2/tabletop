import { ActionSource, assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { claimCount, claimName, districtsHeld, mineClaimName, totalClaims } from '../data/claims.js'
import type { DistrictId } from '../data/coloradoMap.js'
import { MINE_TRACK_LENGTH, PLAYER_COUNTS } from '../data/playerCounts.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import {
    freshState,
    hydrated,
    metadataOf,
    runAction,
    seatIds,
    stateAt,
    undoRun,
    validActions
} from '../testing/fixtures.js'
import { placedMine } from '../testing/placedMine.js'
import { HydratedPlaceClaim } from './placeClaim.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

function placeClaim(playerId: string, districtId: DistrictId) {
    return new HydratedPlaceClaim({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.PlaceClaim,
        playerId,
        districtId
    })
}

function run(state: HydratedColoradoMidlandGameState, playerId: string, districtId: DistrictId) {
    return runAction(state, { type: ActionType.PlaceClaim, playerId, districtId })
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

function firstHolding(state: HydratedColoradoMidlandGameState, playerId: string): DistrictId {
    const districtId = districtsHeld(state.getPlayerState(playerId).holdings)[0]
    assertExists(districtId, `${playerId} holds no claim`)
    return districtId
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

    it('moves one claim of the district from the Holding to the top empty position, with its owner', () => {
        const state = filling()
        const districtId = firstHolding(state, 'dana')
        const before = state.getPlayerState('dana').holdings
        const after = hydrated(run(state, 'dana', districtId).after)
        const holdings = after.getPlayerState('dana').holdings
        expect(after.mineTrack[0]).toMatchObject(placedMine(districtId, 'dana'))
        expect(after.mineTrack.slice(1).every((position) => position === null)).toBe(true)
        expect(claimCount(holdings, districtId)).toBe(claimCount(before, districtId) - 1)
        expect(totalClaims(holdings)).toBe(totalClaims(before) - 1)
    })

    it('gives each placed claim an id of its own from the public stream, the same each time from the same position (rules-interpretations: A mine named by its id)', () => {
        const state = filling()
        const first = hydrated(run(state, 'dana', firstHolding(state, 'dana')).after)
        const again = hydrated(run(state, 'dana', firstHolding(state, 'dana')).after)
        const second = hydrated(run(first, 'rhys', firstHolding(first, 'rhys')).after)
        const [danasMine, rhyssMine] = second.mineTrack
        assertExists(danasMine, 'Dana placed first')
        assertExists(rhyssMine, 'Rhys placed second')
        expect(danasMine.mineId).not.toBe(rhyssMine.mineId)
        expect(first.mineTrack[0]?.mineId).toBe(danasMine.mineId)
        expect(again.mineTrack[0]?.mineId).toBe(danasMine.mineId)
        expect(first.prng.invocations).toBeGreaterThan(state.prng.invocations)
    })

    it('gives two mines of one district different claim names, the first and second of its cards (claim names)', () => {
        const state = filling()
        state.getPlayerState('dana').holdings = { leadville: 2, aspen: 1 }
        state.getPlayerState('rhys').holdings = { leadville: 1, aspen: 1 }
        const first = hydrated(run(state, 'dana', 'leadville').after)
        const second = hydrated(run(first, 'rhys', 'leadville').after)
        const [danasMine, rhyssMine] = second.mineTrack
        assertExists(danasMine, 'Dana placed first')
        assertExists(rhyssMine, 'Rhys placed second')
        expect([danasMine.claimNumber, rhyssMine.claimNumber]).toEqual([1, 2])
        expect(mineClaimName(danasMine)).toBe(claimName('leadville', 1))
        expect(mineClaimName(rhyssMine)).toBe(claimName('leadville', 2))
        expect(mineClaimName(danasMine)).not.toBe(mineClaimName(rhyssMine))
    })

    it('records the position the claim went to, counted from the top, and which of its district’s cards it is', () => {
        const state = filling()
        state.getPlayerState('dana').holdings = { leadville: 2, aspen: 1 }
        state.getPlayerState('rhys').holdings = { leadville: 1, aspen: 1 }
        const first = run(state, 'dana', 'leadville')
        const second = run(hydrated(first.after), 'rhys', 'leadville')
        expect(first.processed.map(metadataOf)).toEqual([{ round: 1, position: 0, claimNumber: 1 }])
        expect(second.processed.map(metadataOf)).toEqual([
            { round: 1, position: 1, claimNumber: 2 }
        ])
    })

    it('refuses a district the player holds no claim of, whoever else holds one', () => {
        const state = filling()
        state.getPlayerState('dana').holdings = { leadville: 2 }
        state.getPlayerState('rhys').holdings = { aspen: 3 }
        expect(placeClaim('dana', 'aspen').verdict(state)).toEqual({
            legal: false,
            reason: 'district-not-in-holdings'
        })
        expect(() => run(state, 'dana', 'aspen')).toThrow(/not valid/)
        state.getPlayerState('dana').holdings = { leadville: 2, aspen: 0 }
        expect(placeClaim('dana', 'aspen').verdict(state)).toEqual({
            legal: false,
            reason: 'district-not-in-holdings'
        })
        expect(placeClaim('dana', 'leadville').verdict(state)).toEqual({ legal: true })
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
