import { ActionSource, assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import type { ClaimId } from '../data/claims.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState, MineOnTrack } from '../model/gameState.js'
import {
    claimsOf,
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
const [AT_ONE, AT_TWO, , , AT_FIVE] = TRACK
const [SILVERTON_1, SILVERTON_2] = claimsOf('silverton')

function choosing(recipe: StateRecipe = {}): HydratedColoradoMidlandGameState {
    return stateAt({
        railroads: [railroad('railroad.purple')],
        track: {},
        mineTrack: TRACK,
        holdings: { dana: [SILVERTON_1, SILVERTON_2] },
        ...recipe
    })
}

function shutDownAction(claimId: ClaimId, replacementClaimId?: ClaimId, playerId = 'dana') {
    return new HydratedShutDownMine({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.ShutDownMine,
        playerId,
        claimId,
        ...(replacementClaimId === undefined ? {} : { replacementClaimId })
    })
}

function shutDown(
    state: HydratedColoradoMidlandGameState,
    claimId: ClaimId,
    replacementClaimId?: ClaimId,
    playerId = 'dana'
) {
    return runAction(state, {
        type: ActionType.ShutDownMine,
        playerId,
        claimId,
        ...(replacementClaimId === undefined ? {} : { replacementClaimId })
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
        const after = hydrated(shutDown(state, AT_ONE.claimId, SILVERTON_1).after)
        expect(after.mineTrack).toEqual([...TRACK.slice(1), mine(SILVERTON_1, 'dana')])
        expect(after.discards).toEqual([AT_ONE.claimId])
        expect(after.getPlayerState('dana').holdings).toEqual([SILVERTON_2])
    })

    it('leaves the mines above in place and keeps the order of those below', () => {
        const after = hydrated(shutDown(choosing(), AT_FIVE.claimId, SILVERTON_2).after)
        expect(after.mineTrack).toEqual([
            ...TRACK.slice(0, 4),
            ...TRACK.slice(5),
            mine(SILVERTON_2, 'dana')
        ])
        expect(mineAt(after, 0)).toEqual(AT_ONE)
    })

    it('records where the mine was and where its replacement went, counted from the top', () => {
        const run = shutDown(choosing(), AT_FIVE.claimId, SILVERTON_2)
        expect(run.processed.map(metadataOf)).toEqual([
            { position: 4, replacementPosition: TRACK.length - 1, triggersMet: [] }
        ])
    })

    it('is the whole action: the turn passes on', () => {
        const after = hydrated(shutDown(choosing(), AT_ONE.claimId, SILVERTON_1).after)
        expect(after.machineState).toBe(MachineState.ChoosingAction)
        expect(after.turnManager.currentTurn()?.playerId).toBe('rhys')
    })

    it('refuses a player whose turn it is not', () => {
        expect(shutDownAction(AT_TWO.claimId, undefined, 'rhys').verdict(choosing())).toEqual({
            legal: false,
            reason: 'not-your-turn'
        })
    })

    it('refuses another player’s mine, or a claim not on the track', () => {
        const state = choosing()
        expect(shutDownAction(AT_TWO.claimId, SILVERTON_1).verdict(state)).toEqual({
            legal: false,
            reason: 'not-own-mine'
        })
        expect(shutDownAction(SILVERTON_2, SILVERTON_1).verdict(state)).toEqual({
            legal: false,
            reason: 'not-own-mine'
        })
        expect(() => shutDown(state, AT_TWO.claimId, SILVERTON_1)).toThrow(/not valid/)
    })

    it('refuses a replacement not in the player’s Holdings, and a missing one while they hold claims', () => {
        const state = choosing()
        const [ASPEN_1] = claimsOf('aspen')
        expect(shutDownAction(AT_ONE.claimId, ASPEN_1).verdict(state)).toEqual({
            legal: false,
            reason: 'replacement-not-in-holdings'
        })
        expect(shutDownAction(AT_ONE.claimId).verdict(state)).toEqual({
            legal: false,
            reason: 'replacement-required'
        })
        expect(() => shutDown(state, AT_ONE.claimId)).toThrow(/not valid/)
    })

    it('leaves the lowest position empty and records the trigger when the Holdings are empty', () => {
        const run = shutDown(choosing({ holdings: { dana: [] } }), AT_ONE.claimId)
        const after = hydrated(run.after)
        expect(after.mineTrack).toEqual([...TRACK.slice(1), null])
        expect(after.endTriggers).toEqual(['empty-holdings'])
        expect(run.processed.map(metadataOf)).toEqual([
            { position: 0, triggersMet: ['empty-holdings'] }
        ])
    })

    it('fills the position just below the last mine when the track already has a gap', () => {
        const gapped = choosing({
            mineTrack: [...TRACK.slice(1), null],
            holdings: { dana: [SILVERTON_1] },
            endTriggers: ['empty-holdings']
        })
        const after = hydrated(shutDown(gapped, AT_FIVE.claimId, SILVERTON_1).after)
        expect(after.mineTrack).toEqual([
            ...TRACK.slice(1, 4),
            ...TRACK.slice(5),
            mine(SILVERTON_1, 'dana'),
            null
        ])
        expect(after.endTriggers).toEqual(['empty-holdings'])
    })

    it('can be undone', () => {
        const run = shutDown(choosing(), AT_ONE.claimId, SILVERTON_1)
        expect(undoRun(run)).toEqual(run.before)
    })
})
