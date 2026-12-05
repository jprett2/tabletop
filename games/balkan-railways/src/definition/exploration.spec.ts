import { describe, expect, it } from 'vitest'
import type { BalkanRailwaysGameState } from '../model/gameState.js'
import { BK } from '../testing/balkanHexes.js'
import { createGame, stateWithPlayers } from '../testing/fixtures.js'
import { BalkanRailwaysRuntime } from './runtime.js'

const { exploration, hydrator, canonicalStateValidator } = BalkanRailwaysRuntime

function midGame(): BalkanRailwaysGameState {
    return stateWithPlayers(
        { dana: { cash: 4, loans: 2, income: 9 }, rhys: { cash: 11, income: 6 } },
        {
            track: [
                { hexId: BK.trieste, playerId: 'dana', order: 1 },
                { hexId: BK.ljubljana, playerId: 'dana', order: 2 },
                { hexId: BK.rijeka, playerId: 'rhys', order: 3 },
                { hexId: BK.selce, playerId: 'rhys', order: 4 }
            ],
            buildLimit: 4
        }
    ).dehydrate()
}

// Nothing is hidden, so either source is the whole state and an exploration copies it
// (rules-interpretations.md, Hidden information).
describe('exploration (rules-interpretations.md, Hidden information)', () => {
    const sources = {
        canonical: (state: BalkanRailwaysGameState) => exploration.createFromCanonicalState(state),
        projected: (state: BalkanRailwaysGameState) =>
            exploration.createFromProjectedState({
                game: createGame(state.players.length),
                state,
                actions: [],
                perspective: { kind: 'player', playerId: 'rhys' },
                random: () => 0.5
            })
    }

    it.each(Object.entries(sources))('starts from a copy of the %s state', (_, explore) => {
        const source = midGame()
        const before = structuredClone(source)
        const explored = explore(source)
        expect(explored).toEqual(source)
        expect(explored).not.toBe(source)
        explored.players[0].cash += 50
        explored.track.push({ hexId: BK.zagreb, playerId: 'ann', order: 5 })
        expect(source).toEqual(before)
    })

    it.each(Object.entries(sources))('gives a %s copy the hydrator accepts', (_, explore) => {
        const explored = explore(midGame())
        expect(canonicalStateValidator.Check(explored)).toBe(true)
        expect(hydrator.hydrateState(explored).dehydrate()).toEqual(explored)
    })
})
