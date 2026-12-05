import { describe, expect, it } from 'vitest'
import {
    MachineState,
    RAILROAD_COLOURS,
    coloursOnTheMap,
    cubesLeft,
    latestTurnNumber
} from '@tabletop/gulf-mobile-ohio'
import { tableWhere } from '$lib/testing/scriptedPlay.js'
import { hydrated, startTable, useLargeBoard } from '$lib/testing/sessionHarness.js'
import { playerCards, statusView } from './tableStatus.js'

useLargeBoard()

describe('the status block', () => {
    it('reads the turn and the colours on the map while the game goes on', () => {
        const start = hydrated(startTable())
        expect(statusView(start).progress).toBe('Turn 1 · colours on the map 0 of 6')
        const later = hydrated(
            tableWhere((table) => coloursOnTheMap(table.state).length >= 2, { seeds: 5 })
        )
        expect(statusView(later).progress).toBe(
            `Turn ${latestTurnNumber(later)} · colours on the map ${coloursOnTheMap(later).length} of 6`
        )
    })

    it('reads "final" once the game is over, with no seat ringed', () => {
        const ended = hydrated(
            tableWhere((table) => table.state.machineState === MachineState.Ended)
        )
        const view = statusView(ended, { actingPlayerId: ended.players[0].playerId })
        expect(view.progress).toBe(`Turn ${latestTurnNumber(ended)} · final`)
        expect(view.actingId).toBeUndefined()
    })

    it('lists the seats in turn order and rings the seat to act', () => {
        const state = hydrated(startTable(5))
        const view = statusView(state, { actingPlayerId: 'ann' })
        expect(view.seatIds).toEqual(state.turnManager.turnOrder)
        expect(view.seatIds).toEqual(['dana', 'rhys', 'ann', 'tovah', 'imre'])
        expect(view.actingId).toBe('ann')
    })

    it('shows the Common Share Sale marker where it stands', () => {
        expect(statusView(hydrated(startTable())).saleMarker).toBe(0)
        const moved = hydrated(tableWhere((table) => table.state.saleMarker === 1))
        expect(statusView(moved).saleMarker).toBe(1)
    })

    it('counts each colour’s cubes left in the colours’ order, and edges the tied colours', () => {
        const state = hydrated(tableWhere((table) => coloursOnTheMap(table.state).length >= 2))
        const view = statusView(state, { tiedColours: ['green', 'red'] })
        expect(view.cubesLeft).toEqual(
            RAILROAD_COLOURS.map((colour) => ({
                colour,
                left: cubesLeft(state, colour),
                tied: colour === 'green' || colour === 'red'
            }))
        )
        expect(statusView(state).cubesLeft.some((row) => row.tied)).toBe(false)
    })
})

describe('the players’ cards', () => {
    it('gives each player, in turn order, their VP, cash and the shares they hold by railroad', () => {
        const state = hydrated(
            tableWhere((table) =>
                Object.values(table.state.shares).some(
                    (shares) => shares?.commonHolderId !== undefined
                )
            )
        )
        const cards = playerCards(state, 'rhys')
        expect(cards.map((card) => card.playerId)).toEqual(state.turnManager.turnOrder)
        const order = state.board.railroads.map((railroad) => railroad.id)
        for (const card of cards) {
            const player = state.getPlayerState(card.playerId)
            expect(card.vp).toBe(player.vp)
            expect(card.cash).toBe(player.cash)
            expect(card.charterIds).toEqual(
                order.filter((id) => state.shares[id]?.charterHolderId === card.playerId)
            )
            expect(card.commonIds).toEqual(
                order.filter((id) => state.shares[id]?.commonHolderId === card.playerId)
            )
            expect(card.acting).toBe(card.playerId === 'rhys')
        }
        expect(cards.some((card) => card.commonIds.length > 0)).toBe(true)
    })

    it('marks no player to act once the game is over', () => {
        const state = hydrated(startTable(5))
        expect(
            playerCards(state, 'rhys')
                .filter((card) => card.acting)
                .map((card) => card.playerId)
        ).toEqual(['rhys'])
        const ended = hydrated(
            tableWhere((table) => table.state.machineState === MachineState.Ended)
        )
        const cards = playerCards(ended, ended.players[0].playerId)
        expect(cards.map((card) => card.acting)).toEqual(cards.map(() => false))
    })
})
