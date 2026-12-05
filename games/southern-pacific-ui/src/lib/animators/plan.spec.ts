import { describe, expect, it } from 'vitest'
import {
    ActionType,
    MachineState,
    RailroadId,
    isAwardBullMarketCard
} from '@tabletop/southern-pacific'
import {
    OPENING,
    act,
    edited,
    firstRound,
    mktBuilding,
    operateAt,
    playInitialAuction,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { LAYS_TRACK, lastAction, tableWhere } from '$lib/testing/scriptedSeats.js'
import { lastStepOf, stepOf } from '$lib/testing/transitionSteps.js'
import {
    bidOf,
    bullCardOf,
    countSteps,
    dividendsOf,
    incomeCounts,
    linkChanges,
    passOf,
    presidentChanges,
    shareWonOf,
    valueChanges
} from './plan.js'

// The MKT, Ann's railroad, about to pay dividends: Ann holds its President's share and one more,
// and Dana and Tovah one each.
function mktDividends(): PlayedTable {
    return edited(firstRound(), (state) => {
        const mkt = state.railroad(RailroadId.MKT)
        mkt.owners.push('dana', 'tovah', 'ann')
        mkt.treasury = 9
        operateAt(state, RailroadId.MKT, MachineState.PayingDividends)
    })
}

// The MKT offered $7 for the MP's McAlester–Paris, and the MP's President, Rhys, accepted.
function mcAlesterSold(): { before: PlayedTable; after: PlayedTable } {
    const before = act(mktBuilding(), {
        type: ActionType.OfferPurchase,
        railroadId: RailroadId.MKT,
        linkId: 'mcalester~paris',
        price: 7
    })
    return { before, after: act(before, { type: ActionType.AcceptOffer, playerId: 'rhys' }) }
}

describe('what a step shows on the map', () => {
    it('finds the cube a build puts on its link, and the cities whose value it changes', () => {
        const before = mktBuilding()
        const after = act(before, {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.MKT,
            linkId: 'acme~plainview'
        })
        const { from, to } = stepOf(before, after, ActionType.BuildTrack)
        expect(linkChanges(from, to)).toEqual({
            built: [{ linkId: 'acme~plainview', railroadId: RailroadId.MKT }],
            sold: [],
            taken: []
        })
        // Plainview was reached by nobody; the MKT now pays $3 there.
        expect(valueChanges(from, to)).toEqual([{ cityId: 'plainview', from: 0, to: 3 }])
    })

    it('finds a link sold from one railroad to another, and nothing built', () => {
        const { before, after } = mcAlesterSold()
        const { from, to } = stepOf(before, after, ActionType.AcceptOffer)
        expect(linkChanges(from, to)).toEqual({
            built: [],
            sold: [
                {
                    linkId: 'mcalester~paris',
                    sellerId: RailroadId.MP,
                    buyerId: RailroadId.MKT
                }
            ],
            taken: []
        })
    })

    it('finds a cube taken off its link, as an Undo does', () => {
        const before = mktBuilding()
        const after = act(before, {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.MKT,
            linkId: 'acme~plainview'
        })
        const { from, to } = stepOf(before, after, ActionType.BuildTrack)
        expect(linkChanges(to, from)).toEqual({
            built: [],
            sold: [],
            taken: [{ linkId: 'acme~plainview', railroadId: RailroadId.MKT }]
        })
    })
})

describe('what a step shows on the railroad cards', () => {
    it('counts each income a sale changes: the MP’s $8 to $5 and the MKT’s $8 to $11', () => {
        const { before, after } = mcAlesterSold()
        const { from, to } = stepOf(before, after, ActionType.AcceptOffer)
        expect(incomeCounts(from, to)).toEqual([
            { railroadId: RailroadId.MP, from: 8, to: 5 },
            { railroadId: RailroadId.MKT, from: 8, to: 11 }
        ])
    })

    it('finds the share an initial auction awards, its buyer and the new President', () => {
        const before = startTable(4)
        const after = playInitialAuction(before, OPENING[0] ?? OPENING[1])
        const { from, to, action } = stepOf(before, after, ActionType.AwardShare)
        expect(shareWonOf(action)).toEqual({
            playerId: 'tovah',
            railroadId: RailroadId.SP,
            president: true
        })
        expect(presidentChanges(from, to)).toEqual([
            { railroadId: RailroadId.SP, from: undefined, to: 'tovah' }
        ])
    })

    it('names no share for an action that awards none', () => {
        const before = startTable(4)
        const after = act(before, { type: ActionType.PlaceBid, amount: 3 })
        const { action } = stepOf(before, after, ActionType.PlaceBid)
        expect(shareWonOf(action)).toBeUndefined()
        expect(dividendsOf(action)).toBeUndefined()
        expect(bullCardOf(action)).toBeUndefined()
    })
})

describe('what a step shows in an auction', () => {
    it('finds the bid placed and the seat that passed', () => {
        const opened = startTable(4)
        const bid = act(opened, { type: ActionType.PlaceBid, amount: 3 })
        const passed = act(bid, { type: ActionType.PassBid })
        expect(bidOf(stepOf(opened, bid, ActionType.PlaceBid).action)).toEqual({
            playerId: 'dana',
            amount: 3
        })
        expect(passOf(stepOf(bid, passed, ActionType.PassBid).action)).toBe('rhys')
        expect(bidOf(stepOf(bid, passed, ActionType.PassBid).action)).toBeUndefined()
    })
})

describe('what a step pays out', () => {
    it('finds each holder a dividend pays, and how much', () => {
        const before = mktDividends()
        const after = act(before, {
            type: ActionType.PayDividends,
            railroadId: RailroadId.MKT,
            perShare: 2
        })
        const paid = dividendsOf(stepOf(before, after, ActionType.PayDividends).action)
        expect(paid?.railroadId).toBe(RailroadId.MKT)
        expect(paid?.payouts.toSorted((a, b) => a.playerId.localeCompare(b.playerId))).toEqual([
            { playerId: 'ann', amount: 4 },
            { playerId: 'dana', amount: 2 },
            { playerId: 'tovah', amount: 2 }
        ])
    })

    it('finds the Bull Market card’s new holder and the seat that held it', () => {
        const table = tableWhere(
            (played) => bullCardOf(lastAction(played))?.formerHolderId !== undefined,
            LAYS_TRACK
        )
        const { from, to, action } = lastStepOf(table, ActionType.AwardBullMarketCard)
        const passed = bullCardOf(action)
        expect(passed?.holderId).toBe(to.bullMarketHolderId)
        expect(passed?.formerHolderId).toBe(from.bullMarketHolderId)
        expect(passed?.holderId).not.toBe(passed?.formerHolderId)
    })

    it('names no passing when the card stays with its holder', () => {
        const table = tableWhere((played) => {
            const award = lastAction(played)
            return (
                isAwardBullMarketCard(award) &&
                award.metadata?.holderId === award.metadata?.formerHolderId
            )
        }, LAYS_TRACK)
        const { from, to, action } = lastStepOf(table, ActionType.AwardBullMarketCard)
        expect(to.bullMarketHolderId).toBe(from.bullMarketHolderId)
        expect(bullCardOf(action)).toBeUndefined()
    })
})

describe('a count', () => {
    it('steps a dollar at a time to the new figure, ending on it', () => {
        expect(countSteps(8, 5)).toEqual([
            { value: 7, at: 1 / 3 },
            { value: 6, at: 2 / 3 },
            { value: 5, at: 1 }
        ])
    })

    it('takes at most twelve steps for a large change, and none for no change', () => {
        const steps = countSteps(0, 83)
        expect(steps).toHaveLength(12)
        expect(steps.at(-1)).toEqual({ value: 83, at: 1 })
        expect(countSteps(5, 5)).toEqual([])
    })
})
