import { describe, expect, it } from 'vitest'
import type { IberianRailwaysGameState } from '../model/gameState.js'
import { BK } from '../testing/iberianHexes.js'
import { createGame, stateWithPlayers } from '../testing/fixtures.js'
import { IberianRailwaysRuntime } from './runtime.js'

const { exploration, hydrator, canonicalStateValidator } = IberianRailwaysRuntime

function midGame(): IberianRailwaysGameState {
    return stateWithPlayers(
        { dana: { cash: 4, loans: 2, income: 9 }, rhys: { cash: 11, income: 6 } },
        {
            track: [
                { hexId: BK.lisbon, playerId: 'dana', order: 1 },
                { hexId: BK.leiria, playerId: 'dana', order: 2 },
                { hexId: BK.evora, playerId: 'rhys', order: 3 },
                { hexId: BK.plainEastOfEvora, playerId: 'rhys', order: 4 }
            ],
            buildLimit: 4
        }
    ).dehydrate()
}

// Nothing is hidden, so either source is the whole state and an exploration copies it.
describe('exploration (rules-interpretations.md, Nothing is hidden)', () => {
    const sources = {
        canonical: (state: IberianRailwaysGameState) => exploration.createFromCanonicalState(state),
        projected: (state: IberianRailwaysGameState) =>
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
        explored.track.push({ hexId: BK.toledo, playerId: 'ann', order: 5 })
        expect(source).toEqual(before)
    })

    it.each(Object.entries(sources))('gives a %s copy the hydrator accepts', (_, explore) => {
        const explored = explore(midGame())
        expect(canonicalStateValidator.Check(explored)).toBe(true)
        expect(hydrator.hydrateState(explored).dehydrate()).toEqual(explored)
    })
})
