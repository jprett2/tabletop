import { describe, expect, it } from 'vitest'
import { ActionSource, assertExists, latestPlayerUndoTarget } from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import { ShareAuctionKind } from '../model/gameState.js'
import {
    ProceedsTo,
    openShareAuction,
    passShareBid,
    settleShareAuction
} from '../model/shareAuction.js'
import { Table, engine, holdings } from '../testing/table.js'
import { HydratedPlaceBid } from './placeBid.js'

function bidders(table: Table): string[] {
    return table.hydrated.bidding().remainingPlayerIds
}

describe('bidding (rulings: bidding)', () => {
    it('goes clockwise from the opener, and a pass is final', () => {
        const table = new Table(4)
        const [first, second, third, fourth] = bidders(table)
        expect(table.active).toBe(first)
        table.pass()
        expect(table.active).toBe(second)
        table.bid(4)
        expect(table.active).toBe(third)
        table.bid(5)
        expect(table.active).toBe(fourth)
        table.pass()
        expect(table.active).toBe(second)
        table.bid(6)
        expect(table.active).toBe(third)
        table.pass()
        const ghh = table.hydrated.railroad(RailroadId.GHH)
        expect(ghh.shares).toEqual(holdings(second))
        expect(ghh.treasury).toBe(6)
    })

    it('refuses a bid under the minimum, or not above the last bid', () => {
        const table = new Table(4)
        expect(() => table.bid(2)).toThrow('The bid must be at least $3')
        table.bid(3)
        expect(() => table.bid(3)).toThrow('The bid must be at least $4')
    })

    it('refuses a bid over the bidder’s cash', () => {
        const table = new Table(4)
        expect(() => table.bid(31)).toThrow('A bid cannot be more than your cash')
    })

    it('refuses a bid in part dollars', () => {
        const table = new Table(4)
        expect(() => table.bid(3.5)).toThrow('Bids are whole dollars')
    })

    it('refuses a bid or a pass out of turn', () => {
        const table = new Table(4)
        const [, waiting] = bidders(table)
        expect(() => table.act(waiting, { type: ActionType.PlaceBid, amount: 3 })).toThrow(
            'not an active player'
        )
        expect(() => table.act(waiting, { type: ActionType.PassBid })).toThrow(
            'not an active player'
        )
        const bid = new HydratedPlaceBid({
            id: 'early',
            gameId: table.state.gameId,
            source: ActionSource.User,
            type: ActionType.PlaceBid,
            playerId: waiting,
            amount: 3
        })
        expect(() => bid.apply(table.hydrated)).toThrow('It is not your bid')
    })

    it('passes out a player who cannot afford the next bid', () => {
        const table = new Table(4)
        const [first, second, third, fourth] = bidders(table)
        table.edit((state) => {
            state.getPlayerState(third).cash = 8
        })
        table.bid(8)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.PlaceBid,
            playerId: first,
            metadata: { railroadId: RailroadId.GHH, withdrawnPlayerIds: [third] }
        })
        expect(table.active).toBe(second)
        table.pass()
        expect(table.active).toBe(fourth)
    })

    it('sells to the last bidder when nobody else can afford more', () => {
        const table = new Table(4)
        const [first, ...others] = bidders(table)
        table.edit((state) => {
            for (const playerId of others) state.getPlayerState(playerId).cash = 8
        })
        table.bid(8)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.AwardShare,
            metadata: { sale: { buyerId: first, price: 8 } }
        })
    })

    it('lets a bidder undo a bid only until the next bidder acts', () => {
        const table = new Table(4)
        const [first] = bidders(table)
        const beforeBid = table.state
        table.bid(3)
        const bid = latestPlayerUndoTarget(table.processed, first)
        expect(bid).toMatchObject({ type: ActionType.PlaceBid, playerId: first })
        assertExists(bid, 'The bid can be undone')
        expect(engine.undoProcessedAction({ action: bid, state: table.state })).toEqual(beforeBid)
        table.bid(4)
        expect(latestPlayerUndoTarget(table.processed, first)).toBeUndefined()
    })
})

describe('awarding a certificate (AwardShare)', () => {
    it('records the winner, the price and that the money went to the railroad’s treasury', () => {
        const table = new Table(4)
        const [first, ...others] = bidders(table)
        table.bid(7)
        others.forEach(() => table.pass())
        expect(table.lastAction()).toMatchObject({
            type: ActionType.AwardShare,
            source: ActionSource.System,
            metadata: {
                sale: {
                    railroadId: RailroadId.GHH,
                    kind: ShareAuctionKind.Initial,
                    buyerId: first,
                    price: 7,
                    proceedsTo: ProceedsTo.Treasury
                }
            }
        })
        const ghh = table.hydrated.railroad(RailroadId.GHH)
        expect(ghh.shares).toEqual(holdings(first))
        expect(ghh.treasury).toBe(7)
        expect(table.cash(first)).toBe(30 - 7)
    })

    it('gives a certificate nobody bids on to its opener for nothing (rulings: the free certificate)', () => {
        const table = new Table(4)
        const [opener, ...others] = bidders(table)
        table.pass()
        others.forEach(() => table.pass())
        expect(table.lastAction()).toMatchObject({
            type: ActionType.AwardShare,
            metadata: {
                sale: { railroadId: RailroadId.GHH, buyerId: opener, price: 0 }
            }
        })
        expect(table.hydrated.railroad(RailroadId.GHH).shares).toEqual(holdings(opener))
        expect(table.hydrated.railroad(RailroadId.GHH).treasury).toBe(0)
        expect(table.cash(opener)).toBe(30)
    })

    it('pays the bank, not the treasury, for a certificate of a railroad gone West (rulings: which certificates Stock may offer)', () => {
        const state = new Table(2).hydrated
        const [dana, rhys] = state.seatOrder
        const katy = state.railroad(RailroadId.KATY)
        katy.shares = holdings(rhys)
        katy.wentWest = true
        openShareAuction(state, ShareAuctionKind.Stock, RailroadId.KATY, dana, 5)
        passShareBid(state, rhys)
        expect(settleShareAuction(state)).toEqual({
            railroadId: RailroadId.KATY,
            kind: ShareAuctionKind.Stock,
            buyerId: dana,
            price: 5,
            proceedsTo: ProceedsTo.Bank
        })
        expect(katy.treasury).toBe(0)
        expect(katy.shares).toEqual(holdings(rhys, dana))
        expect(state.getPlayerState(dana).cash).toBe(60 - 5)
        expect(state.shareAuction).toBeUndefined()
    })

    it('sells a Stock certificate to its opener at the opening bid when everyone else passes', () => {
        const state = new Table(3).hydrated
        const [dana, rhys, ann] = state.seatOrder
        openShareAuction(state, ShareAuctionKind.Stock, RailroadId.MP, dana, 6)
        expect(state.bidding().currentBidderId).toBe(rhys)
        passShareBid(state, rhys)
        passShareBid(state, ann)
        expect(settleShareAuction(state)).toMatchObject({ buyerId: dana, price: 6 })
        expect(state.railroad(RailroadId.MP).treasury).toBe(6)
    })
})
