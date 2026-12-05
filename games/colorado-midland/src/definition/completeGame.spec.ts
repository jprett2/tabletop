import { GameResult, assertExists, validateGameResult, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { COLORADO_MAP, coloradoBoard } from '../data/coloradoMap.js'
import { PLAYER_COUNTS, type PlayerCount } from '../data/playerCounts.js'
import {
    ColoradoMidlandGameStateValidator,
    type ColoradoMidlandGameState
} from '../model/gameState.js'
import { winningPlayerIds } from '../rules/endOfGame.js'
import { driveGame, startDrivenGame, submit, type DrivenGame } from '../testing/driver.js'
import { hydrated, metadataOf } from '../testing/fixtures.js'
import { ActionType } from './actions.js'
import { ColoradoMidlandRuntime } from './runtime.js'
import { MachineState } from './states.js'

// A whole game takes well under a second alone; the margin covers a loaded machine.
const WHOLE_GAME_TIMEOUT = 30_000
const SEEDS = [1, 2, 3]

type Script = { playerCount: PlayerCount; seed: number }
const SCRIPTS: Script[] = PLAYER_COUNTS.flatMap((playerCount) =>
    SEEDS.map((seed) => ({ playerCount, seed }))
)

const games = new Map<string, DrivenGame>()

function played({ playerCount, seed }: Script): DrivenGame {
    const key = `${playerCount}:${seed}`
    const game = games.get(key) ?? driveGame(playerCount, seed)
    games.set(key, game)
    return game
}

// The state's id is instance metadata, generated afresh for each game started: not a rule value.
function ruleValues(state: ColoradoMidlandGameState): ColoradoMidlandGameState {
    return { ...state, id: 'state' }
}

function endGameOf(game: DrivenGame): GameAction {
    const endGame = game.history.find((action) => action.type === ActionType.EndGame)
    assertExists(endGame, 'The game has no end')
    return endGame
}

describe('whole seeded games (a test-only driver plays every seat)', () => {
    it.each(SCRIPTS)(
        'finishes a $playerCount-player game (seed $seed), ended by a rule at the end of a round',
        (script) => {
            const game = played(script)
            const final = hydrated(game.final)
            expect(final.machineState).toBe(MachineState.Ended)
            expect(final.activePlayerIds).toEqual([])
            validateGameResult(game.final)
            const metadata = metadataOf(endGameOf(game))
            expect(metadata).toMatchObject({
                triggersMet: expect.arrayContaining([expect.any(String)])
            })
            expect(game.history.at(-1)?.type).toBe(ActionType.EndGame)
            expect(ColoradoMidlandGameStateValidator.Check(game.final)).toBe(true)
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'plays the $playerCount-player game (seed $seed) on the printed board, every cube in one of its hexes',
        (script) => {
            const track = played(script).final.track
            const occupied = Object.keys(track)
            expect(coloradoBoard().hexes).toHaveLength(COLORADO_MAP.hexes.length)
            expect(occupied.length).toBeGreaterThan(0)
            expect(occupied.filter((hexId) => !coloradoBoard().hasHex(hexId))).toEqual([])
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'gives the $playerCount-player game (seed $seed) to the most victory points, shared on a tie',
        (script) => {
            const final = played(script).final
            const winners = winningPlayerIds(final.players)
            expect(final.winningPlayerIds).toEqual(winners)
            expect(final.result).toBe(winners.length > 1 ? GameResult.Draw : GameResult.Win)
            expect(ColoradoMidlandRuntime.scoring.finalScores(final)).toEqual(
                Object.fromEntries(final.players.map((player) => [player.playerId, player.vp]))
            )
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'replays the $playerCount-player game (seed $seed) identically from its submitted actions',
        (script) => {
            const game = played(script)
            const { game: replayGame, initial } = startDrivenGame(script.playerCount, script.seed)
            expect(ruleValues(initial)).toEqual(ruleValues(game.initial))
            const replayed = game.steps.reduce(
                (state, step) => submit(replayGame, state, step.input).after,
                initial
            )
            expect(ruleValues(replayed)).toEqual(ruleValues(game.final))
            const again = driveGame(script.playerCount, script.seed)
            expect(again.steps.map((step) => step.input)).toEqual(
                game.steps.map((step) => step.input)
            )
            expect(ruleValues(again.final)).toEqual(ruleValues(game.final))
        },
        WHOLE_GAME_TIMEOUT
    )

    it(
        'plays several rounds and every kind of turn across the seeds',
        () => {
            const history = SCRIPTS.flatMap((script) => played(script).history)
            const types = new Set(history.map((action) => action.type))
            for (const type of Object.values(ActionType)) {
                expect(types).toContain(type)
            }
            const longest = Math.max(
                ...SCRIPTS.map(
                    (script) =>
                        hydrated(played(script).final).roundManager.series.at(-1)?.number ?? 0
                )
            )
            expect(longest).toBeGreaterThan(2)
        },
        WHOLE_GAME_TIMEOUT
    )
})
