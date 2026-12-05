import { assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { BERLIN } from '../data/germanyMap.js'
import type { HexId } from '../data/hexes.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import type { HydratedSncfGameState, Track } from '../model/gameState.js'
import { FIXTURE_MARSEILLE_HEX, FIXTURE_SUBURB_HEXES, HARZ } from '../testing/fixtureMap.js'
import { buildState, runActions, startedTable, type StateRecipe } from '../testing/fixtures.js'
import { ActionType } from './actions.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

function railroadIn(state: HydratedSncfGameState, hexId: HexId): RailroadId {
    const [railroadId] = state.track[hexId] ?? []
    assertExists(railroadId, `No railroad starts in ${hexId}`)
    return railroadId
}

// Each railroad in its suburb, as setup leaves it; yellow's suburb (2-6) lies next to Marseille.
const SUBURB_STARTS: Track = Object.fromEntries(
    FIXTURE_SUBURB_HEXES.map((hexId, index) => [hexId, [RAILROAD_IDS[index]]])
)

// A table forty turns in: each of the four seats has had ten, and Dana's eleventh is open.
function fortyTurnsIn(recipe: StateRecipe): HydratedSncfGameState {
    const state = buildState({ track: SUBURB_STARTS, ...recipe })
    for (const playerId of state.turnManager.turnOrder) {
        state.turnManager.turnCounts[playerId] = 10
    }
    return state
}

describe('what each action records for the history (The Turn)', () => {
    it('records a build’s turn, railroad, points and track placed (rules-interpretations: History)', () => {
        const state = startedTable(4).state
        const north = railroadIn(state, 'hex.fr.2-2')
        const runs = runActions(state, [
            { type: ActionType.ChooseBuild, playerId: 'dana', railroadId: north },
            { type: ActionType.BuildTrack, playerId: 'dana', hexId: 'hex.fr.2-0' },
            { type: ActionType.EndBuild, playerId: 'dana' }
        ])
        expect(runs.flatMap((run) => run.processed)).toMatchObject([
            { type: ActionType.ChooseBuild, metadata: { turn: 1, railroadId: north } },
            {
                type: ActionType.BuildTrack,
                metadata: { turn: 1, railroadId: north, pointsGained: 1 }
            },
            { type: ActionType.EndBuild, metadata: { turn: 1, railroadId: north, placed: 1 } }
        ])
    })

    it('records the colours and count of a sale and a buy, with the turn', () => {
        const state = startedTable(4).state
        const north = railroadIn(state, 'hex.fr.2-2')
        const rhysShares = state.getPlayerState('rhys').shares ?? {}
        const sold = RAILROAD_IDS.find((railroadId) => (rhysShares[railroadId] ?? 0) > 0)
        const bought = RAILROAD_IDS.find((railroadId) => railroadId !== sold)
        assertExists(sold, 'Rhys holds a share')
        assertExists(bought, 'Another colour')
        const runs = runActions(state, [
            { type: ActionType.ChooseBuild, playerId: 'dana', railroadId: north },
            { type: ActionType.BuildTrack, playerId: 'dana', hexId: 'hex.fr.3-1' },
            { type: ActionType.EndBuild, playerId: 'dana' },
            { type: ActionType.SellShare, playerId: 'rhys', railroadId: sold },
            { type: ActionType.BuyShares, playerId: 'rhys', railroadId: bought, count: 2 }
        ])
        expect(runs.slice(3).flatMap((run) => run.processed)).toMatchObject([
            { type: ActionType.SellShare, metadata: { turn: 2, railroadId: sold } },
            {
                type: ActionType.BuyShares,
                metadata: { turn: 2, soldRailroadId: sold, railroadId: bought, count: 2 }
            }
        ])
    })

    it('records a start’s turn and the points its city gave, beside its railroad and city (Germany)', () => {
        const runs = runActions(startedTable(4, 'map.de').state, [
            {
                type: ActionType.StartRailroad,
                playerId: 'dana',
                railroadId: 'railroad.black',
                cityId: BERLIN
            },
            {
                type: ActionType.StartRailroad,
                playerId: 'rhys',
                railroadId: 'railroad.red',
                cityId: HARZ
            }
        ])
        expect(runs.flatMap((run) => run.processed)).toMatchObject([
            {
                type: ActionType.StartRailroad,
                railroadId: 'railroad.black',
                cityId: BERLIN,
                metadata: { turn: 1, pointsGained: 8 }
            },
            {
                type: ActionType.StartRailroad,
                railroadId: 'railroad.red',
                cityId: HARZ,
                metadata: { turn: 2, pointsGained: 2 }
            }
        ])
    })

    it('takes the turn from the turn manager, not from counting the actions it was given', () => {
        const [sold, bought] = runActions(
            fortyTurnsIn({ shares: { dana: { 'railroad.red': 2 } } }),
            [
                { type: ActionType.SellShare, playerId: 'dana', railroadId: 'railroad.red' },
                {
                    type: ActionType.BuyShares,
                    playerId: 'dana',
                    railroadId: 'railroad.blue',
                    count: 1
                }
            ]
        )
        expect(sold.processed).toMatchObject([{ metadata: { turn: 41 } }])
        expect(bought.processed).toMatchObject([{ metadata: { turn: 41 } }])
        expect(bought.after.activePlayerIds).toEqual(['rhys'])
    })

    it('records the reason a build finished by itself, and the end’s triggers, scores and winner, in the last turn', () => {
        const runs = runActions(
            fortyTurnsIn({
                shares: { dana: { 'railroad.yellow': 3 }, rhys: { 'railroad.red': 2 } },
                boxes: { 'railroad.yellow': 1 }
            }),
            [
                { type: ActionType.ChooseBuild, playerId: 'dana', railroadId: 'railroad.yellow' },
                { type: ActionType.BuildTrack, playerId: 'dana', hexId: FIXTURE_MARSEILLE_HEX }
            ]
        )
        expect(runs[1]?.processed).toMatchObject([
            {
                type: ActionType.BuildTrack,
                metadata: { turn: 41, railroadId: 'railroad.yellow', pointsGained: 4 }
            },
            {
                type: ActionType.FinishBuild,
                metadata: {
                    turn: 41,
                    railroadId: 'railroad.yellow',
                    reason: 'empty-box',
                    placed: 1
                }
            },
            {
                type: ActionType.EndGame,
                metadata: {
                    turn: 41,
                    triggers: ['marseille'],
                    scores: [
                        { playerId: 'dana', score: 12, overLimit: 0 },
                        { playerId: 'rhys', score: 0, overLimit: 0 },
                        { playerId: 'ann', score: 0, overLimit: 0 },
                        { playerId: 'tovah', score: 0, overLimit: 0 }
                    ],
                    winningPlayerIds: ['dana']
                }
            }
        ])
    })
})
