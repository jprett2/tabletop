import { assert, GameResult, validateGameResult, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import { ActionType } from '../definition/actions.js'
import { IberianRailwaysRuntime } from '../definition/runtime.js'
import { MachineState } from '../definition/states.js'
import type {
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
} from '../model/gameState.js'
import { BK, cubesInFirstHexes } from '../testing/iberianHexes.js'
import { runAction, stateWithPlayers, type PlayerChanges } from '../testing/fixtures.js'
import { isEndGame, type EndGameMetadata } from './endGame.js'
import { isEndTurn, type EndTurnMetadata } from './endTurn.js'

// Dana's turn after choosing Start, with whatever she has.
function building(
    players: PlayerChanges = {},
    changes: Partial<IberianRailwaysGameState> = {}
): HydratedIberianRailwaysGameState {
    return stateWithPlayers(
        { ...players, dana: { lastAction: ActionSpace.Start, ...players.dana } },
        { machineState: MachineState.Building, ...changes }
    )
}

function buildNothing(state: HydratedIberianRailwaysGameState) {
    return runAction(state, { type: ActionType.BuildNothing, playerId: 'dana' })
}

function endTurnOf(processed: GameAction[]): EndTurnMetadata {
    const endTurn = processed.find(isEndTurn)
    assert(endTurn?.metadata, 'The turn ended')
    return endTurn.metadata
}

function endGameOf(processed: GameAction[]): EndGameMetadata {
    const endGame = processed.find(isEndGame)
    assert(endGame?.metadata, 'The game ended')
    return endGame.metadata
}

// Dana at 16 loans with $5 income cannot pay her interest, so her turn removes her.
const INSOLVENT: PlayerChanges = { dana: { income: 5, loans: 16 } }

// Tovah is out with no supply cube left; Dana and Rhys have $12 income, and Rhys $12 cash.
const TOVAH_OUT_AND_EMPTY = building(
    { dana: { income: 12 }, rhys: { income: 12, cash: 12 } },
    { track: cubesInFirstHexes('tovah', 29), out: ['tovah'] }
)

describe('the end of the game (rules-interpretations.md, End of the game, Awards)', () => {
    it('scores the awards once the turn that empties a supply ends, and offers nothing more', () => {
        const track = cubesInFirstHexes('dana', 27)
        const { after, processed } = runAction(building({ dana: { cash: 7 } }, { track }), {
            type: ActionType.BuildTrack,
            playerId: 'dana',
            hexes: [BK.outerMadridBesideToledo, BK.toledo]
        })
        expect(processed.map((action) => action.type).slice(-2)).toEqual([
            ActionType.EndTurn,
            ActionType.EndGame
        ])
        const scored = endGameOf(processed)
        expect(scored.awards.map((award) => award.award)).toEqual([
            'most-income',
            'most-cash',
            'longest-run',
            'most-towns',
            'most-minor-cities',
            'most-major-cities',
            'most-business-interests'
        ])
        expect(scored.ranking[0]).toMatchObject({ playerId: 'dana', rank: 1, out: false })
        expect(scored.winningPlayerIds).toEqual(['dana'])

        expect(after.machineState).toBe(MachineState.Ended)
        expect(after.activePlayerIds).toEqual([])
        expect(after.winningPlayerIds).toEqual(['dana'])
        expect(after.result).toBe(GameResult.Win)
        expect(() => validateGameResult(after)).not.toThrow()
        expect(IberianRailwaysRuntime.scoring.finalScores(after.dehydrate())).toEqual(
            Object.fromEntries(scored.ranking.map((place) => [place.playerId, place.victoryPoints]))
        )
        expect(() =>
            runAction(after, { type: ActionType.ChooseAction, playerId: 'rhys', space: 'start' })
        ).toThrow()
    })

    it('records the round the game ended in, from the round manager', () => {
        const track = cubesInFirstHexes('dana', 27)
        const start = building({ dana: { cash: 7 } }, { track })
        const round = start.currentRoundNumber()
        const { processed } = runAction(start, {
            type: ActionType.BuildTrack,
            playerId: 'dana',
            hexes: [BK.outerMadridBesideToledo, BK.toledo]
        })
        expect(endGameOf(processed).round).toBe(round)
        expect(endTurnOf(processed).round).toBe(round)
    })

    it('counts the supply of a removed player in the end check', () => {
        const { processed } = buildNothing(TOVAH_OUT_AND_EMPTY)
        expect(endTurnOf(processed)).toMatchObject({ removed: false, gameEnds: true })
    })

    it('records a draw when players share the win', () => {
        // Once Dana collects her income, she and Rhys tie for the most income and the most cash,
        // and Tovah's railways count for nothing.
        const { after, processed } = buildNothing(TOVAH_OUT_AND_EMPTY)
        expect(after.getPlayerState('dana').cash).toBe(12)
        expect(endGameOf(processed).ranking.slice(0, 2)).toEqual([
            { playerId: 'dana', victoryPoints: 3, rank: 1, out: false },
            { playerId: 'rhys', victoryPoints: 3, rank: 1, out: false }
        ])
        expect(after.winningPlayerIds).toEqual(['dana', 'rhys'])
        expect(after.result).toBe(GameResult.Draw)
        expect(() => validateGameResult(after)).not.toThrow()
    })
})

describe('fewer than two players left (rules-interpretations.md, End of the game)', () => {
    it('ends the game when a removal leaves one player, who ranks first and wins', () => {
        const { after, processed } = buildNothing(building(INSOLVENT, { out: ['rhys', 'ann'] }))
        expect(endTurnOf(processed)).toMatchObject({ removed: true, gameEnds: true })
        expect(endGameOf(processed).ranking).toEqual([
            { playerId: 'tovah', victoryPoints: 0, rank: 1, out: false },
            { playerId: 'dana', victoryPoints: 0, rank: 2, out: true },
            { playerId: 'ann', victoryPoints: 0, rank: 3, out: true },
            { playerId: 'rhys', victoryPoints: 0, rank: 4, out: true }
        ])
        expect(after.winningPlayerIds).toEqual(['tovah'])
        expect(after.machineState).toBe(MachineState.Ended)
    })

    it('ends the game when nobody is left, the last player removed ranking first', () => {
        const { after, processed } = buildNothing(
            building(INSOLVENT, { out: ['rhys', 'ann', 'tovah'] })
        )
        expect(endTurnOf(processed).gameEnds).toBe(true)
        expect(endGameOf(processed).ranking.map((place) => place.playerId)).toEqual([
            'dana',
            'tovah',
            'ann',
            'rhys'
        ])
        expect(after.winningPlayerIds).toEqual(['dana'])
        expect(after.result).toBe(GameResult.Win)
    })

    it('goes on while two players are left', () => {
        const { after, processed } = buildNothing(building(INSOLVENT, { out: ['rhys'] }))
        expect(endTurnOf(processed)).toMatchObject({ removed: true, gameEnds: false })
        expect(after.machineState).toBe(MachineState.ChoosingAction)
        expect(after.turnPlayerId()).toBe('ann')
    })
})
