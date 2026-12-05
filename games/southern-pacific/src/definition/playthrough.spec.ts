import { describe, expect, it } from 'vitest'
import { GameEngine, GameResult, assertExists, validateGameResult } from '@tabletop/common'
import { isEndRound } from '../actions/endRound.js'
import { HydratedSpGameState } from '../model/gameState.js'
import { winnerId } from '../model/standings.js'
import {
    SHARE_SELLING,
    TRACK_LAYING,
    playThrough,
    type PlayStyle,
    type Playthrough
} from '../testing/randomPlay.js'
import { ActionType } from './actions.js'
import { SpApiActions } from './apiActions.js'
import { SpRuntime } from './runtime.js'
import { MachineState } from './states.js'

const engine = new GameEngine(SpRuntime)

type Run = { count: number; masterSeed: string; moveSeed: number; style: PlayStyle }

const STYLES: readonly PlayStyle[] = [SHARE_SELLING, TRACK_LAYING]

// Two seeds of each style for each player count.
const RUNS: readonly Run[] = [3, 4, 5].flatMap((count) =>
    [0, 1, 2, 3].map((index) => ({
        count,
        masterSeed: `${count}${index}`.padStart(32, '0'),
        moveSeed: count * 100 + index,
        style: STYLES[index % STYLES.length]
    }))
)

// Each seeded game replays and undoes several hundred actions, comparing whole states at every
// step: about a second on its own, several times that while the monorepo builds beside it.
const SEEDED_GAME_TIMEOUT_MS = 30_000

const played = new Map<Run, Playthrough>()

function play(run: Run): Playthrough {
    const known = played.get(run)
    if (known !== undefined) {
        return known
    }
    const playthrough = playThrough(run.count, run.masterSeed, run.moveSeed, run.style)
    played.set(run, playthrough)
    return playthrough
}

function finalEndCheck(playthrough: Playthrough) {
    const endRound = playthrough.history.map(({ action }) => action).findLast(isEndRound)
    assertExists(endRound, 'The game ended at an end check')
    assertExists(endRound.metadata, 'The end check is recorded')
    return endRound.metadata
}

describe.each(RUNS)(
    'a seeded $count-player game (master seed $masterSeed, moves $moveSeed)',
    (run) => {
        it('plays to the end check that ends it and declares the richest player the winner', () => {
            const { final } = play(run)
            expect(final.machineState).toBe(MachineState.EndOfGame)
            expect(final.result).toBe(GameResult.Win)
            expect(() => validateGameResult(final)).not.toThrow()
            expect(final.activePlayerIds).toEqual([])

            const endCheck = finalEndCheck(play(run))
            expect(endCheck.gameEnds).toBe(true)
            const hydrated = new HydratedSpGameState(final)
            expect(endCheck.railroadsOutOfCubes).toEqual(hydrated.railroadsOutOfCubes())
            expect(endCheck.allSharesHeld).toBe(hydrated.allSharesHeld())

            const scores = SpRuntime.scoring.finalScores(final)
            const best = Math.max(...Object.values(scores))
            expect(final.winningPlayerIds).toEqual([winnerId(hydrated)])
            expect(scores[final.winningPlayerIds[0]]).toBe(best)
        })

        it('plays the same game again from the same seeds', () => {
            const again = playThrough(run.count, run.masterSeed, run.moveSeed, run.style)
            const first = play(run).final
            expect({ ...again.final, id: first.id }).toEqual(first)
        })

        it('replays every processed action from history, and undoes each back to the start', () => {
            const { game, initial, history, final } = play(run)
            for (const [index, { action, before }] of history.entries()) {
                const replayed = engine.applyProcessedAction({ game, state: before, action })
                expect(replayed).toEqual(history[index + 1]?.before ?? final)
            }
            let undone = final
            for (const { action, before } of history.toReversed()) {
                undone = engine.undoProcessedAction({ state: undone, action })
                expect(undone).toEqual(before)
            }
            expect(undone).toEqual(initial)
        })
    },
    SEEDED_GAME_TIMEOUT_MS
)

describe('the seeded games together', () => {
    it('reach each end condition at least once: a railroad with every cube placed, and every share held', () => {
        const endChecks = RUNS.map((run) => finalEndCheck(play(run)))
        expect(endChecks.some((check) => check.railroadsOutOfCubes.length > 0)).toBe(true)
        expect(endChecks.some((check) => check.allSharesHeld)).toBe(true)
    })

    it('play and replay every registered action', () => {
        const types = new Set(
            RUNS.flatMap((run) => play(run).history.map(({ action }) => action.type))
        )
        expect([...types].toSorted()).toEqual(Object.values(ActionType).toSorted())
        expect(Object.keys(SpApiActions).toSorted()).toEqual(Object.values(ActionType).toSorted())
    })
})
