import { ActionSource, type GameAction } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { ColoradoMidlandGameState } from '../model/gameState.js'
import { driveGame, type DrivenGame } from '../testing/driver.js'
import { engine, hydrated, metadataOf } from '../testing/fixtures.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

// A seed whose three-player game plays two whole rounds before any end condition is met.
const SEED = 3

function roundOf(state: ColoradoMidlandGameState): number | undefined {
    return hydrated(state).roundManager.currentRound?.number
}

// Setup and two rounds, through each round's end and refills, into the third round.
function twoRounds(): DrivenGame {
    return driveGame(3, SEED, (state) => roundOf(state) === 3)
}

function statesVisited(walk: DrivenGame): MachineState[] {
    return [walk.initial, ...walk.steps.map((step) => step.after)].map(
        (state) => hydrated(state).machineState
    )
}

function ofType(history: readonly GameAction[], type: ActionType): GameAction[] {
    return history.filter((action) => action.type === type)
}

describe('a walk through setup and two rounds (machine states and round flow)', () => {
    it('plays setup, two rounds with their ends and refills, and opens the third round', () => {
        const walk = twoRounds()
        expect(walk.final.result).toBeUndefined()
        expect(roundOf(walk.final)).toBe(3)
        expect(hydrated(walk.final).machineState).toBe(MachineState.ChoosingAction)
        expect(new Set(statesVisited(walk))).toEqual(
            new Set([
                MachineState.ChoosingFirstRailroad,
                MachineState.FillingMineTrack,
                MachineState.ChoosingAction,
                MachineState.Building,
                MachineState.ReplacingMines
            ])
        )
        expect(ofType(walk.history, ActionType.ScoreMines).map(metadataOf)).toMatchObject([
            { round: 1 },
            { round: 2 }
        ])
        expect(ofType(walk.history, ActionType.CloseMines)).toHaveLength(2)
        expect(ofType(walk.history, ActionType.EndRound).map(metadataOf)).toEqual([
            { round: 1, firstPlayerId: 'rhys' },
            { round: 2, firstPlayerId: 'ann' }
        ])
    })

    it('has each player act once a round, from the First Player clockwise', () => {
        const walk = twoRounds()
        const actions = walk.steps
            .filter((step) => hydrated(step.before).machineState === MachineState.ChoosingAction)
            .map((step) => [roundOf(step.before), step.input.playerId])
        expect(actions).toEqual([
            [1, 'dana'],
            [1, 'rhys'],
            [1, 'ann'],
            [2, 'rhys'],
            [2, 'ann'],
            [2, 'dana']
        ])
    })

    it('refills the track by the players’ own choices, in Replacement Order', () => {
        const walk = twoRounds()
        const refills = walk.steps.filter(
            (step) => hydrated(step.before).machineState === MachineState.ReplacingMines
        )
        expect(refills.length).toBeGreaterThan(0)
        for (const refill of refills) {
            expect(refill.input.type).toBe(ActionType.PlaceClaim)
            expect(refill.processed[0]?.source).toBe(ActionSource.User)
        }
        for (const closing of ofType(walk.history, ActionType.CloseMines)) {
            expect(metadataOf(closing)).toMatchObject({ replacementOrder: expect.any(Array) })
        }
        for (const player of hydrated(walk.final).players) {
            const mines = hydrated(walk.final).mineTrack.filter(
                (mine) => mine?.playerId === player.playerId
            )
            expect(mines.length).toBeLessThanOrEqual(3)
        }
    })

    it('records on every action the round it was taken in', () => {
        const walk = twoRounds()
        for (const step of walk.steps) {
            for (const action of step.processed) {
                expect(metadataOf(action)).toMatchObject({ round: roundOf(step.before) })
            }
        }
    })

    it('can undo any player’s action, with what it set off, within their own turn', () => {
        const walk = twoRounds()
        for (const step of walk.steps) {
            const undone = step.processed
                .toReversed()
                .reduce(
                    (state, action) => engine.undoProcessedAction({ state, action }),
                    step.after
                )
            expect(undone).toEqual(step.before)
        }
    })
})
