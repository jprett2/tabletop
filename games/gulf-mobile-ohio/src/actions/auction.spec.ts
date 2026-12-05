import { ActionSource, assertExists, createAction, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import {
    afterAll,
    metadataOf,
    runAction,
    runActions,
    stateAt,
    typesOf,
    validActions,
    type ActionRun,
    type StateRecipe
} from '../testing/fixtures.js'
import { DropOut, HydratedDropOut } from './dropOut.js'
import { HydratedPlaceBid, PlaceBid } from './placeBid.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const bid = (playerId: string, amount: number) => ({
    type: ActionType.PlaceBid,
    playerId,
    amount
})
const dropOut = (playerId: string) => ({ type: ActionType.DropOut, playerId })

const placeBid = (playerId: string, amount: number) =>
    new HydratedPlaceBid(createAction(PlaceBid, { playerId, amount, source: ActionSource.User }))
const dropOutAction = (playerId: string) =>
    new HydratedDropOut(createAction(DropOut, { playerId, source: ActionSource.User }))

// The share's award, the game's own action once one bidder is left.
function awardIn(runs: readonly ActionRun[]): GameAction {
    const award = runs
        .flatMap((run) => run.processed)
        .find((action) => action.type === ActionType.AwardShare)
    assertExists(award, 'The share was awarded')
    return award
}

// Dana, Rhys, Ann and Tovah, $30 each, Dana's turn: South Carolina's Charter share is up.
function charterAuction(recipe: StateRecipe = {}) {
    return stateAt({
        machineState: MachineState.Bidding,
        auction: { railroadId: 'south-sc', share: 'charter' },
        ...recipe
    })
}

describe('an auction (rules-interpretations: Auction order)', () => {
    it('opens with the current player alone, who must bid before anyone may drop out', () => {
        const state = charterAuction()
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(validActions(state, 'dana')).toEqual([ActionType.PlaceBid])
        expect(validActions(state, 'rhys')).toEqual([])
        expect(dropOutAction('dana').verdict(state)).toEqual({
            legal: false,
            reason: 'opener-must-bid'
        })
    })

    it('lets the opener win alone at $0 when everyone else drops out', () => {
        const runs = runActions(charterAuction(), [
            bid('dana', 0),
            dropOut('rhys'),
            dropOut('ann'),
            dropOut('tovah')
        ])
        const award = awardIn(runs)
        expect(award.playerId).toBe('dana')
        expect(metadataOf(award)).toEqual({
            turn: 1,
            railroadId: 'south-sc',
            share: 'charter',
            price: 0
        })
        expect(afterAll(runs).auction).toBeUndefined()
    })

    it('runs clockwise from the opener, each raise at least $1 over the high bid', () => {
        const state = afterAll(runActions(charterAuction({ turnPlayerId: 'ann' }), [bid('ann', 3)]))
        expect(state.activePlayerIds).toEqual(['tovah'])
        expect(placeBid('tovah', 3).verdict(state)).toEqual({ legal: false, reason: 'too-low' })
        expect(placeBid('dana', 4).verdict(state)).toEqual({
            legal: false,
            reason: 'not-your-bid'
        })
        const next = afterAll(runActions(state, [bid('tovah', 4)]))
        expect(next.activePlayerIds).toEqual(['dana'])
        expect(validActions(next, 'dana')).toEqual([ActionType.PlaceBid, ActionType.DropOut])
    })

    it('makes a drop-out final: the player is never asked again in that auction', () => {
        const runs = runActions(charterAuction(), [
            bid('dana', 6),
            dropOut('rhys'),
            bid('ann', 7),
            dropOut('tovah'),
            bid('dana', 8)
        ])
        const state = afterAll(runs)
        expect(state.activePlayerIds).toEqual(['ann'])
        const won = afterAll(runActions(state, [dropOut('ann')]))
        expect(won.shares['south-sc']?.charterHolderId).toBe('dana')
        expect(won.getPlayerState('dana').cash).toBe(22)
    })

    it('awards the share to the last one in, who pays the bid as the money for this build', () => {
        const runs = runActions(charterAuction(), [
            bid('dana', 6),
            bid('rhys', 9),
            dropOut('ann'),
            dropOut('tovah'),
            dropOut('dana')
        ])
        const award = awardIn(runs)
        expect(award.playerId).toBe('rhys')
        expect(metadataOf(award)).toEqual({
            turn: 1,
            railroadId: 'south-sc',
            share: 'charter',
            price: 9
        })
        const state = afterAll(runs)
        expect(state.shares['south-sc']?.charterHolderId).toBe('rhys')
        expect(state.getPlayerState('rhys').cash).toBe(21)
        expect(state.getPlayerState('dana').cash).toBe(30)
        expect(state.building).toMatchObject({ kind: 'charter', playerId: 'rhys', treasury: 9 })
    })

    it('keeps the turn with the player who put the share up, whoever bids', () => {
        const state = afterAll(runActions(charterAuction(), [bid('dana', 2), bid('rhys', 3)]))
        expect(state.turnManager.currentTurn()?.playerId).toBe('dana')
        expect(state.activePlayerIds).toEqual(['ann'])
    })

    it('hands a Common share’s winner the share and the money for its own build', () => {
        const state = stateAt({
            machineState: MachineState.Bidding,
            railroads: { 'south-sc': { status: 'chartered', colour: 'green' } },
            shares: { 'south-sc': { charterHolderId: 'dana', charterFlipped: true } },
            auction: { railroadId: 'south-sc', share: 'common' }
        })
        const won = afterAll(
            runActions(state, [bid('dana', 4), dropOut('rhys'), dropOut('ann'), dropOut('tovah')])
        )
        expect(won.shares['south-sc']).toEqual({
            charterHolderId: 'dana',
            commonHolderId: 'dana',
            charterFlipped: true
        })
        expect(won.building).toMatchObject({ kind: 'common', playerId: 'dana', treasury: 4 })
    })
})

describe('bids and cash (rules-interpretations: Bid limit)', () => {
    it('refuses a bid above the bidder’s cash', () => {
        const state = afterAll(runActions(charterAuction({ cash: { rhys: 5 } }), [bid('dana', 0)]))
        expect(placeBid('rhys', 6).verdict(state)).toEqual({ legal: false, reason: 'over-cash' })
        expect(() => runAction(state, bid('rhys', 6))).toThrow()
        expect(placeBid('rhys', 5).verdict(state)).toEqual({ legal: true })
    })

    it('withdraws at once every player whose cash cannot beat the high bid', () => {
        const run = runAction(charterAuction({ cash: { rhys: 4, ann: 9 } }), bid('dana', 4))
        expect(metadataOf(run.processed[0])).toEqual({ turn: 1, withdrawnPlayerIds: ['rhys'] })
        const state = afterAll([run])
        expect(state.activePlayerIds).toEqual(['ann'])
        expect(state.bidding().remainingPlayerIds).toEqual(['dana', 'ann', 'tovah'])
    })

    it('gives the share to the opener at once when no one else can beat the opening bid', () => {
        const run = runAction(
            charterAuction({ cash: { rhys: 8, ann: 3, tovah: 8 } }),
            bid('dana', 8)
        )
        expect(typesOf(run).slice(0, 2)).toEqual([ActionType.PlaceBid, ActionType.AwardShare])
        expect(metadataOf(run.processed[0])).toEqual({
            turn: 1,
            withdrawnPlayerIds: ['rhys', 'ann', 'tovah']
        })
        expect(afterAll([run]).shares['south-sc']?.charterHolderId).toBe('dana')
    })
})
