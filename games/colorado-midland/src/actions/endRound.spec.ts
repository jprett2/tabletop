import { GameResult, assertExists, type GameAction } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { districtsHeld } from '../data/claims.js'
import { DISTRICT_IDS } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState, Track } from '../model/gameState.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    hydrated,
    metadataOf,
    mine,
    runAction,
    stateAt,
    type StateRecipe
} from '../testing/fixtures.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

type Played = { state: HydratedColoradoMidlandGameState; processed: GameAction[] }

function turnPlayer(state: HydratedColoradoMidlandGameState): string {
    const playerId = state.turnManager.currentTurn()?.playerId
    assertExists(playerId, 'No turn is open')
    return playerId
}

function act(played: Played, fields: Parameters<typeof runAction>[1]): Played {
    const run = runAction(played.state, fields)
    return { state: hydrated(run.after), processed: [...played.processed, ...run.processed] }
}

// The turn player shuts down their topmost mine, replacing it from their Holdings while they hold a
// claim: an action that spends no build points and meets no end condition of itself.
function shutDownTopMine(played: Played): Played {
    const playerId = turnPlayer(played.state)
    const top = played.state.mineTrack.find((position) => position?.playerId === playerId)
    assertExists(top, `${playerId} has no mine on the track`)
    const [replacementDistrictId] = districtsHeld(played.state.getPlayerState(playerId).holdings)
    return act(played, {
        type: ActionType.ShutDownMine,
        playerId,
        mineId: top.mineId,
        ...(replacementDistrictId === undefined ? {} : { replacementDistrictId })
    })
}

// Plays on until the round is over, through its refills: the next round's first turn, or the end.
function finishRound(played: Played): Played {
    const round = played.state.roundManager.currentRound?.number
    let current = played
    while (
        current.state.machineState !== MachineState.Ended &&
        current.state.roundManager.currentRound?.number === round
    ) {
        if (current.state.machineState === MachineState.ReplacingMines) {
            const playerId = turnPlayer(current.state)
            const [districtId] = districtsHeld(current.state.getPlayerState(playerId).holdings)
            current = act(current, { type: ActionType.PlaceClaim, playerId, districtId })
        } else {
            current = shutDownTopMine(current)
        }
    }
    return current
}

function aspenEach(count: number): StateRecipe['holdings'] {
    return { dana: { aspen: count }, rhys: { aspen: count }, ann: { aspen: count } }
}

// Three players, Dana's turn at the start of round 1; each holds three Aspen claims, enough for a
// shut down and a refill. No railroad is started and the filler mines' districts hold none, so
// nothing scores unless a recipe says so.
function roundStart(recipe: StateRecipe = {}): Played {
    const state = stateAt({ playerCount: 3, holdings: aspenEach(3), ...recipe })
    return { state, processed: [] }
}

function ofType(played: Played, type: ActionType): GameAction {
    const action = played.processed.find((processed) => processed.type === type)
    assertExists(action, `No ${type}`)
    return action
}

const EVERY_DISTRICT: Track = Object.fromEntries(
    DISTRICT_IDS.map((districtId) => [FIXTURE_BOARD.districtHexId(districtId), ['railroad.purple']])
)

describe('the end check (Check for End of Game; rules-interpretations: End check)', () => {
    it('ends the game at 60 victory points, but only once the round is over', () => {
        const midRound = shutDownTopMine(roundStart({ vp: { dana: 60 } }))
        expect(midRound.state.machineState).toBe(MachineState.ChoosingAction)
        expect(midRound.state.result).toBeUndefined()
        const ended = finishRound(midRound)
        expect(ended.state.machineState).toBe(MachineState.Ended)
        expect(metadataOf(ofType(ended, ActionType.EndGame))).toMatchObject({
            round: 1,
            triggersMet: ['sixty-vp']
        })
    })

    it('ends the game when the round’s scoring takes a player to 60 or more', () => {
        // Aspen holds a railroad, so Rhys's second mine, an Aspen mine, scores 3.
        const played = roundStart({
            vp: { rhys: 57 },
            track: { [FIXTURE_BOARD.districtHexId('aspen')]: ['railroad.purple'] },
            holdings: aspenEach(5)
        })
        played.state.mineTrack[4] = mine('aspen', 'rhys')
        const ended = finishRound(played)
        expect(ended.state.getPlayerState('rhys').vp).toBeGreaterThanOrEqual(60)
        expect(metadataOf(ofType(ended, ActionType.EndGame))).toMatchObject({
            triggersMet: ['sixty-vp']
        })
    })

    it('ends the game when a player has empty Holdings, but only once the round is over', () => {
        const midRound = shutDownTopMine(roundStart({ holdings: { ...aspenEach(3), dana: {} } }))
        expect(midRound.state.getPlayerState('dana').holdings).toEqual({})
        expect(midRound.state.machineState).toBe(MachineState.ChoosingAction)
        const ended = finishRound(midRound)
        expect(metadataOf(ofType(ended, ActionType.EndGame))).toMatchObject({
            triggersMet: ['empty-holdings']
        })
    })

    it('reads the Holdings after the refill: a player who refills their last claim ends the game', () => {
        // Ann shuts a mine down (one Aspen claim left), then refills her closed mine with the last.
        const ended = finishRound(roundStart({ holdings: aspenEach(2) }))
        expect(ended.state.getPlayerState('ann').holdings).toEqual({})
        expect(metadataOf(ofType(ended, ActionType.EndGame))).toMatchObject({
            triggersMet: ['empty-holdings']
        })
    })

    it('ends the game when a Build could not spend its points, but only once the round is over', () => {
        const midRound = act(act(roundStart(), { type: ActionType.Build, playerId: 'dana' }), {
            type: ActionType.FinishBuild,
            playerId: 'dana'
        })
        expect(midRound.state.endTriggers).toEqual(['could-not-spend'])
        expect(midRound.state.machineState).toBe(MachineState.ChoosingAction)
        const ended = finishRound(midRound)
        expect(metadataOf(ofType(ended, ActionType.EndGame))).toMatchObject({
            triggersMet: ['could-not-spend']
        })
    })

    it('ends the game when every district holds a railroad, only once the round is over', () => {
        const midRound = shutDownTopMine(roundStart({ track: EVERY_DISTRICT }))
        expect(midRound.state.machineState).toBe(MachineState.ChoosingAction)
        const ended = finishRound(midRound)
        expect(metadataOf(ofType(ended, ActionType.EndGame))).toMatchObject({
            triggersMet: ['every-district-reached']
        })
    })
})

describe('the result (End of game: most victory points wins; rules-interpretations: Ties)', () => {
    it('gives the win to the player with most victory points', () => {
        const ended = finishRound(roundStart({ vp: { dana: 48, rhys: 61, ann: 30 } }))
        expect(ended.state.result).toBe(GameResult.Win)
        expect(ended.state.winningPlayerIds).toEqual(['rhys'])
        expect(metadataOf(ofType(ended, ActionType.EndGame))).toMatchObject({
            vp: [
                { playerId: 'dana', vp: 48 },
                { playerId: 'rhys', vp: 61 },
                { playerId: 'ann', vp: 30 }
            ],
            winningPlayerIds: ['rhys']
        })
    })

    it('shares the win between players tied on most victory points, with no tiebreak', () => {
        const ended = finishRound(roundStart({ vp: { dana: 61, rhys: 40, ann: 61 } }))
        expect(ended.state.result).toBe(GameResult.Draw)
        expect(ended.state.winningPlayerIds).toEqual(['dana', 'ann'])
        expect(ended.state.activePlayerIds).toEqual([])
    })
})

describe('the Locomotive (Advance Locomotive; rules-interpretations: Locomotive)', () => {
    it('passes one seat clockwise when the game goes on, and the next round opens with the new First Player', () => {
        const next = finishRound(roundStart())
        expect(next.state.machineState).toBe(MachineState.ChoosingAction)
        expect(next.state.turnManager.turnOrder).toEqual(['rhys', 'ann', 'dana'])
        expect(turnPlayer(next.state)).toBe('rhys')
        expect(next.state.activePlayerIds).toEqual(['rhys'])
        expect(next.state.roundManager.currentRound?.number).toBe(2)
        expect(metadataOf(ofType(next, ActionType.EndRound))).toEqual({
            round: 1,
            firstPlayerId: 'rhys'
        })
    })

    it('clears the round’s refills and end conditions for the next round', () => {
        const next = finishRound(roundStart())
        expect(next.state.replacementOrder).toEqual([])
        expect(next.state.endTriggers).toEqual([])
        expect(next.state.result).toBeUndefined()
    })

    it('moves on again the round after, so the First Player goes round the table', () => {
        const roundTwo = finishRound(roundStart({ holdings: aspenEach(6) }))
        const roundThree = finishRound(roundTwo)
        expect(roundThree.state.turnManager.turnOrder).toEqual(['ann', 'dana', 'rhys'])
        expect(turnPlayer(roundThree.state)).toBe('ann')
    })
})
