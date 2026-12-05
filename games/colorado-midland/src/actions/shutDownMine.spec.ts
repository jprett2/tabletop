import { ActionSource, assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { coloradoBoard, type DistrictId } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState, MineOnTrack } from '../model/gameState.js'
import { endTriggersAtRoundEnd } from '../rules/endOfGame.js'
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
import { placedMine } from '../testing/placedMine.js'
import { HydratedShutDownMine } from './shutDownMine.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

// Filler mines owned seat by seat: Dana holds positions 1, 5 and 9.
const TRACK = fillerMineTrack(seatIds(4))
const [AT_ONE] = TRACK
const AT_FIVE = TRACK[4]

function choosing(recipe: StateRecipe = {}): HydratedColoradoMidlandGameState {
    return stateAt({
        railroads: [railroad('railroad.purple')],
        track: {},
        mineTrack: TRACK,
        holdings: { dana: { silverton: 2 } },
        ...recipe
    })
}

function shutDownAction(mineId: string, replacementDistrictId?: DistrictId, playerId = 'dana') {
    return new HydratedShutDownMine({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.ShutDownMine,
        playerId,
        mineId,
        ...(replacementDistrictId === undefined ? {} : { replacementDistrictId })
    })
}

function shutDown(
    state: HydratedColoradoMidlandGameState,
    mineId: string,
    replacementDistrictId?: DistrictId,
    playerId = 'dana'
) {
    return runAction(state, {
        type: ActionType.ShutDownMine,
        playerId,
        mineId,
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
        const after = hydrated(shutDown(state, AT_ONE.mineId, 'silverton').after)
        expect(after.mineTrack).toMatchObject([...TRACK.slice(1), placedMine('silverton', 'dana')])
        expect(after.discards).toEqual({ [AT_ONE.districtId]: 1 })
        expect(after.getPlayerState('dana').holdings).toEqual({ silverton: 1 })
    })

    it('leaves the mines above in place and keeps the order of those below', () => {
        const after = hydrated(shutDown(choosing(), AT_FIVE.mineId, 'silverton').after)
        expect(after.mineTrack).toMatchObject([
            ...TRACK.slice(0, 4),
            ...TRACK.slice(5),
            placedMine('silverton', 'dana')
        ])
        expect(mineAt(after, 0)).toEqual(AT_ONE)
    })

    it('takes the mine named by its id: of two alike mines, the lower goes and the upper stays (rules-interpretations: A mine named by its id)', () => {
        const lower = mine(AT_ONE.districtId, AT_ONE.playerId)
        const twoAlike = TRACK.map((position, index) => (index === 4 ? lower : position))
        const after = hydrated(
            shutDown(choosing({ mineTrack: twoAlike }), lower.mineId, 'silverton').after
        )
        expect(after.mineTrack).toMatchObject([
            ...twoAlike.slice(0, 4),
            ...twoAlike.slice(5),
            placedMine('silverton', 'dana')
        ])
        expect(mineAt(after, 0)).toEqual(AT_ONE)
    })

    it('gives the replacement a new id from the public stream, the same each time from the same position', () => {
        const state = choosing()
        const first = hydrated(shutDown(state, AT_ONE.mineId, 'silverton').after)
        const again = hydrated(shutDown(state, AT_ONE.mineId, 'silverton').after)
        const replacement = mineAt(first, TRACK.length - 1)
        expect(TRACK.map((position) => position.mineId)).not.toContain(replacement.mineId)
        expect(mineAt(again, TRACK.length - 1).mineId).toBe(replacement.mineId)
        expect(first.prng.invocations).toBeGreaterThan(state.prng.invocations)
    })

    it('records the round, where the mine sat, its district and card, and where its replacement went and which card it is, counted from the top', () => {
        const run = shutDown(choosing(), AT_FIVE.mineId, 'silverton')
        const silvertonsOnTrack = TRACK.filter((mine) => mine.districtId === 'silverton').length
        expect(run.processed.map(metadataOf)).toEqual([
            {
                round: 1,
                position: 4,
                districtId: AT_FIVE.districtId,
                claimNumber: AT_FIVE.claimNumber,
                replacementPosition: TRACK.length - 1,
                replacementClaimNumber: silvertonsOnTrack + 1,
                triggersMet: []
            }
        ])
    })

    it('is the whole action: the turn passes on', () => {
        const after = hydrated(shutDown(choosing(), AT_ONE.mineId, 'silverton').after)
        expect(after.machineState).toBe(MachineState.ChoosingAction)
        expect(after.turnManager.currentTurn()?.playerId).toBe('rhys')
    })

    it('refuses a player whose turn it is not', () => {
        expect(shutDownAction(TRACK[1].mineId, undefined, 'rhys').verdict(choosing())).toEqual({
            legal: false,
            reason: 'not-your-turn'
        })
    })

    it('refuses another player’s mine, and an id not on the track', () => {
        const state = choosing({ mineTrack: [...TRACK.slice(1), null] })
        expect(shutDownAction(TRACK[1].mineId, 'silverton').verdict(state)).toEqual({
            legal: false,
            reason: 'not-own-mine'
        })
        expect(shutDownAction(AT_ONE.mineId, 'silverton').verdict(state)).toEqual({
            legal: false,
            reason: 'mine-not-on-track'
        })
        expect(shutDownAction(AT_FIVE.mineId, 'silverton').verdict(state)).toEqual({
            legal: true,
            mine: AT_FIVE
        })
        expect(() => shutDown(state, AT_ONE.mineId, 'silverton')).toThrow(/not valid/)
        expect(() => shutDown(state, TRACK[1].mineId, 'silverton')).toThrow(/not valid/)
    })

    it('refuses a replacement not in the player’s Holdings, and a missing one while they hold claims', () => {
        const state = choosing()
        expect(shutDownAction(AT_ONE.mineId, 'aspen').verdict(state)).toEqual({
            legal: false,
            reason: 'replacement-not-in-holdings'
        })
        expect(shutDownAction(AT_ONE.mineId).verdict(state)).toEqual({
            legal: false,
            reason: 'replacement-required'
        })
        expect(() => shutDown(state, AT_ONE.mineId)).toThrow(/not valid/)
    })

    it('leaves the lowest position empty and records the trigger when the Holdings are empty', () => {
        const run = shutDown(choosing({ holdings: { dana: {} } }), AT_ONE.mineId)
        const after = hydrated(run.after)
        expect(after.mineTrack).toEqual([...TRACK.slice(1), null])
        expect(run.processed.map(metadataOf)).toEqual([
            {
                round: 1,
                position: 0,
                districtId: AT_ONE.districtId,
                claimNumber: AT_ONE.claimNumber,
                triggersMet: ['empty-holdings']
            }
        ])
    })

    it('leaves empty Holdings to the end check, which reads them from the Holdings, not from the round’s recorded triggers', () => {
        const after = hydrated(shutDown(choosing({ holdings: { dana: {} } }), AT_ONE.mineId).after)
        expect(after.endTriggers).toEqual([])
        expect(endTriggersAtRoundEnd(coloradoBoard(), after)).toEqual(['empty-holdings'])
    })

    it('fills the position just below the last mine when the track already has a gap', () => {
        const gapped = choosing({
            mineTrack: [...TRACK.slice(1), null],
            holdings: { dana: { silverton: 1 } }
        })
        // Dana's mine from position 5 now sits at position 4.
        const after = hydrated(shutDown(gapped, AT_FIVE.mineId, 'silverton').after)
        expect(after.mineTrack).toMatchObject([
            ...TRACK.slice(1, 4),
            ...TRACK.slice(5),
            placedMine('silverton', 'dana'),
            null
        ])
    })

    it('can be undone', () => {
        const run = shutDown(choosing(), AT_ONE.mineId, 'silverton')
        expect(undoRun(run)).toEqual(run.before)
    })
})
