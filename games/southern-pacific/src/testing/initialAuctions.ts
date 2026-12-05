import { assertExists } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { RailroadId } from '../maps/types.js'
import type { Table } from './table.js'

// Who wins each initial auction, at what price, and which home link they build for free (left
// out when only one is free, as it is then built without asking).
export type InitialSale = {
    railroadId: RailroadId
    winnerId: string
    price: number
    linkId?: string
}

// Plays the initial auctions: the winner bids the price (the opener opens at $0 when someone
// else wins, so that price must be at least $1) and everyone else passes.
export function playInitialAuctions(table: Table, sales: readonly InitialSale[]) {
    for (const sale of sales) {
        playInitialAuction(table, sale)
    }
}

function playInitialAuction(table: Table, sale: InitialSale) {
    let winnerBid = false
    while (table.state.machineState === MachineState.InitialAuction) {
        const auction = table.state.auction
        assertExists(auction, 'An initial auction is open')
        if (auction.railroadId !== sale.railroadId) {
            throw new Error(`The ${auction.railroadId} auction is open, not the ${sale.railroadId}`)
        }
        const [bidderId] = table.state.activePlayerIds
        if (bidderId === sale.winnerId && !winnerBid) {
            table.play(bidderId, { type: ActionType.PlaceBid, amount: sale.price })
            winnerBid = true
        } else if (auction.bidding.highBid === undefined) {
            table.play(bidderId, { type: ActionType.PlaceBid, amount: 0 })
        } else {
            table.play(bidderId, { type: ActionType.PassBid })
        }
    }
    if (table.state.machineState === MachineState.FreeBuild && sale.linkId !== undefined) {
        table.play(sale.winnerId, {
            type: ActionType.BuildTrack,
            railroadId: sale.railroadId,
            linkId: sale.linkId
        })
    }
}
