import { describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import { DALLAS, OKLAHOMA_CITY, hexIdAt } from '../components/map.js'
import { RAILROAD_IDS, RailroadId, railroadDefinition } from '../components/railroads.js'
import { DECISION_STEPS_TO_END, Decision } from '../components/rules.js'
import { Table, holdings } from '../testing/table.js'
import {
    availableDecisions,
    dividendPerShare,
    generalDividendsDue,
    isInEnd,
    offerRefusal,
    offerableRailroads
} from './economy.js'
import { ShareAuctionKind, type HydratedTexasPacificGameState } from './gameState.js'
import { railroadIncome, sharesLeft, sharesSold } from './network.js'
import { ranchesTaken, takeableRanches } from './ranches.js'
import { minimumBid, openShareAuction, smallestBid } from './shareAuction.js'

function hexAt(col: number, row: number): string {
    const id = hexIdAt(col, row)
    assertExists(id, `No hex at column ${col}, row ${row}`)
    return id
}

const RANCH = hexAt(9, 4)

function fresh(): HydratedTexasPacificGameState {
    return new Table(4).hydrated
}

// The Katy at an income of 14: Wichita's 4 and five cities worth 2.
function katyAtFourteen(state: HydratedTexasPacificGameState) {
    state
        .railroad(RailroadId.KATY)
        .track.push(OKLAHOMA_CITY, 'tulsa', DALLAS, 'fort-worth', 'texarkana')
    expect(railroadIncome(state, RailroadId.KATY)).toBe(14)
}

function sellOut(state: HydratedTexasPacificGameState, id: RailroadId) {
    state.railroad(id).shares = { dana: railroadDefinition(id).shares }
}

describe('certificates sold and left (Stock)', () => {
    it('count the certificates players hold, and those still unsold', () => {
        const state = fresh()
        const katy = state.railroad(RailroadId.KATY)
        expect(sharesSold(katy)).toBe(0)
        expect(sharesLeft(katy)).toBe(4)
        katy.shares = holdings('dana', 'rhys', 'dana')
        expect(sharesSold(katy)).toBe(3)
        expect(sharesLeft(katy)).toBe(1)
    })
})

describe('the minimum bid (Initial auctions and Stock)', () => {
    it('is the income divided by one more than the certificates sold, rounded up: $5 for the Katy at 14 with 2 sold', () => {
        const state = fresh()
        katyAtFourteen(state)
        state.railroad(RailroadId.KATY).shares = holdings('dana', 'rhys')
        expect(minimumBid(state, RailroadId.KATY)).toBe(5)
    })

    it('is the income for a railroad with no certificate sold: $3 for the GH&H’s initial auction', () => {
        expect(minimumBid(fresh(), RailroadId.GHH)).toBe(3)
    })

    it('is $2 for the T&P’s first certificate when it opens (rulings: the T&P opening auction)', () => {
        const state = fresh()
        state.railroad(RailroadId.TP).track.push(DALLAS)
        expect(minimumBid(state, RailroadId.TP)).toBe(2)
    })
})

describe('the smallest next bid (rulings: bidding)', () => {
    it('is the minimum before any bid, then a dollar over the high bid', () => {
        const state = fresh()
        expect(smallestBid(state)).toBe(3)
        const auction = state.shareAuction
        assertExists(auction, 'The GH&H auction is open at setup')
        auction.bidding = state.bidding().bid(state.firstBidderId, 7)
        expect(smallestBid(state)).toBe(8)
    })

    it('passes out a bidder who cannot afford it', () => {
        const state = fresh()
        const [, rhys, ann] = state.seatOrder
        state.getPlayerState(rhys).cash = 3
        state.getPlayerState(ann).cash = 2
        const withdrawn = openShareAuction(
            state,
            ShareAuctionKind.Initial,
            RailroadId.GHH,
            state.seatOrder[0]
        )
        expect(withdrawn).toEqual([ann])
        expect(state.bidding().remainingPlayerIds).not.toContain(ann)
        expect(state.bidding().remainingPlayerIds).toContain(rhys)
    })
})

describe('the dividend per certificate (General Dividends)', () => {
    it('is the income divided by the certificates sold, rounded up: $6 for the Katy at 16 with 3 sold', () => {
        const state = fresh()
        katyAtFourteen(state)
        state.railroad(RailroadId.KATY).track.push('shreveport')
        state.railroad(RailroadId.KATY).shares = holdings('dana', 'rhys', 'ann')
        expect(railroadIncome(state, RailroadId.KATY)).toBe(16)
        expect(dividendPerShare(state, RailroadId.KATY)).toBe(6)
    })

    it('is nothing for a railroad with no certificate sold', () => {
        expect(dividendPerShare(fresh(), RailroadId.SP)).toBe(0)
    })
})

describe('the certificates Stock may offer (rulings: which certificates Stock may offer)', () => {
    it('are any railroad’s unsold certificates, the T&P’s only once it has opened', () => {
        const state = fresh()
        expect(offerableRailroads(state)).toEqual([
            RailroadId.GHH,
            RailroadId.KATY,
            RailroadId.MP,
            RailroadId.SP
        ])
        expect(offerRefusal(state, RailroadId.TP)).toBe('The T&P has not opened')
        state.railroad(RailroadId.TP).track.push(DALLAS)
        expect(offerableRailroads(state)).toEqual(RAILROAD_IDS)
    })

    it('leave out a railroad whose certificates are all sold', () => {
        const state = fresh()
        sellOut(state, RailroadId.GHH)
        expect(offerRefusal(state, RailroadId.GHH)).toBe('That railroad has no unsold certificate')
        expect(offerableRailroads(state)).not.toContain(RailroadId.GHH)
    })

    it('include a railroad gone West', () => {
        const state = fresh()
        state.railroad(RailroadId.MP).wentWest = true
        expect(offerableRailroads(state)).toContain(RailroadId.MP)
    })
})

describe('the Decisions a player may take (Turn; rulings: Stock is a must-act Decision)', () => {
    it('are all three at the start of the game', () => {
        expect(availableDecisions(fresh(), 30)).toEqual([
            Decision.Stock,
            Decision.Ranch,
            Decision.Track
        ])
    })

    it('leave out a Decision whose marker is in End', () => {
        const state = fresh()
        state.decisions[Decision.Track] = DECISION_STEPS_TO_END[Decision.Track]
        expect(isInEnd(state.decisions, Decision.Track)).toBe(true)
        expect(availableDecisions(state, 30)).toEqual([Decision.Stock, Decision.Ranch])
    })

    it('offer Stock only when the player can afford some offerable certificate’s minimum', () => {
        const state = fresh()
        expect(availableDecisions(state, 3)).toContain(Decision.Stock)
        expect(availableDecisions(state, 2)).toEqual([Decision.Ranch, Decision.Track])
    })

    it('leave out Stock when no certificate is left to offer', () => {
        const state = fresh()
        for (const id of [RailroadId.GHH, RailroadId.KATY, RailroadId.MP, RailroadId.SP]) {
            sellOut(state, id)
        }
        expect(availableDecisions(state, 100)).toEqual([Decision.Ranch, Decision.Track])
    })

    it('always offer Ranch and Track while their markers are not in End, even with no money', () => {
        const state = fresh()
        state.decisions[Decision.Ranch] = DECISION_STEPS_TO_END[Decision.Ranch] - 1
        state.decisions[Decision.Track] = DECISION_STEPS_TO_END[Decision.Track] - 1
        expect(availableDecisions(state, 0)).toEqual([Decision.Ranch, Decision.Track])
    })
})

describe('General Dividends (Turn)', () => {
    it('are due once two Decision markers are in End', () => {
        const state = fresh()
        expect(generalDividendsDue(state.decisions)).toBe(false)
        state.decisions[Decision.Stock] = DECISION_STEPS_TO_END[Decision.Stock]
        expect(generalDividendsDue(state.decisions)).toBe(false)
        state.decisions[Decision.Ranch] = DECISION_STEPS_TO_END[Decision.Ranch]
        expect(generalDividendsDue(state.decisions)).toBe(true)
    })
})

describe('the ranches a player may take (Ranch; rulings: which ranches may be taken)', () => {
    it('are none at the start: no railroad is in a ranch hex', () => {
        const state = fresh()
        expect(takeableRanches(state)).toEqual([])
        expect(ranchesTaken(state)).toBe(0)
    })

    it('are the ranch hexes still holding a marker where any railroad has a cube', () => {
        const state = fresh()
        state.railroad(RailroadId.KATY).track.push(RANCH)
        expect(takeableRanches(state)).toEqual([RANCH])
        state.ranchesOnMap = state.ranchesOnMap.filter((hexId) => hexId !== RANCH)
        expect(takeableRanches(state)).toEqual([])
        expect(ranchesTaken(state)).toBe(1)
    })

    it('include a ranch hex where only a railroad gone West has a cube', () => {
        const state = fresh()
        state.railroad(RailroadId.SP).track.push(RANCH)
        state.railroad(RailroadId.SP).wentWest = true
        expect(takeableRanches(state)).toEqual([RANCH])
    })
})
