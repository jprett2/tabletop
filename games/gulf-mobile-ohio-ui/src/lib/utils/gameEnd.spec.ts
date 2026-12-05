import { describe, expect, it } from 'vitest'
import { MachineState, isEndGame } from '@tabletop/gulf-mobile-ohio'
import { tableWhere } from '$lib/testing/scriptedPlay.js'
import { useLargeBoard } from '$lib/testing/sessionHarness.js'
import { endPanelOf, endRanking } from './gameEnd.js'

useLargeBoard()

describe('the end panel’s ranking', () => {
    it('ranks every player by VP, highest first, ties sharing a place and keeping turn order', () => {
        const ranking = endRanking(
            [
                { playerId: 'dana', vp: 20 },
                { playerId: 'rhys', vp: 21 },
                { playerId: 'ann', vp: 22 },
                { playerId: 'tovah', vp: 23 }
            ],
            ['tovah']
        )
        expect(ranking).toEqual([
            { playerId: 'tovah', vp: 23, place: 1, winner: true },
            { playerId: 'ann', vp: 22, place: 2, winner: false },
            { playerId: 'rhys', vp: 21, place: 3, winner: false },
            { playerId: 'dana', vp: 20, place: 4, winner: false }
        ])
    })

    it('outlines every winner of a shared win, both in first place', () => {
        const ranking = endRanking(
            [
                { playerId: 'dana', vp: 18 },
                { playerId: 'rhys', vp: 21 },
                { playerId: 'ann', vp: 9 },
                { playerId: 'tovah', vp: 21 },
                { playerId: 'imre', vp: 9 }
            ],
            ['rhys', 'tovah']
        )
        expect(ranking.map((row) => [row.playerId, row.place, row.winner])).toEqual([
            ['rhys', 1, true],
            ['tovah', 1, true],
            ['dana', 3, false],
            ['ann', 4, false],
            ['imre', 4, false]
        ])
    })

    it('ranks a finished game from its end’s record, its winners those the game names', () => {
        const table = tableWhere((played) => played.state.machineState === MachineState.Ended)
        const end = table.actions.findLast(isEndGame)
        if (!end?.metadata) throw new Error('The game recorded its end')
        const ranking = endRanking(end.metadata.vp, end.metadata.winningPlayerIds)
        expect(ranking.map((row) => row.playerId).sort()).toEqual(
            table.state.players.map((player) => player.playerId).sort()
        )
        expect(ranking.filter((row) => row.winner).map((row) => row.playerId)).toEqual(
            table.state.winningPlayerIds
        )
        for (const row of ranking) {
            expect(row.vp).toBe(
                table.state.players.find((player) => player.playerId === row.playerId)?.vp
            )
        }
    })
})

describe('what the end panel shows', () => {
    const end = {
        winnerIds: ['tovah'],
        turn: 31,
        ranking: endRanking(
            [
                { playerId: 'dana', vp: 20 },
                { playerId: 'tovah', vp: 23 }
            ],
            ['tovah']
        )
    }

    it('shows the platform’s called ending only for a game its players called', () => {
        expect(endPanelOf({ called: true, end, winnerIds: ['tovah'] })).toEqual({ kind: 'called' })
        expect(endPanelOf({ called: true, end: undefined, winnerIds: [] })).toEqual({
            kind: 'called'
        })
    })

    it('ranks every player from the end’s record', () => {
        expect(endPanelOf({ called: false, end, winnerIds: ['tovah'] })).toEqual({
            kind: 'ranking',
            end
        })
    })

    it('shows the winner line, not the called ending, if the end’s record were ever missing', () => {
        expect(endPanelOf({ called: false, end: undefined, winnerIds: ['tovah', 'imre'] })).toEqual(
            { kind: 'winner', winnerIds: ['tovah', 'imre'] }
        )
    })
})
