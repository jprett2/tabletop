import { afterEach, describe, expect, it } from 'vitest'
import { OVER_LIMIT_PENALTY, RAILROAD_IDS, isEndGame, scoreOf } from '@tabletop/sncf'
import {
    disposeSessions,
    hydrated,
    openSeatView,
    openSessionOn,
    seatViewOf,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { SCENARIO_RECIPES, scenarioPosition } from '$lib/testing/scenarios.js'

afterEach(() => disposeSessions())

// The seat's holdings as the whole state has them, every colour listed.
function heldIn(table: PlayedTable, playerId: string) {
    const shares = hydrated(table).getPlayerState(playerId).shares ?? {}
    return Object.fromEntries(RAILROAD_IDS.map((id) => [id, shares[id] ?? 0]))
}

function endTable(): PlayedTable {
    const recipe = SCENARIO_RECIPES.find((candidate) => candidate.slug === 'end-with-a-penalty')
    if (!recipe) throw Error('No end scenario')
    return scenarioPosition(recipe)
}

describe('my shares and the players panel', () => {
    it('show a seat its own holdings on its projected view, and no other seat’s', async () => {
        const table = startTable(4)
        const view = seatViewOf(table, 'rhys')
        // The view itself leaves every other seat's holdings out.
        expect(view.state.players.map((player) => player.shares !== undefined)).toEqual([
            false,
            true,
            false,
            false
        ])
        const session = await openSeatView(table, 'rhys')
        expect(session.myShares).toEqual(heldIn(table, 'rhys'))
        expect(session.holdingsOf('rhys')).toEqual(heldIn(table, 'rhys'))
        for (const other of ['dana', 'ann', 'tovah']) {
            expect(session.holdingsOf(other)).toBeUndefined()
            expect(session.shareCountOf(other)).toBe(
                hydrated(table).getPlayerState(other).shareCount
            )
        }
    })

    it('never show another seat’s holdings before the end, even where the state holds them', async () => {
        const table = startTable(4)
        const session = await openSessionOn(table)
        expect(session.myPlayerId).toBe('dana')
        expect(session.gameState.getPlayerState('rhys').shares).toBeDefined()
        expect(session.holdingsOf('dana')).toEqual(heldIn(table, 'dana'))
        expect(session.holdingsOf('rhys')).toBeUndefined()
        expect(session.endScores.size).toBe(0)
    })

    it('count the player’s shares against the limit and score them now', async () => {
        const table = startTable(4)
        const session = await openSeatView(table, 'ann')
        const held = session.myShares
        expect(held).toBeDefined()
        const counts: number[] = held ? Object.values(held) : []
        expect(counts.reduce((sum, count) => sum + count, 0)).toBe(session.shareCountOf('ann'))
        expect(session.stockLimit).toBe(15)
        expect(session.myScore).toBe(scoreOf(hydrated(table), 'ann'))
    })

    it('reveal every seat’s holdings, score and over-limit loss at the end, from the end’s record', async () => {
        const table = endTable()
        const ended = table.actions.findLast(isEndGame)?.metadata
        expect(ended).toBeDefined()
        const session = await openSeatView(table, 'dana')
        expect(session.gameOver).toBe(true)
        for (const score of ended?.scores ?? []) {
            expect(session.holdingsOf(score.playerId)).toEqual(heldIn(table, score.playerId))
            expect(session.endScores.get(score.playerId)).toEqual({
                score: score.score,
                penalty: score.overLimit * OVER_LIMIT_PENALTY
            })
            expect(score.score).toBe(scoreOf(hydrated(table), score.playerId))
        }
        expect(session.endScores.get('tovah')?.penalty).toBe(2 * OVER_LIMIT_PENALTY)
    })
})
