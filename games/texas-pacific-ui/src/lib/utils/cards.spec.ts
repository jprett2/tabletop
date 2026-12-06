import { describe, expect, it } from 'vitest'
import { GameResult } from '@tabletop/common'
import {
    ALBUQUERQUE,
    RailroadId,
    addShare,
    dividendPerShare,
    railroadIncome,
    roundsPlayed,
    type HydratedTexasPacificGameState
} from '@tabletop/texas-pacific'
import { edited, hydrated, openedTable, seatId, startTable } from '$lib/testing/sessionHarness.js'
import { cardView, certificatesName } from './cards.js'
import { progressView } from './progress.js'

const nameOf = (playerId: string) => playerId.charAt(0).toUpperCase() + playerId.slice(1)

function state(change: (state: HydratedTexasPacificGameState) => void = () => {}) {
    return hydrated(edited(openedTable(), change))
}

describe('a railroad card', () => {
    it('reads the treasury, income, dividend a share and track left', () => {
        const board = state()
        const view = cardView(board, RailroadId.KATY)
        expect(view).toMatchObject({
            open: true,
            wentWest: false,
            treasury: board.railroad(RailroadId.KATY).treasury,
            income: railroadIncome(board, RailroadId.KATY),
            dividend: dividendPerShare(board, RailroadId.KATY),
            cubesLeft: 16,
            unsold: 3
        })
    })

    it('shows no dividend while no certificate is held', () => {
        const view = cardView(hydrated(startTable(4)), RailroadId.GHH)
        expect(view.dividend).toBeUndefined()
        expect(view.holders).toEqual([])
        expect(view.unsold).toBe(2)
    })

    it('lists the holders in seat order, each with their certificates', () => {
        const board = state((s) => {
            addShare(s.railroad(RailroadId.SP), seatId('Dana'))
            addShare(s.railroad(RailroadId.SP), seatId('Tovah'))
        })
        expect(cardView(board, RailroadId.SP).holders).toEqual([
            { playerId: seatId('Dana'), shares: 1 },
            { playerId: seatId('Tovah'), shares: 2 }
        ])
    })

    it('names the certificates line once: each holder, then what is left or all sold', () => {
        const board = state((s) => addShare(s.railroad(RailroadId.GHH), seatId('Rhys')))
        expect(certificatesName(cardView(board, RailroadId.GHH), nameOf)).toBe(
            'Certificates: Dana 1, Rhys 1, all sold'
        )
        expect(certificatesName(cardView(board, RailroadId.MP), nameOf)).toBe(
            'Certificates: Ann 1, 4 left'
        )
    })

    it('reads the T&P closed until it opens, and a railroad gone West with no track left', () => {
        const board = state((s) => {
            const katy = s.railroad(RailroadId.KATY)
            katy.track.push(ALBUQUERQUE)
            katy.wentWest = true
        })
        expect(cardView(board, RailroadId.TP)).toMatchObject({ open: false, income: 2 })
        const katy = cardView(board, RailroadId.KATY)
        expect(katy.wentWest).toBe(true)
        expect(katy.cubesLeft).toBe(0)
    })
})

describe('the progress line', () => {
    it('reads the round and the nearest other end as a figure', () => {
        expect(progressView(state()).line).toBe('Round 1 of 8 · 0 of 15 ranches taken')
        const sold = state((s) => {
            addShare(s.railroad(RailroadId.GHH), seatId('Rhys'))
            s.ranchesOnMap.splice(0, 2)
        })
        expect(progressView(sold).line).toBe('Round 1 of 8 · 1 of 4 railroads sold out')
        const taken = state((s) => s.ranchesOnMap.splice(0, 9))
        expect(progressView(taken).line).toBe('Round 1 of 8 · 9 of 15 ranches taken')
    })

    it('reads "last round" once an end is met', () => {
        const met = state((s) => s.ranchesOnMap.splice(0, 15))
        expect(progressView(met)).toEqual({
            line: 'Round 1 of 8 · last round',
            round: 1,
            over: false
        })
    })

    it('reads "Game over after round n" at the end', () => {
        const over = state((s) => {
            s.result = GameResult.Win
        })
        const played = roundsPlayed(over.rounds)
        expect(progressView(over)).toEqual({
            line: `Game over after round ${played}`,
            round: played,
            over: true
        })
    })
})
