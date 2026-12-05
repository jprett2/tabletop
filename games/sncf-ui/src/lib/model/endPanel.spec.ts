import { afterEach, describe, expect, it } from 'vitest'
import { rankBySeatFromLocomotive, scoreOf } from '@tabletop/sncf'
import {
    disposeSessions,
    hydrated,
    openSeatView,
    openSessionOn,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { SCENARIO_RECIPES, positionsOf, scenarioPosition } from '$lib/testing/scenarios.js'

afterEach(() => disposeSessions())

function endTable(): PlayedTable {
    const recipe = SCENARIO_RECIPES.find((candidate) => candidate.slug === 'end-with-a-penalty')
    if (!recipe) throw Error('No end scenario')
    return scenarioPosition(recipe)
}

// The end of a seeded game in which no two seats tie at the top.
function untiedEnd(): PlayedTable {
    const positions = [...positionsOf('untied', 'map.fr', 1, 'cities')]
    const last = positions.at(-1)
    if (!last) throw Error('No game')
    return last
}

describe('the end panel', () => {
    it('ranks every seat by the scoring rules’ numbers for a fixed end, the tie-break winner first, with the limit’s cost', async () => {
        const table = endTable()
        const session = await openSeatView(table, 'ann')
        const summary = session.endSummary
        expect(summary?.rows).toEqual([
            { playerId: 'rhys', rank: 1, score: 22, penalty: 0 },
            { playerId: 'dana', rank: 2, score: 22, penalty: 0 },
            { playerId: 'ann', rank: 3, score: 21, penalty: 0 },
            { playerId: 'tovah', rank: 4, score: 7, penalty: 40 }
        ])
        expect(summary?.winnerId).toBe('rhys')
        expect(summary?.score).toBe(22)
        expect(summary?.tiedWith).toEqual(['dana'])
        // The same numbers the scoring rules give the end state.
        const state = hydrated(table)
        for (const row of summary?.rows ?? []) {
            expect(row.score).toBe(scoreOf(state, row.playerId))
        }
        const scores = Object.fromEntries(
            state.players.map((player) => [player.playerId, scoreOf(state, player.playerId)])
        )
        expect(summary?.rows.map((row) => row.playerId)).toEqual(
            rankBySeatFromLocomotive(state, scores)
        )
    })

    it('names no tie when the winner scored the most alone', async () => {
        const table = untiedEnd()
        const session = await openSessionOn(table)
        const summary = session.endSummary
        expect(summary?.tiedWith).toEqual([])
        const [first, second] = summary?.rows ?? []
        expect(first?.score).toBeGreaterThan(second?.score ?? 0)
        expect(first?.playerId).toBe(table.state.winningPlayerIds[0])
    })

    it('has nothing to show before the end', async () => {
        const session = await openSessionOn(startTable(4))
        expect(session.endSummary).toBeUndefined()
    })
})
