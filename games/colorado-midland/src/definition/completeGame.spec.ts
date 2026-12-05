import { GameResult, assertExists, validateGameResult, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { CLAIMS_PER_DISTRICT, mineClaimName } from '../data/claims.js'
import { COLORADO_MAP, coloradoBoard } from '../data/coloradoMap.js'
import { PLAYER_COUNTS, type PlayerCount } from '../data/playerCounts.js'
import {
    ColoradoMidlandGameStateValidator,
    type ColoradoMidlandGameState,
    type MineOnTrack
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

// Each seeded game's winners and final victory points, in seat order, pinned so a change to a
// rule or to the driver that plays them shows here. The driver plays no better than chance, so
// its games are short and score little; they pin the rules, not good play.
type Pinned = { winners: string[]; vp: number[] }
const PINNED: Readonly<Record<string, Pinned>> = {
    '3:1': { winners: ['rhys'], vp: [0, 3, 0] },
    '3:2': { winners: ['dana', 'rhys', 'ann'], vp: [0, 0, 0] },
    '3:3': { winners: ['dana', 'rhys', 'ann'], vp: [0, 0, 0] },
    '4:1': { winners: ['rhys'], vp: [2, 3, 1, 2] },
    '4:2': { winners: ['dana', 'rhys', 'ann', 'tovah'], vp: [0, 0, 0, 0] },
    '4:3': { winners: ['dana', 'rhys', 'ann', 'tovah'], vp: [0, 0, 0, 0] },
    '5:1': { winners: ['dana', 'rhys', 'ann', 'tovah', 'imre'], vp: [0, 0, 0, 0, 0] },
    '5:2': { winners: ['dana', 'rhys', 'ann', 'tovah', 'imre'], vp: [0, 0, 0, 0, 0] },
    '5:3': { winners: ['tovah', 'imre'], vp: [0, 0, 0, 3, 3] }
}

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

// Every mine that was ever on the track in the game, once each, by its id.
function minesPlaced(game: DrivenGame): MineOnTrack[] {
    const byId = new Map<string, MineOnTrack>()
    for (const state of [game.initial, ...game.steps.map((step) => step.after)]) {
        for (const mine of state.mineTrack) {
            if (mine !== null && !byId.has(mine.mineId)) {
                byId.set(mine.mineId, mine)
            }
        }
    }
    return [...byId.values()]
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
        'ends the $playerCount-player game (seed $seed) with its pinned winners and final victory points',
        (script) => {
            const final = played(script).final
            expect({
                winners: final.winningPlayerIds,
                vp: final.players.map((player) => player.vp)
            }).toEqual(PINNED[`${script.playerCount}:${script.seed}`])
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

    it.each(SCRIPTS)(
        'names each mine of the $playerCount-player game (seed $seed) after a card of its district not named before, never past the district’s cards (claim names)',
        (script) => {
            const mines = minesPlaced(played(script))
            expect(mines.length).toBeGreaterThan(script.playerCount * 3)
            for (const mine of mines) {
                expect(mine.claimNumber).toBeGreaterThanOrEqual(1)
                expect(mine.claimNumber).toBeLessThanOrEqual(CLAIMS_PER_DISTRICT[mine.districtId])
            }
            const names = mines.map((mine) => `${mine.districtId}:${mineClaimName(mine)}`)
            expect(new Set(names).size).toBe(names.length)
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'gives every mine of the $playerCount-player game (seed $seed) the same claim name when the game replays (claim names)',
        (script) => {
            const game = played(script)
            const again = driveGame(script.playerCount, script.seed)
            const named = (mines: MineOnTrack[]) =>
                mines.map((mine) => [mine.mineId, mineClaimName(mine)])
            expect(named(minesPlaced(again))).toEqual(named(minesPlaced(game)))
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
