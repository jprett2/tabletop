import { ActionSource } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    fillerMineTrack,
    hydrated,
    metadataOf,
    mine,
    railroad,
    runAction,
    seatIds,
    stateAt,
    type StateRecipe
} from '../testing/fixtures.js'
import { HydratedScoreMines } from './scoreMines.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const board = FIXTURE_BOARD
const LEADVILLE = board.districtHexId('leadville')
const ASPEN = board.districtHexId('aspen')

// Leadville (2 VP) holds one railroad, Aspen (3 VP) two, Silverton (5 VP) none; the filler mines'
// districts hold none either.
const TRACK = {
    [LEADVILLE]: ['railroad.purple' as const],
    [ASPEN]: ['railroad.purple' as const, 'railroad.red' as const]
}

// Dana holds two Leadville mines, Rhys an Aspen mine, Ann a Silverton mine.
const MINES = [
    mine('leadville', 'dana'),
    mine('aspen', 'rhys'),
    mine('silverton', 'ann'),
    mine('leadville', 'dana'),
    ...fillerMineTrack(seatIds(4)).slice(4)
]

function endingRound(recipe: StateRecipe = {}): HydratedColoradoMidlandGameState {
    const state = stateAt({
        machineState: MachineState.EndingRound,
        railroads: [railroad('railroad.purple'), railroad('railroad.red')],
        track: TRACK,
        mineTrack: MINES,
        ...recipe
    })
    state.turnManager.series = []
    state.activePlayerIds = []
    return state
}

function scoreMines(state: HydratedColoradoMidlandGameState): HydratedScoreMines {
    const action = new HydratedScoreMines({
        id: 'a',
        gameId: 'g',
        source: ActionSource.System,
        type: ActionType.ScoreMines
    })
    action.apply(state)
    return action
}

describe('scoring the mines (Score Mining VP; rules-interpretations: Scoring counts railroads)', () => {
    it('scores nothing for a mine whose district holds no railroad, and leaves it unmarked', () => {
        const state = endingRound()
        scoreMines(state)
        expect(state.getPlayerState('ann').vp).toBe(0)
        expect(state.mineTrack[2]).toEqual({ ...MINES[2], scored: false })
    })

    it('scores the claim’s value with one railroad, and double with two', () => {
        const state = endingRound({ mineTrack: [mine('aspen', 'rhys'), ...MINES.slice(1)] })
        scoreMines(state)
        // Aspen at the top with two railroads, and Aspen in position 2: 6 each.
        expect(state.getPlayerState('rhys').vp).toBe(12)
        const leadvilleOnly = endingRound({ track: { [LEADVILLE]: ['railroad.purple'] } })
        scoreMines(leadvilleOnly)
        expect(leadvilleOnly.getPlayerState('rhys').vp).toBe(0)
        expect(leadvilleOnly.getPlayerState('dana').vp).toBe(4)
    })

    it('scores each of a player’s mines, two of one district both counting', () => {
        const state = endingRound()
        scoreMines(state)
        expect(state.getPlayerState('dana').vp).toBe(4)
        expect(state.getPlayerState('rhys').vp).toBe(6)
        expect(state.getPlayerState('tovah').vp).toBe(0)
    })

    it('marks every mine that scored, for the closing step', () => {
        const state = endingRound()
        scoreMines(state)
        expect(state.mineTrack.map((position) => position?.scored)).toEqual([
            true,
            true,
            false,
            true,
            ...MINES.slice(4).map(() => false)
        ])
    })

    it('stores victory points past 40 as they are, the printed track’s wrap being display only', () => {
        const state = endingRound({ vp: { dana: 39, rhys: 58 } })
        scoreMines(state)
        expect(state.getPlayerState('dana').vp).toBe(43)
        expect(state.getPlayerState('rhys').vp).toBe(64)
    })

    it('records the round and each mine’s card and score, top to bottom, empty positions left out', () => {
        const state = endingRound({ mineTrack: [...MINES.slice(0, 3), null, ...MINES.slice(4)] })
        const action = scoreMines(state)
        expect(action.metadata?.round).toBe(1)
        expect(action.metadata?.scores.slice(0, 4)).toEqual([
            { position: 0, playerId: 'dana', districtId: 'leadville', claimNumber: 1, vp: 2 },
            { position: 1, playerId: 'rhys', districtId: 'aspen', claimNumber: 1, vp: 6 },
            { position: 2, playerId: 'ann', districtId: 'silverton', claimNumber: 1, vp: 0 },
            {
                position: 4,
                playerId: MINES[4].playerId,
                districtId: MINES[4].districtId,
                claimNumber: MINES[4].claimNumber,
                vp: 0
            }
        ])
        expect(action.metadata?.scores).toHaveLength(MINES.length - 1)
    })

    it('runs by itself once the last player in turn order has taken their action', () => {
        // No railroad is started, so nothing fits Tovah's Build and she finishes it.
        const state = stateAt({ turnPlayerId: 'tovah', track: TRACK, mineTrack: MINES })
        const opened = hydrated(
            runAction(state, { type: ActionType.Build, playerId: 'tovah' }).after
        )
        const run = runAction(opened, { type: ActionType.FinishBuild, playerId: 'tovah' })
        expect(run.processed.map((action) => action.type).slice(0, 2)).toEqual([
            ActionType.FinishBuild,
            ActionType.ScoreMines
        ])
        expect(metadataOf(run.processed[1])).toMatchObject({ round: 1 })
        const after = hydrated(run.after)
        expect(after.getPlayerState('dana').vp).toBe(4)
    })

    it('does not run while players in the turn order have still to act', () => {
        const state = stateAt({ turnPlayerId: 'ann' })
        const opened = hydrated(runAction(state, { type: ActionType.Build, playerId: 'ann' }).after)
        const run = runAction(opened, { type: ActionType.FinishBuild, playerId: 'ann' })
        expect(run.processed.map((action) => action.type)).toEqual([ActionType.FinishBuild])
        expect(hydrated(run.after).machineState).toBe(MachineState.ChoosingAction)
    })
})
