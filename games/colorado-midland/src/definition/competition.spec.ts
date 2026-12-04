import { describe, expect, it } from 'vitest'
import { PLAYER_COUNTS } from '../data/playerCounts.js'
import { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { createGame, engine, masterSeed, seatIds } from '../testing/fixtures.js'
import { ColoradoMidlandRuntime } from './runtime.js'

function rotations(playerIds: readonly string[]): string[][] {
    return playerIds.map((_, offset) => [...playerIds.slice(offset), ...playerIds.slice(0, offset)])
}

function started(playerCount: number, playerIds?: string[]): HydratedColoradoMidlandGameState {
    const { initialState } = engine.startGame(createGame(playerCount), {
        masterSeed,
        ...(playerIds === undefined ? {} : { startingPositions: { playerIds } })
    })
    return new HydratedColoradoMidlandGameState(initialState)
}

function colours(state: HydratedColoradoMidlandGameState): Record<string, string> {
    return Object.fromEntries(state.players.map((player) => [player.playerId, player.color]))
}

function shares(state: HydratedColoradoMidlandGameState): string[] {
    return state.players.map((player) => JSON.stringify(player.holdings)).toSorted()
}

describe('tournament capabilities (assigned starting positions and results)', () => {
    it('declares assigned starting positions and final scores', () => {
        expect(ColoradoMidlandRuntime.initializer.supportsStartingPositions).toBe(true)
        expect(ColoradoMidlandRuntime.scoring).toBeDefined()
    })

    it.each(PLAYER_COUNTS)(
        'makes position zero the First Player, who acts first, for every rotation of %i seats',
        (playerCount) => {
            for (const playerIds of rotations(seatIds(playerCount))) {
                const state = started(playerCount, playerIds)
                expect(state.turnManager.turnOrder).toEqual(playerIds)
                expect(state.turnManager.currentTurn()?.playerId).toBe(playerIds[0])
                expect(state.activePlayerIds).toEqual([playerIds[0]])
            }
        }
    )

    it.each(PLAYER_COUNTS)(
        'leaves the colours, the shares dealt and the set-aside claims as an unassigned game draws them (%i seats)',
        (playerCount) => {
            const drawn = started(playerCount)
            for (const playerIds of rotations(seatIds(playerCount))) {
                const assigned = started(playerCount, playerIds)
                expect(colours(assigned)).toEqual(colours(drawn))
                expect(shares(assigned)).toEqual(shares(drawn))
                expect(assigned.setAside).toEqual(drawn.setAside)
            }
        }
    )
})
