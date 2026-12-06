import { describe, expect, it } from 'vitest'
import { RailroadId } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { ShareAuctionKind } from '../model/gameState.js'
import { Table, holdings } from '../testing/table.js'
import { isAwardShare } from './awardShare.js'

function bidders(table: Table): string[] {
    return table.hydrated.bidding().remainingPlayerIds
}

describe('the initial auctions (Initial auctions)', () => {
    it('sell the GH&H, Katy, MP and SP in that order, each buyer opening the next', () => {
        const table = new Table(4)
        const [first, second, third, fourth] = bidders(table)
        const opened: [RailroadId | undefined, string][] = []
        for (const buyer of [second, third, fourth, first]) {
            opened.push([table.state.shareAuction?.railroadId, table.active])
            while (table.active !== buyer) table.pass()
            table.bid(9)
            while (table.state.shareAuction?.bidding.highBid === 9) table.pass()
        }
        expect(opened).toEqual([
            [RailroadId.GHH, first],
            [RailroadId.KATY, second],
            [RailroadId.MP, third],
            [RailroadId.SP, fourth]
        ])
    })

    it('ask at least each railroad’s income: $3, $4, $5 and $6', () => {
        const table = new Table(4)
        const minimums: [RailroadId, number][] = [
            [RailroadId.GHH, 3],
            [RailroadId.KATY, 4],
            [RailroadId.MP, 5],
            [RailroadId.SP, 6]
        ]
        for (const [railroadId, minimum] of minimums) {
            expect(table.state.shareAuction?.railroadId).toBe(railroadId)
            expect(() => table.bid(minimum - 1)).toThrow(`The bid must be at least $${minimum}`)
            bidders(table).forEach(() => table.pass())
        }
        expect(table.state.shareAuction).toBeUndefined()
    })

    it('give a certificate nobody bids on to its opener, who opens the next auction (rulings: the free certificate)', () => {
        const table = new Table(4)
        const [opener] = bidders(table)
        bidders(table).forEach(() => table.pass())
        expect(table.lastAction()).toMatchObject({
            type: ActionType.AwardShare,
            metadata: { sale: { railroadId: RailroadId.GHH, buyerId: opener, price: 0 } }
        })
        expect(table.hydrated.railroad(RailroadId.GHH).shares).toEqual(holdings(opener))
        expect(table.hydrated.railroad(RailroadId.GHH).treasury).toBe(0)
        expect(table.state.shareAuction).toMatchObject({
            kind: ShareAuctionKind.Initial,
            railroadId: RailroadId.KATY,
            bidding: { auctioneerId: opener }
        })
        expect(table.active).toBe(opener)
    })

    it('give the opener the certificate free when every bidder is passed out as unable (rulings: the free certificate)', () => {
        const table = new Table(4)
        const [opener, ...others] = bidders(table)
        table.edit((state) => {
            for (const playerId of others) state.getPlayerState(playerId).cash = 3
        })
        table.bid(27)
        const sales = table.processed.filter(isAwardShare).map((action) => action.metadata?.sale)
        expect(sales).toMatchObject([
            { railroadId: RailroadId.GHH, buyerId: opener, price: 27 },
            { railroadId: RailroadId.KATY, buyerId: opener, price: 0 },
            { railroadId: RailroadId.MP, buyerId: opener, price: 0 },
            { railroadId: RailroadId.SP, buyerId: opener, price: 0 }
        ])
        for (const railroadId of [RailroadId.KATY, RailroadId.MP, RailroadId.SP]) {
            expect(table.hydrated.railroad(railroadId).shares).toEqual(holdings(opener))
        }
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
    })

    it('make the GH&H’s recipient the first turn player, starting round 1 (rulings: turn order)', () => {
        const table = new Table(4)
        const ghhBuyer = table.seat(2)
        table.playInitialAuctions({
            [RailroadId.GHH]: [ghhBuyer, 5],
            [RailroadId.SP]: [table.seat(3), 6]
        })
        const state = table.hydrated
        expect(state.machineState).toBe(MachineState.ChoosingDecision)
        expect(state.turnPlayerId()).toBe(ghhBuyer)
        expect(state.activePlayerIds).toEqual([ghhBuyer])
        expect(state.round()).toBe(1)
        expect(state.rounds.series).toHaveLength(1)
    })
})
