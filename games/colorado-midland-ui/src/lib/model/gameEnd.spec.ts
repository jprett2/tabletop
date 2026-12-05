import { afterEach, describe, expect, it } from 'vitest'
import { GameResult } from '@tabletop/common'
import { isEndGame } from '@tabletop/colorado-midland'
import {
    disposeSessions,
    edited,
    openSessionOn,
    setUpTable,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { playScripted } from '$lib/testing/scriptedPlay.js'

afterEach(() => {
    disposeSessions()
})

function endedTable(count: number): PlayedTable {
    return playScripted(startTable(count), 1)
}

describe('the end of the game', () => {
    it('ranks every seat by final VP, the winners first, with the round the game ended after', async () => {
        const table = endedTable(4)
        const endGame = table.actions.findLast(isEndGame)?.metadata
        if (!endGame) throw Error('The game did not end')
        const session = await openSessionOn(table)
        const view = session.gameEnd
        expect(view?.round).toBe(endGame.round)
        const vps = view?.ranking.map((row) => row.vp) ?? []
        expect(vps).toEqual(vps.toSorted((a, b) => b - a))
        expect(view?.ranking.map((row) => row.playerId).toSorted()).toEqual(
            table.state.players.map((player) => player.playerId).toSorted()
        )
        for (const row of view?.ranking ?? []) {
            expect(row.vp).toBe(
                table.state.players.find((player) => player.playerId === row.playerId)?.vp
            )
            expect(row.winner).toBe(table.state.winningPlayerIds.includes(row.playerId))
        }
        expect(view?.ranking[0]?.place).toBe(1)
        expect(session.winnerLine).toMatch(/ wins$| share the win$/)
        expect(session.progressLine).toBe(`Round ${endGame.round} · final`)
    })

    it('shares first place on a tie, the next seat placed after both, and names the shared win', async () => {
        const table = edited(endedTable(5), (state) => {
            const [first, second, ...rest] = state.players
            first.vp = 61
            second.vp = 61
            for (const [index, player] of rest.entries()) {
                player.vp = 50 - index
            }
            state.winningPlayerIds = [first.playerId, second.playerId]
            state.result = GameResult.Draw
        })
        const session = await openSessionOn(table)
        const ranking = session.gameEnd?.ranking ?? []
        expect(ranking.map((row) => [row.playerId, row.vp, row.place, row.winner])).toEqual([
            ['dana', 61, 1, true],
            ['rhys', 61, 1, true],
            ['ann', 50, 3, false],
            ['tovah', 49, 4, false],
            ['imre', 48, 5, false]
        ])
        expect(session.winnerLine).toBe('Dana and Rhys share the win')
    })

    it('shows no end before the game is over', async () => {
        const session = await openSessionOn(setUpTable())
        expect(session.gameEnd).toBeUndefined()
    })
})
