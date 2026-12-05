import { ActionSource, assertExists, type GameAction } from '@tabletop/common'
import { Compile } from 'typebox/compile'
import { describe, expect, it, vi } from 'vitest'
import { claimCount, districtsHeld, type ClaimCounts } from '../data/claims.js'
import type { DistrictId } from '../data/coloradoMap.js'
import type { PlayerCount } from '../data/playerCounts.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState, MineOnTrack } from '../model/gameState.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    hydrated,
    metadataOf,
    mine,
    runAction,
    seatIds,
    stateAt,
    undoRun,
    validActions,
    type ActionRun
} from '../testing/fixtures.js'
import { placedMine } from '../testing/placedMine.js'
import { ClosedMine } from './closeMines.js'

const ClosedMineValidator = Compile(ClosedMine)

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const LEADVILLE = FIXTURE_BOARD.districtHexId('leadville')

// A full track, owners round the table in seat order; Leadville mines (a railroad in the district)
// at the listed positions, counted from 1 as the board numbers them, score, and Silverton mines
// (no railroad) elsewhere do not.
function trackScoring(playerCount: PlayerCount, scoredPositions: number[]): MineOnTrack[] {
    const seats = seatIds(playerCount)
    return Array.from({ length: 3 * playerCount }, (_, index) =>
        mine(
            scoredPositions.includes(index + 1) ? 'leadville' : 'silverton',
            seats[index % playerCount]
        )
    )
}

// Two districts each, so every refill is the player's choice.
const CHOOSING: ClaimCounts = { aspen: 2, creede: 2 }

// The round's last player takes their action (a Build that ends at once: no railroad is started),
// and the round's end runs.
function lastActionOfRound(
    playerCount: PlayerCount,
    scoredPositions: number[],
    holdings: Record<string, ClaimCounts> = {}
): ActionRun {
    const seats = seatIds(playerCount)
    const last = seats.at(-1)
    assertExists(last, 'A game needs players')
    const state = stateAt({
        playerCount,
        turnPlayerId: last,
        track: { [LEADVILLE]: ['railroad.purple'] },
        mineTrack: trackScoring(playerCount, scoredPositions),
        holdings: Object.fromEntries(
            seats.map((playerId) => [playerId, holdings[playerId] ?? CHOOSING])
        )
    })
    // No railroad is started, so nothing fits the last Build and its builder finishes it: the
    // round's last action.
    const opened = hydrated(runAction(state, { type: ActionType.Build, playerId: last }).after)
    return runAction(opened, { type: ActionType.FinishBuild, playerId: last })
}

function closeMinesOf(run: ActionRun): GameAction {
    const action = run.processed.find((processed) => processed.type === ActionType.CloseMines)
    assertExists(action, 'No mines closed')
    return action
}

// The player whose refill turn is open, while the refills last.
function refillTurn(state: HydratedColoradoMidlandGameState): string | undefined {
    return state.machineState === MachineState.ReplacingMines
        ? state.turnManager.currentTurn()?.playerId
        : undefined
}

function place(state: HydratedColoradoMidlandGameState, playerId: string, districtId: DistrictId) {
    return runAction(state, { type: ActionType.PlaceClaim, playerId, districtId })
}

// Every refill in Replacement Order, each player placing the first district they hold.
function refillAll(run: ActionRun): HydratedColoradoMidlandGameState {
    let state = hydrated(run.after)
    for (let playerId = refillTurn(state); playerId !== undefined; playerId = refillTurn(state)) {
        const [districtId] = districtsHeld(state.getPlayerState(playerId).holdings)
        assertExists(districtId, `${playerId} holds no claim`)
        state = hydrated(place(state, playerId, districtId).after)
    }
    return state
}

function minesPerPlayer(state: HydratedColoradoMidlandGameState): Record<string, number> {
    return Object.fromEntries(
        state.players.map((player) => [
            player.playerId,
            state.mineTrack.filter((position) => position?.playerId === player.playerId).length
        ])
    )
}

describe('closing mines (Close Mines; rules-interpretations: Closing)', () => {
    it('runs after the scoring, closing as many mines as players', () => {
        const run = lastActionOfRound(4, [4, 6, 7])
        expect(run.processed.map((action) => action.type)).toEqual([
            ActionType.FinishBuild,
            ActionType.ScoreMines,
            ActionType.CloseMines
        ])
        expect(hydrated(run.after).machineState).toBe(MachineState.ReplacingMines)
    })

    it('closes positions 1 to 5 with 5 players when nothing scored (the rulebook’s first example)', () => {
        const run = lastActionOfRound(5, [])
        const metadata = metadataOf(closeMinesOf(run))
        expect(metadata).toMatchObject({ round: 1 })
        expect(metadata).toMatchObject({
            closed: [0, 1, 2, 3, 4].map((position) => ({ position })),
            replacementOrder: [
                { playerId: 'dana', position: 10 },
                { playerId: 'rhys', position: 11 },
                { playerId: 'ann', position: 12 },
                { playerId: 'tovah', position: 13 },
                { playerId: 'imre', position: 14 }
            ]
        })
        const after = refillAll(run)
        const before = hydrated(run.before).mineTrack
        expect(after.mineTrack).toMatchObject([
            ...before.slice(5),
            ...seatIds(5).map((playerId) => placedMine('creede', playerId))
        ])
        expect(minesPerPlayer(after)).toEqual({ dana: 3, rhys: 3, ann: 3, tovah: 3, imre: 3 })
    })

    it('records each closed mine under its own id and card, fields the record declares', () => {
        const run = lastActionOfRound(4, [4, 6, 7])
        const before = hydrated(run.before).mineTrack
        const closedMines = [3, 5, 6, 0].map((position) => before[position])
        expect(closedMines.every((mine) => mine !== null && mine !== undefined)).toBe(true)
        expect(metadataOf(closeMinesOf(run))).toMatchObject({
            closed: closedMines.map((mine) => ({
                mineId: mine?.mineId,
                claimNumber: mine?.claimNumber
            }))
        })
        const unnamed = { position: 0, playerId: 'dana', districtId: 'silverton', scored: false }
        expect(ClosedMineValidator.Check(unnamed)).toBe(false)
        expect(ClosedMineValidator.Check({ ...unnamed, mineId: 'mine-1' })).toBe(false)
        expect(ClosedMineValidator.Check({ ...unnamed, mineId: 'mine-1', claimNumber: 1 })).toBe(
            true
        )
    })

    it('closes scoring 4, 6 and 7, then unscoring 1, with 4 players (the rulebook’s second example)', () => {
        const run = lastActionOfRound(4, [4, 6, 7])
        expect(metadataOf(closeMinesOf(run))).toMatchObject({
            closed: [
                { position: 3, playerId: 'tovah', districtId: 'leadville', scored: true },
                { position: 5, playerId: 'rhys', districtId: 'leadville', scored: true },
                { position: 6, playerId: 'ann', districtId: 'leadville', scored: true },
                { position: 0, playerId: 'dana', districtId: 'silverton', scored: false }
            ],
            replacementOrder: [
                { playerId: 'tovah', position: 8 },
                { playerId: 'rhys', position: 9 },
                { playerId: 'ann', position: 10 },
                { playerId: 'dana', position: 11 }
            ]
        })
        const closed = hydrated(run.after)
        expect(closed.discards).toEqual({ leadville: 3, silverton: 1 })
        const after = refillAll(run)
        expect(after.mineTrack.slice(8)).toMatchObject([
            placedMine('creede', 'tovah'),
            placedMine('creede', 'rhys'),
            placedMine('creede', 'ann'),
            placedMine('creede', 'dana')
        ])
        expect(minesPerPlayer(after)).toEqual({ dana: 3, rhys: 3, ann: 3, tovah: 3 })
    })

    it('closes scoring 2, 3 and 5 only, with 3 players (the rulebook’s third example)', () => {
        const run = lastActionOfRound(3, [2, 3, 5, 6, 7, 8])
        expect(metadataOf(closeMinesOf(run))).toMatchObject({
            closed: [1, 2, 4].map((position) => ({ position })),
            replacementOrder: [
                { playerId: 'rhys', position: 6 },
                { playerId: 'ann', position: 7 },
                { playerId: 'rhys', position: 8 }
            ]
        })
        const after = refillAll(run)
        const before = hydrated(run.before).mineTrack
        // The remaining mines move up under their own ids, their scoring marks gone with the round.
        expect(after.mineTrack.slice(0, 6)).toEqual(
            [0, 3, 5, 6, 7, 8].map((index) => before[index])
        )
        expect(minesPerPlayer(after)).toEqual({ dana: 3, rhys: 3, ann: 3 })
    })

    it('discards the closed claims and slides the remaining mines up', () => {
        const run = lastActionOfRound(3, [2, 3, 5, 6, 7, 8])
        const closed = hydrated(run.after)
        expect(closed.discards).toEqual({ leadville: 3 })
        expect(closed.mineTrack.slice(6)).toEqual([null, null, null])
        expect(closed.mineTrack.every((position) => position?.scored !== true)).toBe(true)
    })
})

describe('refilling the track (Close Mines; rules-interpretations: Refilling)', () => {
    it('gives a player with two closures two refills, in their two turns of the Replacement Order', () => {
        const run = lastActionOfRound(3, [2, 3, 5, 6, 7, 8])
        let state = hydrated(run.after)
        expect(refillTurn(state)).toBe('rhys')
        expect(validActions(state, 'rhys')).toEqual([ActionType.PlaceClaim])
        expect(validActions(state, 'ann')).toEqual([])
        state = hydrated(place(state, 'rhys', 'creede').after)
        expect(refillTurn(state)).toBe('ann')
        state = hydrated(place(state, 'ann', 'aspen').after)
        expect(refillTurn(state)).toBe('rhys')
        state = hydrated(place(state, 'rhys', 'aspen').after)
        expect(refillTurn(state)).toBeUndefined()
        expect(state.mineTrack.slice(6)).toMatchObject([
            placedMine('creede', 'rhys'),
            placedMine('aspen', 'ann'),
            placedMine('aspen', 'rhys')
        ])
    })

    it('records the round, the position each refill went to and which card it is', () => {
        const run = lastActionOfRound(3, [2, 3, 5, 6, 7, 8])
        const before = hydrated(run.after)
        const creedes =
            before.mineTrack.filter((mine) => mine?.districtId === 'creede').length +
            (before.discards.creede ?? 0)
        const refill = place(before, 'rhys', 'creede')
        expect(refill.processed.map(metadataOf)).toEqual([
            { round: 1, position: 6, claimNumber: creedes + 1 }
        ])
    })

    it('runs the refill turns through the turn manager, leaving the turn order as it was', () => {
        const run = lastActionOfRound(3, [2, 3, 5, 6, 7, 8])
        const closed = hydrated(run.after)
        const after = refillAll(run)
        expect(closed.turnManager.turnOrder).toEqual(hydrated(run.before).turnManager.turnOrder)
        const refillTurns = after.turnManager.series.filter(
            (turn) => turn.start >= closed.actionCount && turn.end !== undefined
        )
        expect(refillTurns.map((turn) => turn.playerId)).toEqual(['rhys', 'ann', 'rhys'])
    })

    it('refuses a district the refilling player holds none of, and a player not refilling', () => {
        const state = hydrated(lastActionOfRound(3, [2, 3, 5, 6, 7, 8]).after)
        expect(() => place(state, 'rhys', 'leadville')).toThrow(/not valid/)
        expect(() => place(state, 'ann', 'aspen')).toThrow(/not an active player/)
    })

    it('skips a player with empty Holdings, leaving their position empty', () => {
        const run = lastActionOfRound(3, [2, 3, 5, 6, 7, 8], { ann: {} })
        let state = hydrated(run.after)
        state = hydrated(place(state, 'rhys', 'creede').after)
        expect(refillTurn(state)).toBe('rhys')
        state = hydrated(place(state, 'rhys', 'aspen').after)
        expect(refillTurn(state)).toBeUndefined()
        expect(state.mineTrack.slice(6)).toMatchObject([
            placedMine('creede', 'rhys'),
            null,
            placedMine('aspen', 'rhys')
        ])
    })

    it('places by itself for a player left with claims of a single district', () => {
        const run = lastActionOfRound(3, [2, 3, 5, 6, 7, 8], { rhys: { creede: 2 } })
        const autoPlaced = run.processed.at(-1)
        expect(autoPlaced?.type).toBe(ActionType.PlaceClaim)
        expect(autoPlaced?.source).toBe(ActionSource.System)
        let state = hydrated(run.after)
        expect(state.mineTrack[6]).toMatchObject(placedMine('creede', 'rhys'))
        expect(refillTurn(state)).toBe('ann')
        const annPlaces = place(state, 'ann', 'aspen')
        expect(
            annPlaces.processed.slice(0, 2).map((action) => [action.type, action.source])
        ).toEqual([
            [ActionType.PlaceClaim, ActionSource.User],
            [ActionType.PlaceClaim, ActionSource.System]
        ])
        state = hydrated(annPlaces.after)
        expect(state.mineTrack.slice(6)).toMatchObject([
            placedMine('creede', 'rhys'),
            placedMine('aspen', 'ann'),
            placedMine('creede', 'rhys')
        ])
        expect(claimCount(state.getPlayerState('rhys').holdings, 'creede')).toBe(0)
    })

    it('can be undone, a refill at a time', () => {
        const state = hydrated(lastActionOfRound(3, [2, 3, 5, 6, 7, 8]).after)
        const refill = place(state, 'rhys', 'creede')
        expect(undoRun(refill)).toEqual(refill.before)
    })
})
