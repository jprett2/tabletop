import { assertExists, type GameAction } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { districtsHeld } from '../data/claims.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { legalPlacements } from '../rules/placement.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import { freshState, hydrated, metadataOf, runAction } from '../testing/fixtures.js'
import { ActionType } from './actions.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

type Played = { state: HydratedColoradoMidlandGameState; processed: GameAction[] }

function play(played: Played, fields: Parameters<typeof runAction>[1]): Played {
    const run = runAction(played.state, fields)
    return { state: hydrated(run.after), processed: [...played.processed, ...run.processed] }
}

function turnPlayer(state: HydratedColoradoMidlandGameState): string {
    const playerId = state.turnManager.currentTurn()?.playerId
    assertExists(playerId, 'No turn is open')
    return playerId
}

// Setup, then the first round's actions: Dana starts a railroad, Rhys builds it out, Ann shuts a
// mine down, and the mines score and close.
function setupAndActions(): Played {
    let played: Played = { state: freshState(3), processed: [] }
    played = play(played, {
        type: ActionType.ChooseFirstRailroad,
        playerId: 'dana',
        railroadId: 'railroad.purple'
    })
    while (played.state.mineTrack.includes(null)) {
        const playerId = turnPlayer(played.state)
        const [districtId] = districtsHeld(played.state.getPlayerState(playerId).holdings)
        played = play(played, { type: ActionType.PlaceClaim, playerId, districtId })
    }
    played = play(played, {
        type: ActionType.StartRailroad,
        playerId: 'dana',
        groupId: 'railroad.red',
        cityId: 'pueblo'
    })
    played = play(played, { type: ActionType.Build, playerId: 'rhys' })
    while (played.state.building !== undefined) {
        const [placement] = legalPlacements(
            FIXTURE_BOARD,
            played.state,
            played.state.building.pointsLeft
        )
        assertExists(placement, 'The Build ends by itself once nothing fits')
        played = play(played, {
            type: ActionType.BuildTrack,
            playerId: 'rhys',
            railroadId: placement.railroadId,
            hexId: placement.hexId
        })
    }
    const annsMine = played.state.mineTrack.find((mine) => mine?.playerId === 'ann')
    assertExists(annsMine, 'Ann placed a claim in setup')
    const [replacementDistrictId] = districtsHeld(played.state.getPlayerState('ann').holdings)
    return play(played, {
        type: ActionType.ShutDownMine,
        playerId: 'ann',
        mineId: annsMine.mineId,
        replacementDistrictId
    })
}

describe('history numbering (every action records the round it was taken in)', () => {
    it('records round 1 on every action of setup and the first round, system actions too', () => {
        const { processed } = setupAndActions()
        expect(new Set(processed.map((action) => action.type))).toEqual(
            new Set([
                ActionType.ChooseFirstRailroad,
                ActionType.PlaceClaim,
                ActionType.StartRailroad,
                ActionType.Build,
                ActionType.BuildTrack,
                ActionType.FinishBuild,
                ActionType.ShutDownMine,
                ActionType.ScoreMines,
                ActionType.CloseMines
            ])
        )
        for (const action of processed) {
            expect(metadataOf(action)).toMatchObject({ round: 1 })
        }
    })
})
