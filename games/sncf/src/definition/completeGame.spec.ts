import {
    assert,
    GameAction,
    GameResult,
    reportGameProgress,
    validateGameResult
} from '@tabletop/common'
import { Compile } from 'typebox/compile'
import { describe, expect, it, vi } from 'vitest'
import { isEndGame, type EndGame } from '../actions/endGame.js'
import {
    HydratedSncfGameState,
    SncfGameStateValidator,
    type SncfGameState
} from '../model/gameState.js'
import type { EndTrigger } from '../rules/endOfGame.js'
import { emptyBoxCount } from '../rules/supply.js'
import { rankBySeatFromLocomotive, scoreOf } from '../rules/scoring.js'
import { FIXTURE_MARSEILLE_HEX } from '../testing/fixtureMap.js'
import { engine } from '../testing/fixtures.js'
import { cubeAccountingErrors } from '../testing/invariants.js'
import { driveGame, type DriverHabit, type DrivenGame } from '../testing/testDriver.js'
import { ActionType } from './actions.js'
import { SncfRuntime } from './runtime.js'
import { MachineState } from './states.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

// A driven game takes well under a second alone; other suites on the machine slow it.
const GAME_TIMEOUT = 30_000

type Script = { playerCount: number; habit: DriverHabit; seed: number }

// Every player count with each habit: 'cities' games reach Marseille, 'boxes' games empty boxes.
const SCRIPTS: Script[] = [3, 4, 5, 6].flatMap((playerCount) =>
    (['cities', 'boxes'] as const).map((habit, index) => ({
        playerCount,
        habit,
        seed: playerCount * 10 + index
    }))
)

const games = new Map<string, DrivenGame>()

function played({ playerCount, habit, seed }: Script): DrivenGame {
    const key = `${playerCount}:${habit}:${seed}`
    const game = games.get(key) ?? driveGame(playerCount, seed, habit)
    games.set(key, game)
    return game
}

function endGameOf({ steps }: DrivenGame): EndGame {
    const last = steps.at(-1)?.processed.at(-1)
    assert(isEndGame(last), 'The game ends with the end of the game')
    return last
}

// What a server keeps: the setup state and the user actions as submitted, through JSON.
const GameActionValidator = Compile(GameAction)
function persisted(game: DrivenGame): { initial: SncfGameState; actions: GameAction[] } {
    const record: unknown = JSON.parse(
        JSON.stringify({ initial: game.initial, actions: game.steps.map((step) => step.submitted) })
    )
    assert(typeof record === 'object' && record !== null, 'The record reads back')
    const initial = 'initial' in record ? record.initial : undefined
    const actions = 'actions' in record ? record.actions : undefined
    assert(SncfGameStateValidator.Check(initial), 'The setup state reads back')
    assert(Array.isArray(actions), 'The user actions read back')
    const userActions = actions.filter((action) => GameActionValidator.Check(action))
    expect(userActions).toHaveLength(actions.length)
    return { initial, actions: userActions }
}

// A cascade as the rules see it: the wall-clock stamps and undo bookkeeping are the engine's.
function cascadeOf(processed: readonly GameAction[]) {
    return processed.map((action) => ({
        type: action.type,
        playerId: action.playerId,
        index: action.index,
        metadata: 'metadata' in action ? action.metadata : undefined
    }))
}

// Each state the engine writes gets a new id; no rule reads it.
function withoutId({ id: _id, ...state }: SncfGameState) {
    return state
}

function turnsStarted(state: SncfGameState): number {
    const ended = Object.values(state.turnManager.turnCounts).reduce((sum, count) => sum + count, 0)
    return ended + (state.turnManager.series.some((turn) => turn.end === undefined) ? 1 : 0)
}

describe.each(SCRIPTS)(
    'a test-driver game on France: $playerCount seats, $habit, seed $seed (The Turn, End of the Game)',
    (script) => {
        it(
            'plays from setup to the end without error, every cube accounted for after every action',
            () => {
                const game = played(script)
                const { final, steps } = game
                expect(final.machineState).toBe(MachineState.EndOfGame)
                expect(final.result).toBe(GameResult.Win)
                expect(final.winningPlayerIds).toHaveLength(1)
                expect(() => validateGameResult(final)).not.toThrow()
                const history = steps.flatMap((step) => step.processed)
                expect(history.filter((action) => isEndGame(action))).toHaveLength(1)
                expect(history.at(-1)?.type).toBe(ActionType.EndGame)
                for (const step of steps) {
                    expect(cubeAccountingErrors(step.after)).toEqual([])
                }
                expect(reportGameProgress(SncfRuntime, final)).toMatchObject({ final: true })
            },
            GAME_TIMEOUT
        )

        it(
            'ends by Marseille or five empty boxes, as the final table shows, never by the safeguard',
            () => {
                const game = played(script)
                const triggers: readonly EndTrigger[] = endGameOf(game).metadata?.triggers ?? []
                expect(triggers.length).toBeGreaterThan(0)
                expect(triggers).not.toContain('no-action')
                expect(triggers.includes('marseille')).toBe(
                    (game.final.track[FIXTURE_MARSEILLE_HEX] ?? []).length > 0
                )
                expect(triggers.includes('empty-boxes')).toBe(emptyBoxCount(game.final) >= 5)
            },
            GAME_TIMEOUT
        )

        it(
            'scores each seat by its revealed holdings, the winner ranked first by score and then by seat after the Locomotive',
            () => {
                const game = played(script)
                const final = new HydratedSncfGameState(game.final)
                const scores = Object.fromEntries(
                    final.turnManager.turnOrder.map((playerId) => [
                        playerId,
                        scoreOf(final, playerId)
                    ])
                )
                expect(endGameOf(game).metadata?.scores).toEqual(
                    final.turnManager.turnOrder.map((playerId) =>
                        expect.objectContaining({ playerId, score: scores[playerId] })
                    )
                )
                expect(final.winningPlayerIds).toEqual(
                    rankBySeatFromLocomotive(final, scores).slice(0, 1)
                )
            },
            GAME_TIMEOUT
        )

        it(
            'decides every action from the deciding seat’s own guarded view, which offers what the canonical state offers',
            () => {
                const { steps } = played(script)
                for (const step of steps) {
                    expect(step.offeredOnView).toEqual(step.offeredCanonical)
                    expect(step.offeredOnView).toContain(step.submitted.type)
                }
            },
            GAME_TIMEOUT
        )

        it(
            'lets each seat’s own client apply its actions to its view as the host does, waiting for the host only at the end',
            () => {
                const { steps } = played(script)
                expect(steps.slice(0, -1).map((step) => step.optimistic)).toEqual(
                    steps.slice(0, -1).map(() => 'same')
                )
                expect(steps.at(-1)?.optimistic).toBe('waits-for-host')
            },
            GAME_TIMEOUT
        )

        it(
            'records each action’s turn from the turn manager',
            () => {
                const { steps } = played(script)
                for (const step of steps) {
                    const turn = turnsStarted(step.before)
                    expect(cascadeOf(step.processed).map((action) => action.metadata)).toEqual(
                        step.processed.map(() => expect.objectContaining({ turn }))
                    )
                }
                expect(turnsStarted(steps.at(-1)?.after ?? played(script).initial)).toBe(
                    endGameOf(played(script)).metadata?.turn
                )
            },
            GAME_TIMEOUT
        )

        it(
            'replays identically from the setup state and the actions as submitted',
            () => {
                const game = played(script)
                const { initial, actions } = persisted(game)
                let state: SncfGameState = initial
                for (const [index, action] of actions.entries()) {
                    const { updatedState, processedActions } = engine.executeCanonicalAction({
                        game: game.game,
                        state,
                        action
                    })
                    expect(cascadeOf(processedActions)).toEqual(
                        cascadeOf(game.steps[index]?.processed ?? [])
                    )
                    assert(SncfGameStateValidator.Check(updatedState), 'The replay stays canonical')
                    state = updatedState
                }
                expect(withoutId(state)).toEqual(withoutId(game.final))
            },
            GAME_TIMEOUT
        )
    }
)

describe('test-driver games across player counts (End of the Game, France)', () => {
    it(
        'reach both of France’s end conditions',
        () => {
            const triggers = SCRIPTS.flatMap(
                (script) => endGameOf(played(script)).metadata?.triggers ?? []
            )
            expect(triggers).toContain('marseille')
            expect(triggers).toContain('empty-boxes')
        },
        GAME_TIMEOUT
    )
})
