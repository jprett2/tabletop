import { describe, expect, it } from 'vitest'
import { GameEngine, assert, validateGameResult } from '@tabletop/common'
import { SpGameStateValidator, type SpGameState } from '../model/gameState.js'
import { createGame, MASTER_SEED } from '../testing/games.js'
import { SHARE_SELLING, TRACK_LAYING, playThrough } from '../testing/randomPlay.js'
import { SpRuntime } from './runtime.js'
import { MachineState } from './states.js'

const engine = new GameEngine(SpRuntime)

function rotations(playerIds: string[]): string[][] {
    return playerIds.map((_, offset) => [...playerIds.slice(offset), ...playerIds.slice(0, offset)])
}

// Seat order decides the player array, the turn manager, the start player and the first
// auction's bidding order; everything else must match an unassigned game with the same seed.
function orderIndependent(state: SpGameState) {
    const { players, turnManager, auction, activePlayerIds, startPlayerId, ...rest } = state
    return {
        ...rest,
        players: players.toSorted((a, b) => a.playerId.localeCompare(b.playerId)),
        auctionRailroad: auction?.railroadId,
        turnStarts: turnManager.series.map((turn) => turn.start),
        orderBound: [turnManager.turnOrder.length, activePlayerIds.length],
        startsWithSeatOne: startPlayerId === turnManager.turnOrder[0]
    }
}

describe.each([3, 4, 5])('Southern Pacific tournaments with %i players', (count) => {
    it('opens the first auction with seat one, in seat one’s turn, and bids in the assigned order', () => {
        const game = createGame(count)
        for (const order of rotations(game.players.map((player) => player.id))) {
            const state = engine.startGame(game, {
                masterSeed: MASTER_SEED,
                startingPositions: { playerIds: order }
            }).initialState
            expect(state.turnManager.turnOrder).toEqual(order)
            expect(state.startPlayerId).toBe(order[0])
            expect(state.machineState).toBe(MachineState.InitialAuction)
            expect(state.activePlayerIds).toEqual([order[0]])
            expect(state.turnManager.series.map((turn) => turn.playerId)).toEqual([order[0]])
            expect(state.auction?.bidding.auctioneerId).toBe(order[0])
            expect(
                state.auction?.bidding.participants.map((participant) => participant.playerId)
            ).toEqual(order)
        }
    })

    it('keeps ordinary seeded setup for every assigned order', () => {
        const game = createGame(count)
        const uninitialized = engine.generateUninitializedState(game, MASTER_SEED)
        const initialize = (playerIds?: string[]) =>
            SpRuntime.initializer
                .initializeGameState(
                    game,
                    structuredClone(uninitialized),
                    playerIds ? { playerIds } : undefined
                )
                .dehydrate()
        const normal = initialize()
        expect(initialize(normal.turnManager.turnOrder)).toEqual(normal)
        for (const order of rotations([...normal.turnManager.turnOrder].reverse())) {
            const assigned = initialize(order)
            expect(assigned.turnManager.turnOrder).toEqual(order)
            expect(orderIndependent(assigned)).toEqual(orderIndependent(normal))
            assert(SpGameStateValidator.Check(assigned), 'Setup must be canonical')
        }
    })

    it.each([
        { name: 'shares sold eagerly', style: SHARE_SELLING },
        { name: 'track laid eagerly', style: TRACK_LAYING }
    ])('scores every player from a finished assigned game ($name)', ({ style }) => {
        const order = createGame(count)
            .players.map((player) => player.id)
            .reverse()
        const { final } = playThrough(count, MASTER_SEED, count, style, order)
        assert(SpGameStateValidator.Check(final), 'The finished state must be canonical')
        expect(final.turnManager.turnOrder).toEqual(order)
        expect(final.machineState).toBe(MachineState.EndOfGame)
        expect(() => validateGameResult(final)).not.toThrow()
        const finalScores = SpRuntime.scoring.finalScores(final)
        expect(Object.keys(finalScores).toSorted()).toEqual(order.toSorted())
        const best = Math.max(...Object.values(finalScores))
        expect(final.winningPlayerIds).toHaveLength(1)
        expect(finalScores[final.winningPlayerIds[0]]).toBe(best)
    })
})
