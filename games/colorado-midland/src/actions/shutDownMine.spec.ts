import { ActionSource, assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import type { DistrictId } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState, MineOnTrack } from '../model/gameState.js'
import {
    fillerMineTrack,
    hydrated,
    metadataOf,
    mine,
    railroad,
    runAction,
    seatIds,
    stateAt,
    undoRun,
    validActions,
    type StateRecipe
} from '../testing/fixtures.js'
import { HydratedShutDownMine } from './shutDownMine.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

// Filler mines owned seat by seat: Dana holds positions 1, 5 and 9.
const TRACK = fillerMineTrack(seatIds(4))
const [AT_ONE] = TRACK

function choosing(recipe: StateRecipe = {}): HydratedColoradoMidlandGameState {
    return stateAt({
        railroads: [railroad('railroad.purple')],
        track: {},
        mineTrack: TRACK,
        holdings: { dana: { silverton: 2 } },
        ...recipe
    })
}

function shutDownAction(position: number, replacementDistrictId?: DistrictId, playerId = 'dana') {
    return new HydratedShutDownMine({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.ShutDownMine,
        playerId,
        position,
        ...(replacementDistrictId === undefined ? {} : { replacementDistrictId })
    })
}

function shutDown(
    state: HydratedColoradoMidlandGameState,
    position: number,
    replacementDistrictId?: DistrictId,
    playerId = 'dana'
) {
    return runAction(state, {
        type: ActionType.ShutDownMine,
        playerId,
        position,
        ...(replacementDistrictId === undefined ? {} : { replacementDistrictId })
    })
}

function mineAt(state: HydratedColoradoMidlandGameState, index: number): MineOnTrack {
    const position = state.mineTrack[index]
    assertExists(position, `No mine at position ${index + 1}`)
    return position
}

describe('shutting down a mine (Shut Down a Mine; rules-interpretations: Shut down)', () => {
    it('is offered to a player with a mine of theirs on the track', () => {
        expect(validActions(choosing(), 'dana')).toContain(ActionType.ShutDownMine)
    })

    it('is unavailable without a mine of one’s own on the track', () => {
        const othersOnly = choosing({
            mineTrack: TRACK.map((position) =>
                position.playerId === 'dana' ? { ...position, playerId: 'rhys' } : position
            )
        })
        expect(validActions(othersOnly, 'dana')).not.toContain(ActionType.ShutDownMine)
        expect(validActions(othersOnly, 'dana')).toContain(ActionType.Build)
    })

    it('discards the mine, moves every mine below it up one, and puts the replacement in the lowest position', () => {
        const state = choosing()
        const after = hydrated(shutDown(state, 0, 'silverton').after)
        expect(after.mineTrack).toEqual([...TRACK.slice(1), mine('silverton', 'dana')])
        expect(after.discards).toEqual({ [AT_ONE.districtId]: 1 })
        expect(after.getPlayerState('dana').holdings).toEqual({ silverton: 1 })
    })

    it('leaves the mines above in place and keeps the order of those below', () => {
        const after = hydrated(shutDown(choosing(), 4, 'silverton').after)
        expect(after.mineTrack).toEqual([
            ...TRACK.slice(0, 4),
            ...TRACK.slice(5),
            mine('silverton', 'dana')
        ])
        expect(mineAt(after, 0)).toEqual(AT_ONE)
    })

    it('takes the mine at the position named: of two alike mines, the lower goes and the upper stays (rules-interpretations: A mine named by its position)', () => {
        const twoAlike = TRACK.map((position, index) => (index === 4 ? AT_ONE : position))
        const after = hydrated(shutDown(choosing({ mineTrack: twoAlike }), 4, 'silverton').after)
        expect(after.mineTrack).toEqual([
            ...twoAlike.slice(0, 4),
            ...twoAlike.slice(5),
            mine('silverton', 'dana')
        ])
    })

    it('records the round, the district shut down and where its replacement went, counted from the top', () => {
        const run = shutDown(choosing(), 4, 'silverton')
        expect(run.processed.map(metadataOf)).toEqual([
            {
                round: 1,
                districtId: TRACK[4].districtId,
                replacementPosition: TRACK.length - 1,
                triggersMet: []
            }
        ])
    })

    it('is the whole action: the turn passes on', () => {
        const after = hydrated(shutDown(choosing(), 0, 'silverton').after)
        expect(after.machineState).toBe(MachineState.ChoosingAction)
        expect(after.turnManager.currentTurn()?.playerId).toBe('rhys')
    })

    it('refuses a player whose turn it is not', () => {
        expect(shutDownAction(1, undefined, 'rhys').verdict(choosing())).toEqual({
            legal: false,
            reason: 'not-your-turn'
        })
    })

    it('refuses another player’s mine, an empty position, or a position off the track', () => {
        const state = choosing({ mineTrack: [...TRACK.slice(1), null] })
        expect(shutDownAction(0, 'silverton').verdict(state)).toEqual({
            legal: false,
            reason: 'not-own-mine'
        })
        expect(shutDownAction(TRACK.length - 1, 'silverton').verdict(state)).toEqual({
            legal: false,
            reason: 'not-own-mine'
        })
        expect(shutDownAction(TRACK.length, 'silverton').verdict(state)).toEqual({
            legal: false,
            reason: 'not-own-mine'
        })
        expect(shutDownAction(3, 'silverton').verdict(state)).toEqual({
            legal: true,
            mine: TRACK[4]
        })
        expect(() => shutDown(state, 0, 'silverton')).toThrow(/not valid/)
    })

    it('refuses a replacement not in the player’s Holdings, and a missing one while they hold claims', () => {
        const state = choosing()
        expect(shutDownAction(0, 'aspen').verdict(state)).toEqual({
            legal: false,
            reason: 'replacement-not-in-holdings'
        })
        expect(shutDownAction(0).verdict(state)).toEqual({
            legal: false,
            reason: 'replacement-required'
        })
        expect(() => shutDown(state, 0)).toThrow(/not valid/)
    })

    it('leaves the lowest position empty and records the trigger when the Holdings are empty', () => {
        const run = shutDown(choosing({ holdings: { dana: {} } }), 0)
        const after = hydrated(run.after)
        expect(after.mineTrack).toEqual([...TRACK.slice(1), null])
        expect(after.endTriggers).toEqual(['empty-holdings'])
        expect(run.processed.map(metadataOf)).toEqual([
            { round: 1, districtId: AT_ONE.districtId, triggersMet: ['empty-holdings'] }
        ])
    })

    it('fills the position just below the last mine when the track already has a gap', () => {
        const gapped = choosing({
            mineTrack: [...TRACK.slice(1), null],
            holdings: { dana: { silverton: 1 } },
            endTriggers: ['empty-holdings']
        })
        // Dana's mine from position 5 now sits at position 4.
        const after = hydrated(shutDown(gapped, 3, 'silverton').after)
        expect(after.mineTrack).toEqual([
            ...TRACK.slice(1, 4),
            ...TRACK.slice(5),
            mine('silverton', 'dana'),
            null
        ])
        expect(after.endTriggers).toEqual(['empty-holdings'])
    })

    it('can be undone', () => {
        const run = shutDown(choosing(), 0, 'silverton')
        expect(undoRun(run)).toEqual(run.before)
    })
})
