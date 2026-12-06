import { describe, expect, it } from 'vitest'
import {
    RANCH_INCOME,
    RailroadId,
    dividendPerShare,
    type HydratedTexasPacificGameState
} from '@tabletop/texas-pacific'
import {
    edited,
    holdings,
    hydrated,
    openedTable,
    seatId,
    startTable
} from '$lib/testing/sessionHarness.js'
import { playerView, seatOrderFrom } from './players.js'

const dana = seatId('Dana')
const rhys = seatId('Rhys')
const ann = seatId('Ann')
const tovah = seatId('Tovah')

function state(change: (state: HydratedTexasPacificGameState) => void = () => {}) {
    return hydrated(edited(openedTable(), change))
}

describe('a player card', () => {
    it('reads the cash, every railroad held with its certificates and what they pay now', () => {
        const board = state((state) => {
            state.railroad(RailroadId.KATY).shares = holdings(dana, rhys)
            state.railroad(RailroadId.SP).shares = holdings(dana, dana, tovah)
        })
        const view = playerView(board, dana)
        expect(view.cash).toBe(board.getPlayerState(dana).cash)
        expect(view.lines).toEqual([
            {
                railroadId: RailroadId.GHH,
                shares: 1,
                amount: dividendPerShare(board, RailroadId.GHH)
            },
            {
                railroadId: RailroadId.KATY,
                shares: 1,
                amount: dividendPerShare(board, RailroadId.KATY)
            },
            {
                railroadId: RailroadId.SP,
                shares: 2,
                amount: 2 * dividendPerShare(board, RailroadId.SP)
            }
        ])
    })

    it('lists the railroads in the table’s order and leaves out those not held', () => {
        const view = playerView(state(), ann)
        expect(view.lines.map((line) => line.railroadId)).toEqual([RailroadId.MP])
    })

    it('reads the Ranch markers held and what they pay, and none for a player without one', () => {
        const board = state((state) => {
            state.getPlayerState(rhys).ranches = 2
        })
        expect(playerView(board, rhys)).toMatchObject({
            ranches: 2,
            ranchIncome: 2 * RANCH_INCOME
        })
        expect(playerView(board, ann)).toMatchObject({ ranches: 0, ranchIncome: 0 })
    })

    it('sums the next dividend from every line and the Ranch markers', () => {
        const board = state((state) => {
            state.railroad(RailroadId.SP).shares = holdings(rhys, rhys, tovah)
            state.getPlayerState(rhys).ranches = 3
        })
        const view = playerView(board, rhys)
        const lines = view.lines.reduce((sum, line) => sum + line.amount, 0)
        expect(lines).toBeGreaterThan(0)
        expect(view.nextDividend).toBe(lines + 3 * RANCH_INCOME)
    })

    it('keeps a railroad gone West in the lines, as General Dividends still pay it', () => {
        const board = state((state) => {
            state.railroad(RailroadId.KATY).wentWest = true
        })
        expect(playerView(board, rhys).lines.map((line) => line.railroadId)).toEqual([
            RailroadId.KATY
        ])
    })

    it('marks the seat to act, the bidder during an auction', () => {
        const auction = hydrated(startTable(4))
        const [bidder] = auction.activePlayerIds
        expect(playerView(auction, bidder ?? '').acting).toBe(true)
        expect(
            auction.seatOrder.filter((playerId) => playerView(auction, playerId).acting)
        ).toEqual([bidder])
    })

    it('reads holdings and cash with no player acting once the game is over', () => {
        const board = state((state) => {
            state.activePlayerIds = []
        })
        expect(board.seatOrder.some((playerId) => playerView(board, playerId).acting)).toBe(false)
    })
})

describe('the order of the player cards', () => {
    const turnOrder = [dana, rhys, ann, tovah]

    it('starts from the viewer’s own seat and follows the turn order round', () => {
        expect(seatOrderFrom(turnOrder, ann, false)).toEqual([ann, tovah, dana, rhys])
    })

    it('keeps the turn order at a hotseat table and for a viewer with no seat', () => {
        expect(seatOrderFrom(turnOrder, ann, true)).toEqual(turnOrder)
        expect(seatOrderFrom(turnOrder, undefined, false)).toEqual(turnOrder)
    })
})
