import { Color } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import { CURRENT_IBERIAN_RAILWAYS_REVISION } from '../model/gameState.js'
import { createGameFor, engine, freshState, masterSeed, seatIds } from '../testing/fixtures.js'
import { MachineState } from './states.js'

function seedFor(index: number): string {
    return index.toString(16).padStart(32, '0')
}

describe('setup', () => {
    it.each([3, 4, 5])('sets up a %i-player game as the rules do', (playerCount) => {
        const state = freshState(playerCount)

        expect(state.players.map((player) => player.playerId).toSorted()).toEqual(
            seatIds(playerCount).toSorted()
        )
        expect(state.iberianRailwaysRevision).toBe(CURRENT_IBERIAN_RAILWAYS_REVISION)
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.roundManager.currentRound?.number).toBe(1)

        // The board is empty, the build limit on 3, every card open and nobody out.
        expect(state.track).toEqual([])
        expect(state.buildLimit).toBe(3)
        expect(state.builtThisTurn).toBe(false)
        expect(state.cards).toEqual({})
        expect(state.out).toEqual([])

        // Nobody has money; each locomotive is on Expand, one cube on the Income track.
        for (const player of state.players) {
            expect(player.cash).toBe(0)
            expect(player.loans).toBe(0)
            expect(player.income).toBe(0)
            expect(player.incomeMarkers).toBe(1)
            expect(player.lastAction).toBe(ActionSpace.Expand)
            expect(player.paidOffThisTurn).toBe(false)
            expect(state.supplyOf(player.playerId)).toBe(29)
        }
    })

    it('gives every seat a different colour, none of them a city, river, hills or Madrid colour (rules-interpretations.md, Setup)', () => {
        const colors = freshState(5).players.map((player) => player.color)
        expect(new Set(colors).size).toBe(5)
        expect(colors.toSorted()).toEqual(
            [Color.Orange, Color.Gray, Color.Pink, Color.Black, Color.Green].toSorted()
        )
    })

    it('starts with the first seat of the drawn order (rules-interpretations.md, Start player)', () => {
        const state = freshState(4)
        const [first] = state.turnManager.turnOrder
        expect(state.activePlayerIds).toEqual([first])
        expect(state.turnManager.currentTurn()?.playerId).toBe(first)
        expect(state.players.map((player) => player.playerId)).toEqual(state.turnManager.turnOrder)
    })

    it('draws the seat order from the seed', () => {
        const orders = new Set(
            Array.from({ length: 12 }, (_, index) =>
                freshState(4, { seed: seedFor(index) }).turnManager.turnOrder.join()
            )
        )
        expect(orders.size).toBeGreaterThan(1)
        expect(freshState(4).turnManager.turnOrder).toEqual(freshState(4).turnManager.turnOrder)
    })

    it('follows an assigned starting order, its first position starting', () => {
        const playerIds = ['ann', 'dana', 'tovah', 'rhys']
        const state = freshState(4, { startingPositions: { playerIds } })
        expect(state.turnManager.turnOrder).toEqual(playerIds)
        expect(state.activePlayerIds).toEqual(['ann'])
    })

    it.each([2, 6])('refuses a %i-player game', (playerCount) => {
        const playerIds = [...seatIds(5), 'sixth'].slice(0, playerCount)
        expect(() => engine.startGame(createGameFor(playerIds), masterSeed)).toThrow(
            'takes 3 to 5 players'
        )
    })
})
